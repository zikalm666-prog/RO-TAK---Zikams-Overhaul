#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const desktopDir = path.join(rootDir, 'desktop');

const FILES = [
  'index.html',
  'overhaul.css',
  'overhaul.js',
  'milsymbol.js',
  'symdata.js',
  'supabase.js',
  'icon-192.png',
  'icon-512.png',
  'favicon.ico'
];

const HEAVY_MAP_RE = /^(?:SawangFull|Rono16k)\.png$/i;

function copyDirFiltered(src, dest, relPrefix = '') {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (rel === 'images/maps' || rel === 'maps') continue;
      copyDirFiltered(srcPath, destPath, rel);
    } else if (entry.isFile()) {
      if (relPrefix === 'images' && HEAVY_MAP_RE.test(entry.name)) continue;
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

for (const file of FILES) {
  const src = path.join(rootDir, file);
  const dest = path.join(desktopDir, file);
  if (!fs.existsSync(src)) throw new Error(`Missing required file: ${file}`);
  fs.copyFileSync(src, dest);
}

fs.rmSync(path.join(desktopDir, 'fonts'), { recursive: true, force: true });
fs.rmSync(path.join(desktopDir, 'images'), { recursive: true, force: true });
copyDirFiltered(path.join(rootDir, 'fonts'), path.join(desktopDir, 'fonts'), 'fonts');
copyDirFiltered(path.join(rootDir, 'images'), path.join(desktopDir, 'images'), 'images');

const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
const deskPkgPath = path.join(desktopDir, 'package.json');
const deskPkg = JSON.parse(fs.readFileSync(deskPkgPath, 'utf8'));
const targetVersion = (process.env.RELEASE_VERSION || rootPkg.version).replace(/^v/, '');
if (deskPkg.version !== targetVersion) {
  deskPkg.version = targetVersion;
  fs.writeFileSync(deskPkgPath, JSON.stringify(deskPkg, null, 2) + '\n', 'utf8');
}

console.log(`[desktop:sync] Synced runtime assets + version v${targetVersion} into desktop/ (heavy 15K/16K maps excluded).`);
