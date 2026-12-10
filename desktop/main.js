const { app, BrowserWindow, globalShortcut, ipcMain, net, screen, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const BASE_W = 860;
const BASE_H = 600;

let win;
let scale = 1;
let opacity = 1;
let locked = false;
let update = null;

const REPO_SLUG = 'zikalm666-prog/RO-TAK---Zikams-Overhaul';
const RELEASES = 'https://github.com/' + REPO_SLUG + '/releases/latest';
const API_LATEST = 'https://api.github.com/repos/' + REPO_SLUG + '/releases/latest';
const RAW_ROOT = 'https://raw.githubusercontent.com/' + REPO_SLUG + '/';
const ALLOWED_MAP_RE = /^images\/(?:(?:SawangFull|Rono16k)\.png|maps\/[\w\-./]+\.(?:png|jpe?g|webp))$/i;
const autoUpdater = process.platform === 'win32' ? require('electron-updater').autoUpdater : null;

function pushUpdate(u) {
  update = u;
  if (win && !win.isDestroyed()) win.webContents.send('update', u);
}

function newer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}

async function checkLatest() {
  try {
    const r = await net.fetch(API_LATEST, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) return;
    const v = String((await r.json()).tag_name || '').replace(/^v/, '');
    if (/^\d+\.\d+\.\d+$/.test(v) && newer(v, app.getVersion())) pushUpdate({ state: 'available', version: v, url: RELEASES });
  } catch (e) {}
}

function checkUpdates() {
  if (!app.isPackaged || (update && update.state === 'ready')) return;
  if (autoUpdater) autoUpdater.checkForUpdates().catch(() => {});
  else checkLatest();
}

function startUpdates() {
  if (autoUpdater) {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('update-downloaded', (info) => pushUpdate({ state: 'ready', version: info.version }));
    autoUpdater.on('error', () => {});
  }
  setTimeout(checkUpdates, 20000);
  setInterval(checkUpdates, 4 * 60 * 60 * 1000);
}

function applyScale(s) {
  scale = Math.min(2, Math.max(0.4, Math.round(s * 100) / 100));
  win.setContentSize(Math.round(BASE_W * scale), Math.round(BASE_H * scale));
  win.webContents.setZoomFactor(scale);
}

function setLocked(v) {
  locked = v;
  win.setIgnoreMouseEvents(locked, { forward: true });
  win.webContents.send('locked', locked);
}

// --- Native Map Cache & Streaming Downloader ---
function getMapCacheDir() {
  return path.join(app.getPath('userData'), 'maps-cache');
}

function normalizeMapPath(rawPath) {
  const rel = String(rawPath || '').replace(/^(\.\/|\/)+/, '').replace(/\\/g, '/');
  if (!ALLOWED_MAP_RE.test(rel) || rel.includes('..')) return null;
  return rel;
}

function sendMapProgress(info) {
  if (win && !win.isDestroyed()) win.webContents.send('map-progress', info);
}

async function fetchMapToCache(relPath, destPath) {
  const tagRef = 'v' + app.getVersion();
  const urls = [RAW_ROOT + tagRef + '/' + relPath, RAW_ROOT + 'main/' + relPath];
  let response = null;
  let lastErr = null;

  for (const url of urls) {
    try {
      const res = await net.fetch(url);
      if (res.ok && res.body) { response = res; break; }
      lastErr = new Error('HTTP ' + res.status + ' downloading ' + relPath);
      if (res.status !== 404) break;
    } catch (e) {
      lastErr = e;
    }
  }
  if (!response) throw lastErr || new Error('Failed to fetch ' + relPath);

  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  const tmpPath = destPath + '.tmp-' + Date.now();
  const total = Number(response.headers.get('content-length')) || 0;
  let loaded = 0;
  let lastEmit = 0;

  const reader = response.body.getReader();
  const ws = fs.createWriteStream(tmpPath);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.byteLength) {
        loaded += value.byteLength;
        if (!ws.write(Buffer.from(value))) {
          await new Promise((r) => ws.once('drain', r));
        }
        const now = Date.now();
        if (now - lastEmit >= 80) {
          lastEmit = now;
          sendMapProgress({ path: relPath, phase: 'download', loaded, total });
        }
      }
    }
    sendMapProgress({ path: relPath, phase: 'download', loaded, total: total || loaded });
    await new Promise((res, rej) => { ws.on('finish', res); ws.on('error', rej); ws.end(); });
    await fs.promises.rename(tmpPath, destPath);
  } catch (err) {
    try { ws.destroy(); } catch (_) {}
    try { await fs.promises.unlink(tmpPath); } catch (_) {}
    throw err;
  }
}

async function scanCacheDir(dir) {
  let bytes = 0, files = 0;
  try {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        const sub = await scanCacheDir(full);
        bytes += sub.bytes;
        files += sub.files;
      } else if (ent.isFile() && !ent.name.includes('.tmp-')) {
        const st = await fs.promises.stat(full);
        bytes += st.size;
        files += 1;
      }
    }
  } catch (_) {}
  return { bytes, files };
}

const isWinSender = (event) => !!win && !win.isDestroyed() && event.sender === win.webContents;

ipcMain.handle('app-info', (event) => {
  if (!isWinSender(event)) return null;
  return { version: app.getVersion(), packaged: app.isPackaged };
});

ipcMain.handle('map-cache-info', async (event) => {
  if (!isWinSender(event)) return { bytes: 0, files: 0 };
  return scanCacheDir(getMapCacheDir());
});

ipcMain.handle('map-cache-clear', async (event) => {
  if (!isWinSender(event)) return { ok: false };
  try {
    await fs.promises.rm(getMapCacheDir(), { recursive: true, force: true });
    return { ok: true, bytes: 0, files: 0 };
  } catch (e) {
    return { ok: false, error: e.message };
  }
});

ipcMain.handle('map-load', async (event, rawPath) => {
  if (!isWinSender(event)) return { ok: false, error: 'Unauthorized sender' };
  const relPath = normalizeMapPath(rawPath);
  if (!relPath) return { ok: false, error: 'Invalid map path' };

  const cacheDir = getMapCacheDir();
  const destPath = path.resolve(cacheDir, relPath);
  if (!destPath.startsWith(path.resolve(cacheDir) + path.sep)) {
    return { ok: false, error: 'Path traversal blocked' };
  }

  try {
    const st = await fs.promises.stat(destPath).catch(() => null);
    if (st && st.isFile() && st.size > 0) {
      sendMapProgress({ path: relPath, phase: 'cache' });
      return { ok: true, url: pathToFileURL(destPath).href, fromCache: true };
    }
    await fetchMapToCache(relPath, destPath);
    return { ok: true, url: pathToFileURL(destPath).href, fromCache: false };
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : String(e) };
  }
});

let dragTimer = null;
ipcMain.on('drag-start', (event) => {
  if (!isWinSender(event)) return;
  clearInterval(dragTimer);
  const start = screen.getCursorScreenPoint();
  const b = win.getBounds();
  dragTimer = setInterval(() => {
    const p = screen.getCursorScreenPoint();
    win.setBounds({ x: b.x + p.x - start.x, y: b.y + p.y - start.y, width: b.width, height: b.height });
  }, 8);
});
ipcMain.on('drag-end', () => clearInterval(dragTimer));
ipcMain.on('update-install', (event) => {
  if (!isWinSender(event)) return;
  if (autoUpdater && update && update.state === 'ready') autoUpdater.quitAndInstall();
});
ipcMain.on('open-external', (event, url) => {
  if (!isWinSender(event)) return;
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' || u.protocol === 'http:') shell.openExternal(u.href);
  } catch (e) {}
});

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;

  win = new BrowserWindow({
    width: BASE_W,
    height: BASE_H,
    x: area.x + 20,
    y: area.y + area.height - BASE_H - 20,
    transparent: true,
    frame: false,
    resizable: false,
    hasShadow: false,
    alwaysOnTop: true,
    backgroundColor: '#00000000',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  if (process.platform === 'darwin') {
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  win.webContents.setWindowOpenHandler(({ url }) => (/^https:\/\/(?:[a-z0-9-]+\.)*miro\.com\//i.test(url)
    ? { action: 'allow', overrideBrowserWindowOptions: { width: 480, height: 720, frame: true, transparent: false, resizable: true, alwaysOnTop: true, autoHideMenuBar: true, hasShadow: true, backgroundColor: '#ffffff' } }
    : { action: 'deny' }));
  win.webContents.on('did-create-window', (child) => {
    child.setAlwaysOnTop(true, 'screen-saver');
    child.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.loadFile('index.html');
  win.webContents.on('did-finish-load', () => {
    win.webContents.setZoomFactor(scale);
    win.webContents.send('locked', locked);
    if (update) win.webContents.send('update', update);
  });

  globalShortcut.register('CommandOrControl+Shift+A', () => setLocked(!locked));

  globalShortcut.register('CommandOrControl+Shift+H', () => {
    if (win.isVisible()) win.hide();
    else win.showInactive();
  });

  globalShortcut.register('CommandOrControl+Shift+Up', () => applyScale(scale + 0.1));
  globalShortcut.register('CommandOrControl+Shift+Down', () => applyScale(scale - 0.1));

  globalShortcut.register('CommandOrControl+Shift+Left', () => {
    opacity = Math.max(0.3, Math.round((opacity - 0.1) * 10) / 10);
    win.setOpacity(opacity);
  });
  globalShortcut.register('CommandOrControl+Shift+Right', () => {
    opacity = Math.min(1, Math.round((opacity + 0.1) * 10) / 10);
    win.setOpacity(opacity);
  });

  globalShortcut.register('CommandOrControl+Shift+Q', () => app.quit());
}

app.whenReady().then(() => { createWindow(); startUpdates(); });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
