/* === RO-TAK: ZIKAM'S TACTICAL OVERHAUL — CORE MODULE === */
(function () {
  'use strict';

  const OVERHAUL_VERSION = '0.7.8';
  const REPO_URL = 'https://github.com/zikalm666-prog/RO-TAK---Zikams-Overhaul';
  const RELEASES_URL = REPO_URL + '/releases/latest';
  const LAZY_MAP_RE = /(?:^|\/)(?:(?:SawangFull|Rono16k)\.png|maps\/.+)$/i;

  const isElectron = () => typeof window.rotak !== 'undefined' && !!window.rotak;
  const safeToast = (msg) => { try { if (typeof toast === 'function') toast(msg); } catch (_) {} };
  const safeDraw = () => { try { if (typeof draw === 'function') draw(); } catch (_) {} };
  const getMeta = () => window.__ROTAK_OVERHAUL__ || null;
  const getActiveVersion = () => {
    const m = getMeta();
    return (m && (m.pkgVersion || m.script)) || OVERHAUL_VERSION;
  };

  function copyStr(text, toastMsg) {
    const done = () => { if (toastMsg) safeToast(toastMsg); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, toastMsg));
    } else {
      fallbackCopy(text, toastMsg);
    }
  }
  function fallbackCopy(text, toastMsg) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand('copy');
      ta.remove();
      if (toastMsg) safeToast(toastMsg);
    } catch (_) {
      safeToast(text);
    }
  }

  // --- Shared Extension Bridge (Supabase Broadcast + Draw Layers) ---
  window.__atakBridge = window.__atakBridge || (function () {
    const handlers = [], layers = [], onAttaches = [];
    function send(payload) {
      if (typeof room === 'undefined' || !room || typeof channel === 'undefined' || !channel) return;
      try {
        const cid = typeof clientId !== 'undefined' ? clientId : '';
        const r = channel.send({ type: 'broadcast', event: 'atak_ext', payload: Object.assign({ from: cid }, payload) });
        if (r && r.catch) r.catch(() => {});
      } catch (_) {}
    }
    function on(fn) { if (typeof fn === 'function') handlers.push(fn); }
    function addLayer(fn) { if (typeof fn === 'function') layers.push(fn); }
    function onAttach(fn) { if (typeof fn === 'function') onAttaches.push(fn); }
    function attach() {
      if (typeof channel === 'undefined' || !channel || channel._atakExtHooked) return;
      channel._atakExtHooked = true;
      try {
        channel.on('broadcast', { event: 'atak_ext' }, function (msg) {
          const d = msg && msg.payload;
          const cid = typeof clientId !== 'undefined' ? clientId : '';
          if (!d || d.from === cid) return;
          handlers.forEach((fn) => { try { fn(d); } catch (_) {} });
        });
      } catch (_) {}
      onAttaches.forEach((fn) => { try { fn(); } catch (_) {} });
    }
    if (typeof trackMe === 'function' && !trackMe._atakBridge) {
      const origTrack = trackMe;
      trackMe = function () {
        try { origTrack.apply(this, arguments); } catch (_) {}
        attach();
      };
      trackMe._atakBridge = true;
    }
    if (typeof draw === 'function' && !draw._atakBridge) {
      const origDraw = draw;
      draw = function () {
        origDraw.apply(this, arguments);
        try {
          if (typeof ctx !== 'undefined' && typeof c !== 'undefined' && ctx && ctx.canvas === c) {
            layers.forEach((fn) => { try { fn(); } catch (_) {} });
          }
        } catch (_) {}
      };
      draw._atakBridge = true;
    }
    return { send, on, addLayer, onAttach, attach };
  })();

  // --- Enhanced Compass / Rangefinder Renderer (Overrides base drawMeas defensively) ---
  if (typeof drawMeas === 'function' && !drawMeas._atakEnhanced) {
    const baseDrawMeas = drawMeas;
    drawMeas = function () {
      try {
        if (typeof meas === 'undefined' || !meas || typeof ctx === 'undefined' || typeof v === 'undefined') {
          return baseDrawMeas.apply(this, arguments);
        }
        const a = meas.a, b = meas.b, u = 1 / v.s, F = 'monospace';
        const ax = a[0], ay = a[1], bx = b[0], by = b[1];
        const ring = (q, rad) => { ctx.beginPath(); ctx.arc(q[0], q[1], rad * u, 0, Math.PI * 2); ctx.stroke(); };
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = 1.5 * u;
        ctx.setLineDash([5 * u, 4 * u]);
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax, ay - 46 * u); ctx.stroke();
        ctx.setLineDash([]);
        ctx.save(); ctx.translate(ax, ay - 54 * u); ctx.rotate(-v.r);
        ctx.font = '700 ' + (11 * u) + 'px ' + F;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#00ff41'; ctx.fillText('N', 0, 0);
        ctx.restore();
        ctx.strokeStyle = '#00ff41'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ring(a, meas.ia ? 16 : 5);
        ring(b, meas.ib ? 16 : 5);
        const t = typeof measText === 'function' ? measText() : '';
        if (t) {
          const distPx = Math.hypot(bx - ax, by - ay);
          let mpp = 0;
          try { mpp = parseFloat(localStorage.getItem('atak-mpp') || '0') || 0; } catch (_) {}
          let dt = 'DIST: ' + Math.round(distPx) + 'px';
          if (mpp > 0) {
            const dm = Math.round(distPx * mpp);
            dt = 'DIST: ' + (dm >= 1000 ? (dm / 1000).toFixed(2) + 'km' : dm + 'm');
          }
          ctx.save(); ctx.translate((ax + bx) / 2, (ay + by) / 2); ctx.rotate(-v.r);
          ctx.font = '700 ' + (12 * u) + 'px ' + F;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          const gt = (typeof grid !== 'undefined' && grid && typeof img !== 'undefined' && img && typeof fmt8 === 'function' && typeof toGrid === 'function')
            ? fmt8(toGrid(b)) : '';
          const tw = Math.max(ctx.measureText(t).width, ctx.measureText(dt).width, gt ? ctx.measureText(gt).width : 0);
          const rows = gt ? 3 : 2;
          const bh = (rows * 17 + 8) * u;
          const top = -bh - 10 * u;
          const bw = tw + 18 * u;
          ctx.fillStyle = 'rgba(9,11,9,.96)'; ctx.fillRect(-bw / 2, top, bw, bh);
          ctx.strokeStyle = '#00ff41'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(-bw / 2, top, bw, bh);
          ctx.fillStyle = '#00ff41'; ctx.fillText(t, 0, top + 12 * u);
          if (gt) {
            ctx.fillStyle = '#e2e8f0'; ctx.fillText(gt, 0, top + 29 * u);
            ctx.fillStyle = '#ff9900'; ctx.fillText(dt, 0, top + 46 * u);
          } else {
            ctx.fillStyle = '#ff9900'; ctx.fillText(dt, 0, top + 29 * u);
          }
          ctx.restore();
        }
        ctx.restore();
      } catch (_) {
        try { baseDrawMeas.apply(this, arguments); } catch (__) {}
      }
    };
    drawMeas._atakEnhanced = true;
  }

  // --- Stage HUD Injection (Telemetry, Scale, Radial Shell, Meter Prompt) ---
  const stage = document.getElementById('stage');
  if (stage) {
    if (!document.getElementById('atak-telemetry')) {
      const tel = document.createElement('div');
      tel.id = 'atak-telemetry';
      tel.innerHTML =
        '<div id="tk-call">ID: OPERATOR  [LOCAL]</div>' +
        '<div id="tk-grid">MGRS: NO GRID LOCK</div>' +
        '<div id="tk-hdg" class="tk-sub">HDG: 000°T   RNG: ---m</div>';
      stage.appendChild(tel);
    }
    if (!document.getElementById('atak-scale')) {
      const sc = document.createElement('div');
      sc.id = 'atak-scale';
      sc.innerHTML = '<span id="atak-scale-txt">SCALE: UNCALIBRATED</span><div id="atak-scale-bar"></div>';
      stage.appendChild(sc);
    }
    if (!document.getElementById('atak-radial')) {
      const rd = document.createElement('div');
      rd.id = 'atak-radial';
      (stage || document.body).appendChild(rd);
    }
    if (!document.getElementById('atak-m-prompt')) {
      const mp = document.createElement('div');
      mp.id = 'atak-m-prompt';
      mp.innerHTML =
        '<span>DIST (METERS):</span>' +
        '<input id="atak-m-in" type="number" value="1000" min="1">' +
        '<button id="atak-m-ok" type="button">OK</button>' +
        '<button id="atak-m-x" type="button">✕</button>';
      document.body.appendChild(mp);
    }
  }

  // --- Telemetry, Scale Calibration & Calibration Import/Export ---
  (function initTelemetryAndCalib() {
    const radial = document.getElementById('atak-radial');
    const tkGrid = document.getElementById('tk-grid');
    const tkHdg = document.getElementById('tk-hdg');
    const scaleTxt = document.getElementById('atak-scale-txt');
    const scaleBar = document.getElementById('atak-scale-bar');
    if (!stage || !scaleTxt || !scaleBar) return;

    let metersPerPx = 0;
    try { metersPerPx = parseFloat(localStorage.getItem('atak-mpp') || '0') || 0; } catch (_) {}
    let scaleCalib = null;

    (function renderCalibLoop() {
      try {
        if (scaleCalib && typeof ctx !== 'undefined' && typeof v !== 'undefined' && typeof c !== 'undefined') {
          const d = typeof dpr !== 'undefined' ? dpr : 1;
          const k = d * v.s, co = Math.cos(v.r), si = Math.sin(v.r);
          ctx.save();
          ctx.setTransform(k * co, k * si, -k * si, k * co, d * v.x, d * v.y);
          const drawTarget = function (wx, wy, col) {
            const r = 12 / v.s;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2 / v.s;
            ctx.beginPath();
            ctx.moveTo(wx - r, wy); ctx.lineTo(wx + r, wy);
            ctx.moveTo(wx, wy - r); ctx.lineTo(wx, wy + r);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(wx, wy, r * 0.6, 0, Math.PI * 2);
            ctx.stroke();
          };
          if (scaleCalib.step >= 2) drawTarget(scaleCalib.x1, scaleCalib.y1, '#3b82f6');
          if (scaleCalib.step === 3) {
            drawTarget(scaleCalib.x2, scaleCalib.y2, '#facc15');
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 1.5 / v.s;
            ctx.setLineDash([5 / v.s, 4 / v.s]);
            ctx.beginPath();
            ctx.moveTo(scaleCalib.x1, scaleCalib.y1);
            ctx.lineTo(scaleCalib.x2, scaleCalib.y2);
            ctx.stroke();
          }
          ctx.restore();
        }
      } catch (_) {}
      requestAnimationFrame(renderCalibLoop);
    })();

    function updateScaleDisplay() {
      if (typeof v === 'undefined' || !scaleTxt || scaleCalib) return;
      if (!metersPerPx) {
        scaleTxt.textContent = 'SCALE: UNCALIBRATED';
        scaleBar.style.width = '90px';
        return;
      }
      const targetMeters = (90 / v.s) * metersPerPx;
      const steps = [10, 25, 50, 100, 250, 500, 1000, 2000, 5000];
      let niceMeters = 100, bestDiff = Infinity;
      steps.forEach((st) => {
        const diff = Math.abs(st - targetMeters);
        if (diff < bestDiff) { bestDiff = diff; niceMeters = st; }
      });
      const barPx = Math.max(30, Math.min(180, (niceMeters / metersPerPx) * v.s));
      scaleBar.style.width = Math.round(barPx) + 'px';
      scaleTxt.textContent = niceMeters >= 1000 ? (niceMeters / 1000) + ' km' : niceMeters + ' m';
    }

    function startMeterCalib() {
      if (typeof img === 'undefined' || !img) { safeToast('Open a map first'); return; }
      const menuEl = document.getElementById('menu');
      if (menuEl) menuEl.classList.remove('open');
      scaleCalib = { step: 1, x1: 0, y1: 0, x2: 0, y2: 0 };
      scaleTxt.textContent = 'TAP POINT 1...';
      safeToast('Point 1: click a spot on the map');
    }

    const gridSec = document.getElementById('gridsec');
    if (gridSec && !document.getElementById('atak-cal-m-btn')) {
      const btnCalM = document.createElement('button');
      btnCalM.id = 'atak-cal-m-btn';
      btnCalM.type = 'button';
      btnCalM.textContent = 'Calibrate meters';
      btnCalM.onclick = startMeterCalib;

      const btnClrM = document.createElement('button');
      btnClrM.id = 'atak-clr-m-btn';
      btnClrM.type = 'button';
      btnClrM.className = 'alt';
      btnClrM.textContent = 'Clear meters';
      btnClrM.onclick = function () {
        metersPerPx = 0;
        try { localStorage.removeItem('atak-mpp'); } catch (_) {}
        scaleCalib = null;
        updateScaleDisplay();
        safeToast('Meter scale cleared');
      };

      const firstBtn = gridSec.querySelector('button');
      if (firstBtn && firstBtn.nextElementSibling) firstBtn.nextElementSibling.after(btnCalM, btnClrM);
      else gridSec.append(btnCalM, btnClrM);
    }

    stage.addEventListener('pointerdown', function (e) {
      if (!scaleCalib || scaleCalib.step === 3 || e.button !== 0 || typeof world !== 'function') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      const pt = world(e);
      const px = pt[0], py = pt[1];
      if (scaleCalib.step === 1) {
        scaleCalib.x1 = px; scaleCalib.y1 = py; scaleCalib.step = 2;
        scaleTxt.textContent = 'TAP POINT 2...';
        safeToast('Point 2: click a second spot on the map');
        safeDraw();
      } else if (scaleCalib.step === 2) {
        const distPx = Math.hypot(px - scaleCalib.x1, py - scaleCalib.y1);
        if (distPx < 5) {
          scaleCalib = null; updateScaleDisplay(); safeDraw();
          safeToast('Points are too close, try again');
          return;
        }
        scaleCalib.x2 = px; scaleCalib.y2 = py; scaleCalib.step = 3;
        scaleTxt.textContent = 'ENTER METERS...';
        safeDraw();
        const box = document.getElementById('atak-m-prompt');
        const inp = document.getElementById('atak-m-in');
        const okBtn = document.getElementById('atak-m-ok');
        const xBtn = document.getElementById('atak-m-x');
        if (!box || !inp) return;
        box.classList.add('open');
        inp.value = '1000';
        setTimeout(() => { inp.focus(); inp.select(); }, 10);
        const closeCalib = function () {
          box.classList.remove('open');
          scaleCalib = null;
          safeDraw();
          updateScaleDisplay();
        };
        const finish = function () {
          const m = parseFloat(inp.value);
          if (m > 0) {
            metersPerPx = m / distPx;
            try { localStorage.setItem('atak-mpp', String(metersPerPx)); } catch (_) {}
            safeToast('Scale calibrated: ' + m + 'm');
          }
          closeCalib();
        };
        if (okBtn) okBtn.onclick = finish;
        if (xBtn) xBtn.onclick = closeCalib;
        inp.onkeydown = function (ev) {
          ev.stopPropagation();
          if (ev.key === 'Enter') finish();
          if (ev.key === 'Escape') closeCalib();
        };
      }
    }, true);

    stage.addEventListener('pointermove', function (e) {
      try {
        if (typeof window.__atakUpdateCallHUD === 'function') window.__atakUpdateCallHUD();
        if (typeof world !== 'function') return;
        const curW = world(e);
        const cx = curW[0], cy = curW[1];
        if (tkGrid) {
          if (typeof grid !== 'undefined' && grid && typeof img !== 'undefined' && img && typeof toGrid === 'function' && typeof fmt8 === 'function' && typeof fmt6 === 'function') {
            const g = toGrid([cx, cy]);
            tkGrid.textContent = 'MGRS: ' + fmt8(g) + ' (' + fmt6(g) + ')';
          } else {
            tkGrid.textContent = 'MGRS: NO GRID LOCK';
          }
        }
        if (tkHdg && typeof v !== 'undefined' && typeof toWorld === 'function' && typeof c !== 'undefined' && c) {
          const r = c.getBoundingClientRect();
          const centerW = toWorld(r.width / 2, r.height / 2);
          const dx = cx - centerW[0], dy = cy - centerW[1];
          const hdg = ((Math.round(Math.atan2(dx, -dy) * 180 / Math.PI) % 360) + 360) % 360;
          let rngTxt = '---m';
          if (metersPerPx > 0) {
            const distM = Math.round(Math.hypot(dx, dy) * metersPerPx);
            rngTxt = distM >= 1000 ? (distM / 1000).toFixed(2) + 'km' : distM + 'm';
          }
          tkHdg.textContent = 'HDG: ' + String(hdg).padStart(3, '0') + '°T   RNG: ' + rngTxt;
          updateScaleDisplay();
        }
      } catch (_) {}
    });

    stage.addEventListener('wheel', () => setTimeout(updateScaleDisplay, 20), { passive: true });
    setTimeout(updateScaleDisplay, 500);

    function injectCalibIOButtons() {
      if (!document.getElementById('atak-marks-row')) {
        let bExp = null, bImp = null;
        document.querySelectorAll('#menu button').forEach((el) => {
          const t = (el.textContent || '').trim().toLowerCase();
          if (t === 'export marks') bExp = el;
          if (t === 'import marks') bImp = el;
        });
        if (bExp && bImp && bExp.parentNode === bImp.parentNode) {
          const row = document.createElement('div');
          row.id = 'atak-marks-row';
          row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;width:100%;';
          bExp.style.setProperty('width', '100%', 'important');
          bImp.style.setProperty('width', '100%', 'important');
          bImp.classList.add('alt');
          bExp.before(row);
          row.append(bExp, bImp);
        }
      }
      const gs = document.getElementById('gridsec');
      if (!gs || document.getElementById('atak-exp-cal')) return;

      const btnExp = document.createElement('button');
      btnExp.id = 'atak-exp-cal';
      btnExp.type = 'button';
      btnExp.textContent = 'Export grid/m';
      btnExp.onclick = function () {
        const hasGrid = typeof grid !== 'undefined' && grid;
        if (!hasGrid && !metersPerPx) { safeToast('Nothing to export (calibrate grid or meters first)'); return; }
        const payload = { type: 'ROTAK_ATAK_CALIBRATION', version: 1, grid: hasGrid ? grid : null, metersPerPx: metersPerPx || 0 };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = 'rotak-calibration.json'; a.click();
        URL.revokeObjectURL(url);
        safeToast('Calibration exported (rotak-calibration.json)');
      };

      const fileInp = document.createElement('input');
      fileInp.type = 'file'; fileInp.accept = '.json,application/json'; fileInp.style.display = 'none';
      fileInp.onchange = function (e) {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = function (ev) {
          try {
            const data = JSON.parse(ev.target.result);
            if (!data || data.type !== 'ROTAK_ATAK_CALIBRATION') { safeToast('Invalid calibration file'); return; }
            if (data.grid && typeof setGrid === 'function') {
              setGrid(data.grid, true);
              if (typeof pushGrid === 'function') pushGrid();
            }
            if (typeof data.metersPerPx === 'number' && data.metersPerPx > 0) {
              metersPerPx = data.metersPerPx;
              try { localStorage.setItem('atak-mpp', String(metersPerPx)); } catch (_) {}
              updateScaleDisplay();
            }
            safeDraw();
            safeToast('Grid & meters imported');
          } catch (_) { safeToast('Error reading JSON file'); }
          fileInp.value = '';
        };
        reader.readAsText(f);
      };

      const btnImp = document.createElement('button');
      btnImp.id = 'atak-imp-cal';
      btnImp.type = 'button';
      btnImp.className = 'alt';
      btnImp.textContent = 'Import grid/m';
      btnImp.onclick = function () {
        if (typeof img === 'undefined' || !img) { safeToast('Open a map first'); return; }
        fileInp.click();
      };

      const clrMBtn = document.getElementById('atak-clr-m-btn') || gs.lastElementChild;
      if (clrMBtn) clrMBtn.after(btnExp, btnImp, fileInp);
      else gs.append(btnExp, btnImp, fileInp);
    }

    injectCalibIOButtons();
    const mBtnIO = document.getElementById('b-menu');
    if (mBtnIO) mBtnIO.addEventListener('click', injectCalibIOButtons);

    stage.addEventListener('pointerdown', function (e) {
      if (!e.ctrlKey || e.button !== 0 || typeof world !== 'function') return;
      e.stopImmediatePropagation();
      e.preventDefault();
      if (typeof grid === 'undefined' || !grid || typeof img === 'undefined' || !img || typeof toGrid !== 'function' || typeof fmt8 !== 'function') {
        safeToast('Calibrate grid first to copy MGRS');
        return;
      }
      const coord8 = fmt8(toGrid(world(e)));
      copyStr(coord8, 'MGRS COPIED: ' + coord8);
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (radial) radial.classList.remove('open');
        scaleCalib = null;
        updateScaleDisplay();
      }
    });
  })();

  // --- Landing Page Overhaul (Without mutating upstream index.html markup) ---
  (function initLandingOverhaul() {
    try { localStorage.setItem('atak-intro', '1'); } catch (_) {}
    const landingEl = document.getElementById('landing');
    if (!landingEl) return;
    if (isElectron()) { landingEl.hidden = true; document.body.classList.remove('is-landing'); return; }

    if (!document.getElementById('atak-topo-bg')) {
      const bgDiv = document.createElement('div');
      bgDiv.id = 'atak-topo-bg';
      bgDiv.style.cssText = 'position:fixed;inset:0;z-index:0;pointer-events:none;background:#07090b;overflow:hidden;';
      bgDiv.innerHTML =
        '<div id="atak-bg-layer" style="position:absolute;inset:0;background:url(\'./images/bg-tactical.png\') center/cover no-repeat;opacity:0;transform:scale(1.03);transition:opacity 1.8s cubic-bezier(0.22,1,0.36,1),transform 2.4s ease-out;"></div>' +
        '<div style="position:absolute;inset:0;background:radial-gradient(circle at 35% 35%,rgba(7,9,11,0.25) 0%,rgba(5,7,9,0.86) 88%);"></div>';
      landingEl.prepend(bgDiv);
      setTimeout(() => {
        const l = document.getElementById('atak-bg-layer');
        if (l) { l.style.opacity = '0.80'; l.style.transform = 'scale(1)'; }
      }, 80);
    }

    const heroBox = landingEl.querySelector('.hero');
    const verStr = 'v' + getActiveVersion();

    if (heroBox && !document.getElementById('atak-hero-top')) {
      const topBar = document.createElement('div');
      topBar.id = 'atak-hero-top';
      topBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;font-family:monospace;font-size:10.5px;font-weight:600;color:#94a3b8;letter-spacing:1.1px;margin-bottom:20px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.08);white-space:nowrap;';
      topBar.innerHTML =
        '<div>RO-TAK <span style="color:#00ff41;font-weight:800;text-shadow:0 0 8px rgba(0,255,65,0.45);background:transparent;">[ENHANCED]</span>  //  SQUAD TACTICAL MAPPING &amp; PLANNING  ·  <span id="atak-hero-ver">' + verStr + '</span></div>';
      heroBox.prepend(topBar);
    }

    if (heroBox && !heroBox.querySelector('.atak-avatars-row')) {
      const origAv = heroBox.querySelector('.avatar');
      if (origAv) {
        const avRow = document.createElement('div');
        avRow.className = 'atak-avatars-row';
        origAv.before(avRow);
        avRow.appendChild(origAv);
        const modCard = document.createElement('div');
        modCard.id = 'atak-mod-card';
        modCard.style.cssText = 'display:inline-flex;align-items:center;gap:11px;padding:6px 14px 6px 6px;border:1px solid rgba(217,38,38,0.55);border-left:3px solid #ef4444;border-radius:2px;';
        modCard.innerHTML =
          '<div style="width:44px;height:44px;border-radius:2px;border:1px solid #ef4444;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;">' +
          '<img id="atak-discord-pfp" src="./images/discord-avatar.png" alt="Zikam" style="width:100%;height:100%;object-fit:cover;display:block;">' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:2px;font-family:monospace;line-height:1.25;">' +
          '<div style="font-size:9.5px;font-weight:700;letter-spacing:1.2px;color:#94a3b8;">OVERHAUL BY</div>' +
          '<div style="font-size:12.5px;font-weight:800;letter-spacing:0.6px;color:#ef4444;">@zikaalm</div>' +
          '<div style="font-size:9px;font-weight:600;letter-spacing:1px;color:#fca5a5;">DISCORD CONTACT</div>' +
          '</div>';
        const pfp = modCard.querySelector('#atak-discord-pfp');
        if (pfp) {
          pfp.onerror = function () {
            if (!this.dataset.try) { this.dataset.try = '1'; this.src = './images/discord-avatar.jpg'; }
            else if (this.dataset.try === '1') { this.dataset.try = '2'; this.src = './images/discord-avatar.webp'; }
            else { this.remove(); }
          };
        }
        avRow.appendChild(modCard);
      }
    }

    const heroH1 = landingEl.querySelector('.hero h1');
    if (heroH1 && !heroH1.dataset.atakPatched) {
      heroH1.dataset.atakPatched = '1';
      heroH1.innerHTML =
        '<div style="font-size:38px;font-weight:900;letter-spacing:-0.5px;color:#f8fafc;line-height:1.05;white-space:nowrap;">BANANA\'S RO-TAK</div>' +
        '<div style="display:inline-flex;align-items:center;gap:10px;margin-top:12px;padding:6px 14px;background:linear-gradient(90deg,rgba(255,153,0,0.22) 0%,rgba(0,255,65,0.14) 100%);border:1px solid rgba(255,153,0,0.6);border-left:3px solid #ff9900;border-radius:2px;font-family:monospace;font-size:11.5px;font-weight:800;letter-spacing:1.4px;color:#ffb84d;white-space:nowrap;"><span>RO-TAK ENHANCED</span><span style="color:#00ff41;font-size:10.5px;border-left:1px solid rgba(255,255,255,0.22);padding-left:10px;">FULL UI OVERHAUL + NEW MECHANICS</span></div>';
      if (heroBox && !heroBox.querySelector('.atak-hero-desc')) {
        const desc = document.createElement('p');
        desc.className = 'atak-hero-desc';
        desc.textContent = 'Complete C2 interface featuring a right-click Radial Menu, guided 9-Line MEDEVAC/CAS forms, Squad ORBAT, and real-time MGRS / HDG / RNG telemetry.';
        heroH1.after(desc);
      }
    }

    const lenterBtn = document.getElementById('lenter');
    if (lenterBtn) {
      lenterBtn.classList.add('atak-primary-btn');
      lenterBtn.addEventListener('click', () => { document.body.classList.remove('is-landing'); });
    }

    // Intercept desktop download menu on landing so links go to Zikam's releases instead of dead Vercel /api/download
    const ldlm = document.getElementById('ldlm');
    if (ldlm) {
      ldlm.querySelectorAll('a').forEach((a) => {
        a.href = RELEASES_URL;
        a.target = '_blank';
        a.rel = 'noopener';
      });
      ldlm.addEventListener('click', function (e) {
        const a = e.target && e.target.closest('a');
        if (!a) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        ldlm.hidden = true;
        const ldl = document.getElementById('ldl');
        if (ldl) ldl.setAttribute('aria-expanded', 'false');
        window.open(RELEASES_URL, '_blank', 'noopener,noreferrer');
      }, true);
    }

    const lghEl = document.getElementById('lgh');
    if (lghEl) {
      const lghBtn = document.createElement('button');
      lghBtn.type = 'button';
      lghBtn.id = 'lgh';
      lghBtn.className = lghEl.className;
      lghBtn.innerHTML = lghEl.innerHTML;
      lghEl.replaceWith(lghBtn);

      const oldPop = document.getElementById('atak-gh-pop');
      if (oldPop) oldPop.remove();

      const pop = document.createElement('div');
      pop.id = 'atak-gh-pop';
      pop.style.cssText = 'display:none;position:fixed;min-width:245px;background:#0d1015;border:1px solid #ef4444;border-top:2px solid #ef4444;border-radius:2px;padding:6px;z-index:99999;box-shadow:0 14px 34px rgba(0,0,0,0.95);flex-direction:column;gap:5px;font-family:monospace;';

      const optMod = document.createElement('button');
      optMod.type = 'button';
      optMod.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;height:36px;padding:0 12px;background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.55);border-radius:2px;color:#ffffff;font:700 10.5px monospace;letter-spacing:0.8px;cursor:pointer;white-space:nowrap;';
      optMod.innerHTML = '<span>ZIKAM\'S OVERHAUL</span><span style="color:#ef4444;">[OVERHAUL] ↗</span>';
      optMod.onclick = function () { pop.style.display = 'none'; window.open(REPO_URL, '_blank', 'noopener'); };

      const optBase = document.createElement('button');
      optBase.type = 'button';
      optBase.style.cssText = 'display:flex;align-items:center;justify-content:space-between;width:100%;height:36px;padding:0 12px;background:#13171c;border:1px solid rgba(255,255,255,0.16);border-radius:2px;color:#cbd5e1;font:700 10.5px monospace;letter-spacing:0.8px;cursor:pointer;white-space:nowrap;';
      optBase.innerHTML = '<span>ORIGINAL RO-TAK</span><span style="color:#94a3b8;">[BASE] ↗</span>';
      optBase.onclick = function () { pop.style.display = 'none'; window.open('https://github.com/rice-evans/RO-TAK', '_blank', 'noopener'); };

      pop.append(optMod, optBase);
      document.body.appendChild(pop);

      lghBtn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (pop.style.display === 'flex') { pop.style.display = 'none'; return; }
        const rect = lghBtn.getBoundingClientRect();
        pop.style.left = rect.left + 'px';
        pop.style.top = (rect.bottom + 6) + 'px';
        pop.style.display = 'flex';
      });
      document.addEventListener('click', function (ev) {
        if (!pop.contains(ev.target) && !lghBtn.contains(ev.target)) pop.style.display = 'none';
      });
    }

    document.querySelectorAll('#landing a, #landing button, #landing span, #landing div').forEach((el) => {
      const txt = (el.textContent || '').trim().toLowerCase();
      if (el.children.length === 0 && (txt === 'introduction' || txt === 'my projects')) {
        el.style.setProperty('display', 'none', 'important');
      }
    });

    document.querySelectorAll('#landing .updated').forEach((el) => {
      el.innerHTML = '<span style="color:#cbd5e1;font-weight:700;letter-spacing:0.8px;">ZIKAM\'S OVERHAUL</span> <span style="color:#475569;margin:0 6px;">|</span> <span id="atak-foot-ver">' + verStr + '</span>';
    });
  })();

  // --- Tutorial Modal ---
  (function initTutorial() {
    if (document.getElementById('atak-tut')) return;
    const aTut = document.createElement('div');
    aTut.id = 'atak-tut';
    aTut.innerHTML =
      '<h3 id="atak-tut-h"></h3>' +
      '<p id="atak-tut-p"></p>' +
      '<div id="atak-tut-foot">' +
      '<div id="atak-tut-dots"></div>' +
      '<div id="atak-tut-btns">' +
      '<button id="atak-tut-skip" type="button">SKIP</button>' +
      '<button id="atak-tut-next" type="button">NEXT</button>' +
      '</div></div>';
    document.body.appendChild(aTut);

    const atakSteps = [
      { t: '01 // TOP ACTION BAR', b: 'Select tactical tools on the top-right Action Bar, or use hotkeys 1-9 / V,B,T,N,W,S,M,P,E. Hold Space to temporarily pan the map.' },
      { t: '02 // ATAK RADIAL MENU', b: 'Right-click anywhere on the map (without dragging) to deploy the circular ATAK Radial Menu with contextual sub-rings & tactical sub-pings.' },
      { t: '03 // TELEMETRY, SCALE & MGRS COPY', b: 'Monitor live MGRS, heading (HDG), and range (RNG) in the bottom-right HUD. Calibrate meters in Menu > Grid Coordinates, and Ctrl+Click any spot to copy 8-digit MGRS.' },
      { t: '04 // 9-LINE, SQUAD ORBAT & SYNC', b: 'Open the left drawers for guided 9-Line / SALUTE / CFF / SITREP reports (Tab) and Squad ORBAT callsigns (O). Manage cache & maps in Menu (≡).' }
    ];

    let aStep = 0;
    const renderATut = function () {
      const s = atakSteps[aStep];
      const h = document.getElementById('atak-tut-h'), p = document.getElementById('atak-tut-p');
      const dots = document.getElementById('atak-tut-dots'), next = document.getElementById('atak-tut-next');
      if (h) h.textContent = s.t;
      if (p) p.textContent = s.b;
      if (dots) {
        dots.innerHTML = '';
        atakSteps.forEach((_, i) => {
          const sp = document.createElement('span');
          if (i === aStep) sp.className = 'on';
          dots.appendChild(sp);
        });
      }
      if (next) next.textContent = aStep === atakSteps.length - 1 ? 'DONE' : 'NEXT';
    };
    const openATut = function () { aStep = 0; renderATut(); aTut.classList.add('show'); };
    const closeATut = function () { aTut.classList.remove('show'); try { localStorage.setItem('atak-tut-done', '1'); } catch (_) {} };

    const nBtn = document.getElementById('atak-tut-next'), sBtn = document.getElementById('atak-tut-skip');
    if (nBtn) nBtn.onclick = () => { if (aStep < atakSteps.length - 1) { aStep++; renderATut(); } else closeATut(); };
    if (sBtn) sBtn.onclick = closeATut;

    const enterBtn = document.getElementById('lenter');
    if (enterBtn) {
      enterBtn.addEventListener('click', () => {
        try { if (!localStorage.getItem('atak-tut-done')) setTimeout(openATut, 350); } catch (_) {}
      });
    }
    document.querySelectorAll('#menu button').forEach((b) => {
      if ((b.textContent || '').toLowerCase().includes('tutorial')) {
        b.addEventListener('click', function (e) {
          e.stopImmediatePropagation();
          const m = document.getElementById('menu');
          if (m) m.classList.remove('open');
          openATut();
        }, true);
      }
    });
  })();

  // --- Didactic 9-Line, SALUTE, CFF, SITREP & Mission Scratchpad ---
  (function initReportsAndDidactic() {
    const NL_HINTS = {
      m: {
        intro: 'MEDEVAC 9-LINE: Request medical helicopter evacuation. Fill out the active lines and click COPY to paste into squad chat.',
        lines: [
          '8-digit MGRS grid of the Landing Zone (LZ). Tap the crosshair icon to pick directly on the map.',
          'Radio frequency & your squad callsign so the pilot can contact you.',
          'Patient count by urgency: A = Critical/Life-threatening, B = Urgent surgery, C = Priority, D = Routine.',
          'Special equipment required on the aircraft (Hoist = winch/rope, Extraction = jungle penetrator).',
          'Patient count by mobility: L = Litter (stretcher/cannot walk), A = Ambulatory (walking wounded).',
          'Enemy threat at the LZ: N = No enemy, P = Possible enemy, E = Enemy in area (caution), X = Hot LZ (armed escort needed).',
          'How you will mark the LZ for the pilot (Panels, Flare/Pyro, Colored Smoke, or None).',
          'Nationality and status of patients (Friendly military, Civilian, Allied forces, or Enemy Prisoner).',
          'CBRN contamination at the LZ (Chemical, Biological, Radiological, Nuclear, or None).'
        ]
      },
      c: {
        intro: 'CAS 9-LINE: Request Close Air Support (airstrike / gun run) on a target. Fill the lines and click COPY to send to pilots.',
        lines: [
          'Type 1 = Visual on both target & aircraft | Type 2 = Visual on target OR aircraft | Type 3 = Area engagement.',
          'Initial Point / Battle Position: Landmark or MGRS grid where the aircraft starts its attack run.',
          'Compass heading (degrees) from the IP to the target, plus Left/Right offset if needed.',
          'Distance from the Initial Point (IP) to the target (in Nautical Miles or meters).',
          'Target elevation above sea level (e.g., 120 FT or 40 M).',
          'Brief description of the target (e.g., "Enemy BTR behind red warehouse", "Mortar position").',
          'Exact 8-digit MGRS grid of the target. Tap the crosshair icon to pick directly on the map.',
          'How the target is marked (Laser, Smoke color, IR strobe, or None). 4-digit Laser Code (1111-1788).',
          'Direction and distance of the closest friendly troops from the target (e.g., "SOUTH 300M").',
          'Safe compass direction for the aircraft to exit after firing (away from enemy anti-air).',
          'Additional remarks: enemy AA threats, final attack heading restrictions, or cleared hot status.'
        ]
      },
      s: {
        intro: 'SALUTE REPORT: Quick enemy sighting report (also works as a SPOT report). Fill in what you saw and click COPY.',
        lines: [
          'Size: how many enemies you saw (people, vehicles, or both). Example: 4 PAX, 2 vehicles.',
          'Activity: what they are doing right now and which way they are heading.',
          'Location: 8-digit MGRS grid of the ENEMY (not yours). Tap the crosshair icon to pick it on the map.',
          'Unit / uniform: faction, camo, insignia or markings that tell you who they are.',
          'Time: when you saw them. Use Zulu time if your squad does (e.g. 1342Z), or write NOW.',
          'Equipment: weapons and vehicles you can identify (RPG, MG, BTR, technical, mortar...).',
          'Extra details: your own position, where you are watching from, what you plan to do next.'
        ]
      },
      f: {
        intro: 'CALL FOR FIRE: Request mortar or artillery on a target. Fill the lines, COPY, and read them to the fire unit.',
        lines: [
          'Your callsign and the callsign of the fire unit you are calling. Example: HAMMER 6, THIS IS WOLF 2.',
          'Adjust Fire = correct rounds | Fire for Effect = full salvo | Suppress = pin enemy down.',
          '8-digit MGRS grid of the TARGET. Tap the crosshair icon to pick it on the map.',
          'Compass bearing from YOU to the target for LEFT / RIGHT corrections.',
          'What the target is, how many, what they are doing, and cover status.',
          'HE = explosive rounds. Smoke = concealment or marking. Illumination = light up area.',
          'How many rounds to fire, or how many tubes / guns. Example: 3 RDS.',
          'Say DANGER CLOSE when friendly troops are near the target.',
          'When Ready = fire ASAP | At My Command = wait for FIRE | Time on Target = simultaneous impact.',
          'Corrections along observer-target line. Example: LEFT 50, ADD 100 or DROP 100.',
          'Extra info for the fire unit. Finish with END OF MISSION when complete.'
        ]
      },
      r: {
        intro: 'SITREP: Short status update for command. Fill the lines and click COPY to post it in squad chat.',
        lines: [
          'Time of the report. Zulu time (e.g. 1342Z) or NOW.',
          'Your callsign or squad name.',
          '8-digit MGRS grid of your position. Tap the crosshair icon to pick it on the map.',
          'What your element is doing right now (holding, moving, assaulting, resting...).',
          'Enemy contact or activity near you: where, how many, how strong.',
          'Your headcount: Total people, WIA (wounded) and KIA (killed).',
          'Ammo, medical supplies and fuel. Green = good, Amber = running low, Red = critical.',
          'What you plan to do next and roughly when.',
          'What you need from command: resupply, MEDEVAC, CAS, reinforcements...'
        ]
      },
      n: {
        intro: 'MISSION SCRATCHPAD: Free-form tactical notes, frequencies, callsigns, and objectives. Saved automatically.'
      }
    };

    const ATAK_REPORTS = {
      s: {
        label: 'SALUTE', title: 'SALUTE REPORT', style: 'tag',
        rows: [
          ['S', 'Size', 'text', '4 PAX'],
          ['A', 'Activity', 'text', 'MOVING N ON ROAD'],
          ['L', 'Location', 'grid'],
          ['U', 'Unit / uniform', 'text', 'RED CAMO, AK + RPG'],
          ['T', 'Time observed', 'text', '1342Z'],
          ['E', 'Equipment', 'text', '2 TECHNICALS, 1 BTR'],
          ['', 'Remarks', 'area']
        ]
      },
      f: {
        label: 'CFF', title: 'CALL FOR FIRE', style: 'plain',
        rows: [
          ['1', 'Observer / fire unit', 'text', 'HAMMER 6 THIS IS WOLF 2'],
          ['2', 'Mission type', 'one', [['A', 'Adjust fire'], ['F', 'Fire for effect'], ['S', 'Suppress'], ['I', 'Immediate suppression']]],
          ['3', 'Target location', 'grid'],
          ['4', 'Observer-target direction', 'text', '270 DEG'],
          ['5', 'Target description', 'text', '3 BTR IN THE OPEN'],
          ['6', 'Ammunition', 'one', [['H', 'HE'], ['S', 'Smoke'], ['I', 'Illumination']]],
          ['7', 'Rounds / volume', 'text', '3 RDS'],
          ['8', 'Friendlies close?', 'one', [['N', 'No'], ['Y', 'Danger close']]],
          ['9', 'Method of control', 'one', [['R', 'When ready'], ['M', 'At my command'], ['T', 'Time on target']]],
          ['10', 'Corrections', 'text', 'LEFT 50 ADD 100'],
          ['', 'Remarks', 'area']
        ]
      },
      r: {
        label: 'SITREP', title: 'SITREP', style: 'plain',
        rows: [
          ['1', 'Time', 'text', '1342Z'],
          ['2', 'Unit / callsign', 'text', 'WOLF 2'],
          ['3', 'Location', 'grid'],
          ['4', 'Activity', 'text', 'HOLDING AT OBJ ALPHA'],
          ['5', 'Enemy', 'text', 'LIGHT CONTACT N'],
          ['6', 'Personnel', 'count', [['T', 'Total'], ['W', 'WIA'], ['K', 'KIA']]],
          ['7', 'Supplies', 'one', [['G', 'Green'], ['A', 'Amber'], ['R', 'Red']]],
          ['8', 'Next action', 'text', 'MOVE TO OBJ BRAVO'],
          ['9', 'Requests', 'text', 'NEED RESUPPLY']
        ]
      }
    };

    function atakReportText(key, data) {
      const R = ATAK_REPORTS[key];
      if (!R) return '';
      const D = data || {};
      const out = [R.title];
      R.rows.forEach((row, i) => {
        const tag = row[0], label = row[1], type = row[2], ex = row[3], val = D['l' + i];
        let t = '';
        if (type === 'count') {
          t = val && typeof val === 'object'
            ? ex.filter((p) => val[p[0]]).map((p) => p[1].toUpperCase() + ' ' + val[p[0]]).join(', ')
            : '';
        } else if (type === 'many') {
          t = Array.isArray(val) ? ex.filter((p) => val.includes(p[0])).map((p) => p[1]).join(', ') : '';
        } else if (type === 'one') {
          const o = ex.find((p) => p[0] === val);
          t = o ? o[1] : '';
        } else {
          t = typeof val === 'string' ? val.trim() : '';
        }
        if (!t) return;
        out.push((R.style === 'tag' && tag ? tag + ' - ' : '') + label.toUpperCase() + ': ' + t.toUpperCase());
      });
      if (out.length === 1) out.push('(EMPTY)');
      return out.join('\n');
    }

    const tabs = document.getElementById('nlTabs');
    if (tabs && typeof NL !== 'undefined' && typeof nlD !== 'undefined' && typeof nlPaint === 'function' && !NL.s) {
      Object.keys(ATAK_REPORTS).forEach((k) => {
        NL[k] = ATAK_REPORTS[k].rows;
        if (!nlD[k] || typeof nlD[k] !== 'object') nlD[k] = {};
      });
      try {
        const saved = JSON.parse(localStorage.getItem('atak-9line') || 'null');
        if (saved && typeof saved === 'object') {
          Object.keys(ATAK_REPORTS).forEach((k) => {
            if (saved[k] && typeof saved[k] === 'object') nlD[k] = saved[k];
          });
          if (ATAK_REPORTS[saved.t]) nlTab = saved.t;
        }
      } catch (_) {}
      const notesBtn = tabs.querySelector('button[data-t="n"]');
      Object.keys(ATAK_REPORTS).forEach((k) => {
        if (tabs.querySelector('button[data-t="' + k + '"]')) return;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.t = k;
        b.textContent = ATAK_REPORTS[k].label;
        b.onclick = function () {
          nlTab = k;
          if (typeof nlPick !== 'undefined') nlPick = null;
          if (typeof nlSave === 'function') nlSave();
          nlPaint();
        };
        if (notesBtn) tabs.insertBefore(b, notesBtn);
        else tabs.appendChild(b);
      });
      if (typeof nlText === 'function' && !nlText._atakReports) {
        const baseNlText = nlText;
        nlText = function () {
          return ATAK_REPORTS[nlTab] ? atakReportText(nlTab, nlD[nlTab]) : baseNlText();
        };
        nlText._atakReports = true;
      }
      if (ATAK_REPORTS[nlTab] && document.getElementById('nl') && document.getElementById('nl').classList.contains('open')) {
        nlPaint();
      }
    }

    // Mutually close 9-Line & Squad ORBAT when either opens
    if (typeof nlOpen === 'function' && !nlOpen._atakCoord) {
      const origNlOpen = nlOpen;
      nlOpen = function (on) {
        try {
          const orbEl = document.getElementById('atak-orbat');
          if (on && orbEl && orbEl.classList.contains('open') && typeof window.orbatOpen === 'function') {
            window.orbatOpen(false);
          }
        } catch (_) {}
        return origNlOpen.apply(this, arguments);
      };
      nlOpen._atakCoord = true;
    }

    let nlBusy = false;
    function enhance9LineDidactic() {
      if (nlBusy) return;
      nlBusy = true;
      try {
        const nlBody = document.getElementById('nlBody');
        const activeTabBtn = document.querySelector('#nlTabs button.on');
        if (!nlBody || !activeTabBtn) return;
        const tabKey = activeTabBtn.dataset.t || 'm';
        const guide = NL_HINTS[tabKey];
        if (!guide) return;

        if (!nlBody.querySelector('.atak-nl-intro')) {
          const banner = document.createElement('div');
          banner.className = 'atak-nl-intro';
          banner.style.cssText = 'margin:0 0 8px 0;padding:8px 10px;background:rgba(0,255,65,0.08);border:1px solid rgba(0,255,65,0.35);border-left:3px solid #00ff41;border-radius:2px;font-size:10.5px;line-height:1.45;color:#cbd5e1;';
          banner.textContent = guide.intro;
          nlBody.prepend(banner);
        }

        if (guide.lines) {
          nlBody.querySelectorAll('.nlr').forEach((row, idx) => {
            if (!row.querySelector('.nlr-head')) {
              const badge = row.querySelector(':scope > b');
              const title = row.querySelector(':scope > span');
              if (badge && title) {
                const head = document.createElement('div');
                head.className = 'nlr-head';
                badge.before(head);
                head.append(badge, title);
              }
            }
            const optBtns = row.querySelectorAll('.nlo, .nlc');
            if (optBtns.length > 0 && !row.querySelector('.nlopts')) {
              const wrap = document.createElement('div');
              wrap.className = 'nlopts';
              optBtns[0].before(wrap);
              optBtns.forEach((btn) => wrap.appendChild(btn));
            }
            const inp = row.querySelector('input[type="text"], input:not([type])');
            const pk = row.querySelector('.nlpk');
            if (inp && pk && !row.querySelector('.nl-inp-row')) {
              const iRow = document.createElement('div');
              iRow.className = 'nl-inp-row';
              iRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:6px;width:100%;';
              inp.before(iRow);
              iRow.append(inp, pk);
            }
            if (!row.querySelector('.atak-nl-hint')) {
              const hintText = guide.lines[idx];
              const headEl = row.querySelector('.nlr-head');
              if (hintText && headEl) {
                const hint = document.createElement('div');
                hint.className = 'atak-nl-hint';
                hint.style.cssText = 'font-size:10px;line-height:1.4;color:#8a998a;margin:3px 0 6px 0;text-transform:none;letter-spacing:0;';
                hint.textContent = hintText;
                headEl.after(hint);
              }
            }
          });
        }

        const noteArea = nlBody.querySelector('textarea.nlnotes');
        if (noteArea && !nlBody.querySelector('.atak-notes-tools')) {
          noteArea.placeholder = 'Write squad callsigns, radio frequencies, rally points, or mission objectives here...';
          const toolsWrap = document.createElement('div');
          toolsWrap.className = 'atak-notes-tools';
          toolsWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:8px;';
          const tplRow = document.createElement('div');
          tplRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:5px;';

          const insertSnippet = function (txt) {
            const curVal = noteArea.value;
            noteArea.value = curVal ? (curVal.endsWith('\n') ? curVal + txt : curVal + '\n' + txt) : txt;
            noteArea.dispatchEvent(new Event('input', { bubbles: true }));
            noteArea.focus();
          };
          const templates = [
            { label: '+ FREQS', code: '=== COMMS PLAN (PACE) ===\nPRI FREQ: [   .  ]  |  ALT FREQ: [   .  ]\nCOMMAND : [   .  ]  |  AIR/CAS : [   .  ]\nMEDEVAC : [   .  ]  |  SQUAD   : [   .  ]\nCALLSIGN: [        ]' },
            { label: '+ OBJ', code: '=== OBJECTIVES ===\n[ ] PRIMARY: \n[ ] SECONDARY: \n[ ] EXFIL LZ: ' },
            { label: '+ BRIEF', code: '=== OPORD BRIEF ===\n1. ENEMY: \n2. FRIENDLY: \n3. MISSION: \n4. EXECUTION: ' },
            {
              label: '+ MGRS',
              action: function () {
                if (typeof grid === 'undefined' || !grid || typeof img === 'undefined' || !img || typeof toWorld !== 'function' || typeof c === 'undefined' || !c) {
                  safeToast('Calibrate grid first');
                  return;
                }
                const r = c.getBoundingClientRect();
                insertSnippet('GRID: ' + fmt8(toGrid(toWorld(r.width / 2, r.height / 2))));
              }
            }
          ];
          templates.forEach((item) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'nlo';
            b.textContent = item.label;
            b.style.cssText = 'padding:5px 4px;font-size:10px;font-weight:700;';
            b.onclick = item.action ? item.action : () => insertSnippet(item.code);
            tplRow.appendChild(b);
          });

          const counterBar = document.createElement('div');
          counterBar.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:#0d100d;border:1px solid #222b22;border-radius:2px;font-size:10px;color:#8a998a;';
          const countTxt = document.createElement('span');
          const modeBtn = document.createElement('button');
          modeBtn.type = 'button';
          modeBtn.style.cssText = 'background:#141814;border:1px solid #2c382c;border-radius:2px;color:#00ff41;font:700 9.5px monospace;padding:2px 6px;cursor:pointer;';
          let isNitro = false;
          try { isNitro = localStorage.getItem('atak-dc-nitro') === '1'; } catch (_) {}
          const updateCounter = function () {
            const len = noteArea.value.length, limit = isNitro ? 4000 : 2000;
            modeBtn.textContent = isNitro ? 'NITRO (4K)' : 'DISCORD (2K)';
            countTxt.textContent = 'CHARS: ' + len + ' / ' + limit;
            countTxt.style.color = len > limit ? '#ff4d4d' : (len > limit * 0.85 ? '#ff9900' : '#00ff41');
          };
          modeBtn.onclick = function () {
            isNitro = !isNitro;
            try { localStorage.setItem('atak-dc-nitro', isNitro ? '1' : '0'); } catch (_) {}
            updateCounter();
          };
          noteArea.addEventListener('input', updateCounter);
          updateCounter();
          counterBar.append(countTxt, modeBtn);
          toolsWrap.append(tplRow, counterBar);
          noteArea.after(toolsWrap);
        }
      } catch (_) {} finally {
        nlBusy = false;
      }
    }

    const nlContainer = document.getElementById('nl');
    if (nlContainer) {
      const nlBodyEl = document.getElementById('nlBody');
      if (nlBodyEl) new MutationObserver(enhance9LineDidactic).observe(nlBodyEl, { childList: true });
      nlContainer.addEventListener('click', () => setTimeout(enhance9LineDidactic, 15));
      setTimeout(enhance9LineDidactic, 100);
    }
  })();

  // --- Native Maps, Sawang Presets [WIP] & Map Loading HUD (Web + Electron IPC) ---
  (function initMapsAndLoader() {
    const PRESET_MAPS = [
      { name: 'SAWANG', path: './images/SawangFull.png' },
      { name: 'RONOGRAD', path: './images/Rono16k.png' }
    ];

    const loadingHud = document.createElement('div');
    loadingHud.id = 'atak-map-loading';
    loadingHud.style.cssText = 'display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99999;background:rgba(9,11,9,0.96);border:1px solid #00ff41;border-top:2px solid #00ff41;border-radius:2px;padding:16px 28px;box-shadow:0 12px 40px rgba(0,0,0,0.92),0 0 20px rgba(0,255,65,0.2);font-family:monospace;text-align:center;pointer-events:none;';
    loadingHud.innerHTML =
      '<div id="atak-load-txt" style="color:#00ff41;font-size:15px;font-weight:800;letter-spacing:2px;">LOADING.</div>' +
      '<div id="atak-load-sub" style="color:#94a3b8;font-size:10px;margin-top:6px;letter-spacing:1px;">DECODING NATIVE MAP TEXTURE</div>' +
      '<div id="atak-load-bar" style="display:none;margin-top:10px;height:5px;background:#1b221b;border:1px solid #2c382c;border-radius:2px;overflow:hidden;"><div id="atak-load-fill" style="width:0%;height:100%;background:#00ff41;transition:width .15s linear;"></div></div>';
    document.body.appendChild(loadingHud);

    window.atakResetLoad = function () {
      const sub = document.getElementById('atak-load-sub');
      const bar = document.getElementById('atak-load-bar');
      const fill = document.getElementById('atak-load-fill');
      if (sub) sub.textContent = 'DECODING NATIVE MAP TEXTURE';
      if (bar) bar.style.display = 'none';
      if (fill) { fill.style.width = '0%'; fill.style.opacity = '1'; }
    };

    window.atakLoadProgress = function (info) {
      const sub = document.getElementById('atak-load-sub');
      const bar = document.getElementById('atak-load-bar');
      const fill = document.getElementById('atak-load-fill');
      if (!sub || !bar || !fill || !info) return;
      const mb = (n) => (n / 1048576).toFixed(1);
      if (info.phase === 'cache') {
        sub.textContent = 'LOADING FROM LOCAL CACHE';
        bar.style.display = 'none';
      } else if (info.phase === 'download') {
        bar.style.display = 'block';
        if (info.total > 0) {
          const pct = Math.max(0, Math.min(100, Math.round(info.loaded * 100 / info.total)));
          sub.textContent = 'DOWNLOADING ' + pct + '%  ·  ' + mb(info.loaded) + ' / ' + mb(info.total) + ' MB';
          fill.style.opacity = '1';
          fill.style.width = pct + '%';
        } else {
          sub.textContent = 'DOWNLOADING  ·  ' + mb(info.loaded || 0) + ' MB';
          fill.style.opacity = '.35';
          fill.style.width = '100%';
        }
      }
    };

    let loadAnimTimer = null;
    window.showAtakLoading = function (show) {
      const txtEl = document.getElementById('atak-load-txt');
      if (show) {
        let dots = 1;
        if (txtEl) txtEl.textContent = 'LOADING.';
        loadingHud.style.display = 'block';
        window.atakResetLoad();
        clearInterval(loadAnimTimer);
        loadAnimTimer = setInterval(() => {
          dots = (dots % 3) + 1;
          if (txtEl) txtEl.textContent = 'LOADING' + '.'.repeat(dots);
        }, 320);
      } else {
        clearInterval(loadAnimTimer);
        loadingHud.style.display = 'none';
      }
    };

    if (isElectron() && typeof window.rotak.onMapProgress === 'function') {
      window.rotak.onMapProgress((info) => window.atakLoadProgress(info));
    }

    if (typeof setImg === 'function' && !setImg._atakWrapped) {
      const origSetImg = setImg;
      setImg = function (src, opt) {
        const useElectronCache = isElectron() && typeof window.rotak.loadMap === 'function' && typeof src === 'string' && LAZY_MAP_RE.test(src);
        window.showAtakLoading(true);
        return new Promise((resolve) => {
          requestAnimationFrame(() => {
            setTimeout(() => {
              const runLoad = useElectronCache
                ? window.rotak.loadMap(src).then((res) => {
                    if (!res || !res.ok || !res.url) throw new Error((res && res.error) || 'Map download failed');
                    return origSetImg(res.url, opt);
                  })
                : origSetImg(src, opt);

              Promise.resolve(runLoad).then((res) => {
                window.showAtakLoading(false);
                resolve(!!res);
              }).catch((err) => {
                console.error('[RO-TAK Overhaul] setImg error:', err);
                window.showAtakLoading(false);
                resolve(false);
              });
            }, 30);
          });
        });
      };
      setImg._atakWrapped = true;
    }

    const menuEl = document.getElementById('menu');
    const gridSecEl = document.getElementById('gridsec');
    if (menuEl && gridSecEl && !document.getElementById('atak-maps-sec')) {
      menuEl.querySelectorAll('button').forEach((b) => {
        if ((b.textContent || '').trim().toUpperCase() === 'BRM5 MAPS') b.style.display = 'none';
      });

      const mapBox = document.createElement('div');
      mapBox.id = 'atak-maps-sec';
      mapBox.style.cssText = 'display:grid;grid-template-columns:1fr 72px;gap:6px;border-top:1px solid #2b382b;padding-top:8px;';

      const sh = document.createElement('div');
      sh.className = 'sh';
      sh.style.gridColumn = '1 / -1';
      sh.textContent = 'TACTICAL MAPS (NATIVE RES)';

      const selMap = document.createElement('select');
      selMap.style.cssText = 'height:24px;background:#141814;border:1px solid #2c382c;border-radius:2px;color:#00ff41;font:700 10.5px monospace;padding:0 6px;outline:none;';
      PRESET_MAPS.forEach((m) => {
        const opt = document.createElement('option');
        opt.value = m.path; opt.textContent = m.name;
        selMap.appendChild(opt);
      });

      const btnLoadPreset = document.createElement('button');
      btnLoadPreset.type = 'button';
      btnLoadPreset.textContent = 'LOAD';
      btnLoadPreset.onclick = function () {
        if (typeof room !== 'undefined' && room) {
          safeToast('Native maps only load in LOCAL mode, leave the room first.');
          return;
        }
        const val = selMap.value;
        if (typeof setImg === 'function') {
          setImg(val, { reset: true, fit: true }).then((ok) => {
            if (ok) {
              try {
                localStorage.removeItem('atak-map');
                localStorage.setItem('atak-native-map', val);
              } catch (_) {}
              safeToast('Loaded: ' + selMap.options[selMap.selectedIndex].text);
              menuEl.classList.remove('open');
            } else {
              safeToast('Failed to load map: ' + val);
            }
          });
        }
      };

      const btnFile = document.createElement('button');
      btnFile.type = 'button'; btnFile.className = 'alt'; btnFile.textContent = 'LOAD FROM PC';
      btnFile.onclick = () => { const fIn = document.getElementById('file'); if (fIn) fIn.click(); };
      const pcInput = document.getElementById('file');
      if (pcInput) pcInput.addEventListener('change', () => { try { localStorage.removeItem('atak-native-map'); } catch (_) {} });

      const btnAddMulti = document.createElement('button');
      btnAddMulti.type = 'button'; btnAddMulti.className = 'alt'; btnAddMulti.textContent = '+ ADD MAP';
      btnAddMulti.onclick = () => {
        if (typeof openSide === 'function') { menuEl.classList.remove('open'); openSide('mp'); }
      };

      mapBox.append(sh, selMap, btnLoadPreset, btnFile, btnAddMulti);
      gridSecEl.before(mapBox);
    }

    if (menuEl && gridSecEl && !document.getElementById('atak-presets-sec')) {
      const presetBox = document.createElement('div');
      presetBox.id = 'atak-presets-sec';
      presetBox.style.cssText = 'display:flex;flex-direction:column;gap:6px;border-top:1px solid #2b382b;padding-top:8px;';
      const header = document.createElement('div');
      header.className = 'sh';
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;';
      header.innerHTML =
        '<span>SAWANG INTEL PRESETS</span>' +
        '<span style="background:rgba(255,153,0,0.18);border:1px solid #ff9900;color:#ff9900;padding:1px 6px;border-radius:2px;font-size:9px;font-weight:800;letter-spacing:0.8px;">WIP</span>';
      const desc = document.createElement('div');
      desc.style.cssText = 'font-size:10px;line-height:1.4;color:#8a998a;';
      desc.textContent = 'One-click tactical overlays for Sawang Island (Mortars, VIPs, Objectives, AA sites & Enemy FOBs).';
      const gridBtns = document.createElement('div');
      gridBtns.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:5px;';
      [
        { id: 'mortars', label: 'MORTAR PITS' },
        { id: 'vips', label: 'HVT / VIPs' },
        { id: 'obj', label: 'OBJECTIVES' },
        { id: 'aa', label: 'AA / SAM SITES' },
        { id: 'enemies', label: 'ENEMY FOBs' },
        { id: 'all', label: 'VEHICLES' }
      ].forEach((cat) => {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'alt';
        btn.style.cssText = 'display:flex;align-items:center;justify-content:space-between;padding:0 8px;opacity:0.78;';
        btn.innerHTML = '<span>' + cat.label + '</span><span style="color:#ff9900;font-size:9px;">WIP</span>';
        btn.onclick = () => safeToast('[WIP] ' + cat.label + ' preset coordinates coming in next update');
        gridBtns.appendChild(btn);
      });
      presetBox.append(header, desc, gridBtns);
      gridSecEl.before(presetBox);
    }

    // Restore native map on startup when in local mode
    setTimeout(() => {
      try {
        if ((typeof room === 'undefined' || !room) && (typeof img === 'undefined' || !img) && !localStorage.getItem('atak-map')) {
          const savedNative = localStorage.getItem('atak-native-map');
          if (savedNative && typeof setImg === 'function') setImg(savedNative, { fit: false });
        }
      } catch (_) {}
    }, 80);
  })();

  // --- Didactic NATO Symbol Builder ---
  (function initSymPanelDidactic() {
    const SYM_FIELD_HINTS = {
      'Standard': 'MIL-STD-2525D (US) or APP-6D (EU NATO).',
      'Context': 'Reality = Live op | Exercise = Training.',
      'Affiliation': 'Friend (Blue), Hostile (Red), Neutral (Green).',
      'Symbol set': 'Domain: Land Unit, Air, Sea, Equipment.',
      'Status': 'Present = Confirmed | Planned = Anticipated.',
      'Headquarters / task force': 'Adds HQ flag staff or Task Force bracket.',
      'Echelon / mobility': 'Unit size (Squad/Platoon) or vehicle wheels.',
      'Modifier 1': 'Top badge (Airborne, Sniper, Anti-Tank).',
      'Modifier 2': 'Bottom badge (Light, Heavy, Mountain).',
      'Reinforced / reduced': '(+) = Reinforced | (-) = Reduced strength.',
      'Stack': 'Stacks icons to show a group/platoon.',
      'Colors': 'App colors = Classic | Light/Dark = Muted.'
    };
    const SYM_TEXT_GUIDE = {
      'Unit name / designation': { ph: 'e.g. ALPHA 1-1', desc: 'Callsign or squad ID shown on map.' },
      'Higher formation': { ph: 'e.g. 2ND BN', desc: 'Parent unit / battalion / command.' },
      'Additional information': { ph: 'e.g. MOVING N', desc: 'Free tactical note around symbol.' },
      'Type': { ph: 'e.g. BTR-82 / M4', desc: 'Vehicle model or weapon system.' },
      'Staff comments': { ph: 'e.g. LOW AMMO', desc: 'Internal HQ / command remarks.' },
      'Quantity': { ph: 'e.g. 4x PAX', desc: 'Number of troops or vehicles.' },
      'Altitude / depth': { ph: 'e.g. 500 FT', desc: 'Flight altitude or dive depth.' },
      'Speed': { ph: 'e.g. 45 KMH', desc: 'Movement speed of the unit.' },
      'Direction (degrees)': { ph: '0 - 359', desc: 'Draws a heading arrow (0=N, 90=E).' },
      'Date time group': { ph: 'e.g. 171030Z', desc: 'Timestamp of intel report.' },
      'Location': { ph: 'e.g. 1234 5678', desc: 'MGRS grid text label on symbol.' },
      'Combat effectiveness': { ph: 'e.g. GREEN / 85%', desc: 'Unit readiness / health status.' },
      'Common identifier': { ph: 'e.g. HVT-01', desc: 'Target or track reference ID.' },
      'Evaluation rating': { ph: 'e.g. B2', desc: 'Intel reliability score (A1-F6).' },
      'IFF / SIF / AIS': { ph: 'e.g. MODE 3', desc: 'Transponder / Friend-or-Foe code.' },
      'Signature equipment': { ph: 'e.g. RADAR', desc: 'Detectable electronic emission.' },
      'Special headquarters': { ph: 'e.g. TOC / FOB', desc: 'Command post classification.' },
      'Platform type': { ph: 'e.g. ROTARY', desc: 'Airframe or hull category.' },
      'Guarded unit': { ph: 'e.g. CONVOY', desc: 'Unit being escorted or protected.' },
      'Special designator': { ph: 'e.g. MEDEVAC', desc: 'Special mission role tag.' },
      'Equipment teardown time': { ph: 'e.g. 10 MIN', desc: 'Time to pack up & move.' }
    };

    function enhanceSymPanelDidactic() {
      const spEl = document.getElementById('sympanel');
      if (!spEl || !spEl.querySelector('.sb-head')) return;
      if (!spEl.querySelector('#atak-sym-guide')) {
        const guideBox = document.createElement('div');
        guideBox.id = 'atak-sym-guide';
        guideBox.style.cssText = 'padding:8px;background:rgba(0,255,65,0.07);border:1px solid rgba(0,255,65,0.35);border-left:3px solid #00ff41;border-radius:2px;font-size:10px;line-height:1.4;color:#cbd5e1;';
        guideBox.innerHTML = '<strong style="color:#00ff41;">HOW TO PLACE SYMBOLS:</strong> 1) Set Affiliation &amp; Unit type below. 2) Click anywhere on the map to deploy.';
        spEl.querySelector('.sb-head').after(guideBox);
      }
      spEl.querySelectorAll('.sb-f').forEach((lbl) => {
        const span = lbl.querySelector('span');
        if (!span || lbl.dataset.didacticDone) return;
        lbl.dataset.didacticDone = '1';
        const title = span.textContent.trim();
        let hintText = SYM_FIELD_HINTS[title] || '';
        const txtInfo = SYM_TEXT_GUIDE[title];
        if (txtInfo) {
          hintText = txtInfo.desc;
          const inp = lbl.querySelector('input[type="text"]');
          if (inp) inp.placeholder = txtInfo.ph;
        }
        if (hintText) {
          lbl.style.display = 'flex';
          lbl.style.flexDirection = 'column';
          lbl.style.justifyContent = 'space-between';
          const sub = document.createElement('div');
          sub.style.cssText = 'font-size:9px;line-height:1.25;color:#788a78;margin-top:3px;text-transform:none;letter-spacing:0;font-weight:400;';
          sub.textContent = hintText;
          lbl.appendChild(sub);
        }
      });
      const detSum = spEl.querySelector('details.sb-txt summary');
      if (detSum && !detSum.dataset.enhanced) {
        detSum.dataset.enhanced = '1';
        detSum.textContent = 'TEXT & LABELS (CALLSIGN, HEADING, GRID)';
      }
    }

    const spTarget = document.getElementById('sympanel');
    if (spTarget) {
      new MutationObserver(enhanceSymPanelDidactic).observe(spTarget, { childList: true, subtree: true });
      enhanceSymPanelDidactic();
    }
  })();

  // --- MGRS Grid Toggle, Stealth Audio, Dual Clock & OP CLOCK ---
  (function initHudClockAndOp() {
    const nav2 = document.getElementById('navbtns2');
    if (nav2 && typeof setg !== 'undefined') {
      if (!document.getElementById('gridTog')) {
        const gBtn = document.createElement('button');
        gBtn.id = 'gridTog';
        gBtn.type = 'button';
        gBtn.title = 'Toggle MGRS Grid (G)';
        gBtn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>';
        const syncGridBtn = function () {
          gBtn.classList.toggle('off', !setg.showGrid);
          gBtn.classList.toggle('on', !!setg.showGrid);
          if (typeof GR !== 'undefined' && GR && GR.show) GR.show.checked = !!setg.showGrid;
        };
        window.toggleMgrsGrid = function () {
          setg.showGrid = !setg.showGrid;
          try { localStorage.setItem('atak-set', JSON.stringify(setg)); } catch (_) {}
          syncGridBtn();
          safeDraw();
        };
        gBtn.onclick = window.toggleMgrsGrid;
        gBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        nav2.appendChild(gBtn);
        syncGridBtn();
      }

      if (!document.getElementById('audioTog')) {
        const aBtn = document.createElement('button');
        aBtn.id = 'audioTog';
        aBtn.type = 'button';
        try { window.__atakAudioMuted = localStorage.getItem('atak-audio-muted') === '1'; } catch (_) { window.__atakAudioMuted = false; }
        const SVG_SPEAKER_ON = '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
        const SVG_SPEAKER_MUTED = '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>';
        const syncAudioBtn = function () {
          aBtn.classList.toggle('muted', !!window.__atakAudioMuted);
          aBtn.innerHTML = window.__atakAudioMuted ? SVG_SPEAKER_MUTED : SVG_SPEAKER_ON;
          aBtn.title = window.__atakAudioMuted ? 'Tactical Audio: MUTED (Click to unmute)' : 'Tactical Audio: ACTIVE (Click to mute)';
        };
        aBtn.onclick = function () {
          window.__atakAudioMuted = !window.__atakAudioMuted;
          try { localStorage.setItem('atak-audio-muted', window.__atakAudioMuted ? '1' : '0'); } catch (_) {}
          syncAudioBtn();
          safeToast(window.__atakAudioMuted ? 'AUDIO: STEALTH MUTED' : 'AUDIO: ACTIVE');
        };
        aBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        nav2.appendChild(aBtn);
        syncAudioBtn();
      }
    }

    let actx = null;
    function playGShockChime(force) {
      if (!force && window.__atakAudioMuted) return;
      try {
        if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
        if (actx.state === 'suspended') actx.resume();
        const now = actx.currentTime, pipDur = 0.032, delay = 0.22;
        [0, delay].forEach((offset) => {
          const t0 = now + offset, t1 = t0 + pipDur;
          const pipGain = actx.createGain();
          pipGain.gain.setValueAtTime(0.08, t0);
          pipGain.gain.setValueAtTime(0.08, t1 - 0.003);
          pipGain.gain.linearRampToValueAtTime(0, t1);
          pipGain.connect(actx.destination);
          [[2048, 0.7], [4096, 0.35]].forEach(([freq, vol]) => {
            const osc = actx.createOscillator(), g = actx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(vol, t0);
            osc.connect(g); g.connect(pipGain);
            osc.start(t0); osc.stop(t1);
          });
        });
      } catch (_) {}
    }
    window.testGShockChime = function () { playGShockChime(true); safeToast('TEST CHIME TRIGGERED'); };

    function getMilitaryDTG(d) {
      d = d || new Date();
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const hh = String(d.getUTCHours()).padStart(2, '0');
      const mm = String(d.getUTCMinutes()).padStart(2, '0');
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      return dd + hh + mm + 'Z ' + months[d.getUTCMonth()] + ' ' + String(d.getUTCFullYear()).slice(-2);
    }

    const clockEl = document.getElementById('clock');
    let lastChimeHour = -1;
    if (clockEl) {
      clockEl.title = 'Click to copy Military DTG';
      const SVG_COPY = '<svg class="clk-copy-icon" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
      clockEl.onclick = (e) => {
        if (e) e.stopPropagation();
        const dtg = getMilitaryDTG();
        copyStr(dtg, 'COPIED DTG: ' + dtg);
      };
      clockEl.addEventListener('pointerdown', (e) => { if (e) e.stopPropagation(); });

      const updateDualClock = function () {
        const d = new Date();
        const lhh = String(d.getHours()).padStart(2, '0');
        const lmm = String(d.getMinutes()).padStart(2, '0');
        const uhh = String(d.getUTCHours()).padStart(2, '0');
        const umm = String(d.getUTCMinutes()).padStart(2, '0');
        const uss = String(d.getUTCSeconds()).padStart(2, '0');
        clockEl.innerHTML =
          '<div class="clk-top"><span>LOC ' + lhh + ':' + lmm + '</span>' + SVG_COPY + '</div>' +
          '<span class="clk-utc">UTC ' + uhh + ':' + umm + ':' + uss + 'Z</span>';
        if (d.getUTCMinutes() === 0 && lastChimeHour !== d.getUTCHours()) {
          lastChimeHour = d.getUTCHours();
          playGShockChime();
        }
      };
      updateDualClock();
      setInterval(updateDualClock, 1000);
    }

    const opState = { running: false, startedAt: 0, elapsedMs: 0 };
    try {
      const saved = JSON.parse(localStorage.getItem('atak-opclock') || 'null');
      if (saved && typeof saved === 'object') {
        opState.running = !!saved.running;
        opState.startedAt = Number(saved.startedAt) || 0;
        opState.elapsedMs = Number(saved.elapsedMs) || 0;
      }
    } catch (_) {}
    const saveOp = () => { try { localStorage.setItem('atak-opclock', JSON.stringify(opState)); } catch (_) {} };
    const getOpMs = () => opState.running ? opState.elapsedMs + Math.max(0, Date.now() - opState.startedAt) : opState.elapsedMs;
    const fmtHMS = (ms) => {
      const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sc = s % 60;
      return [h, m, sc].map((n) => String(n).padStart(2, '0')).join(':');
    };

    window.__atakBridge.on((d) => {
      if (d.kind === 'opclock' && d.op) {
        opState.running = !!d.op.running;
        opState.startedAt = Number(d.op.startedAt) || 0;
        opState.elapsedMs = Number(d.op.elapsedMs) || 0;
        saveOp();
        renderOpClock();
      }
    });

    function ensureOpClockUI() {
      const tmList = document.getElementById('tmList');
      if (!tmList || document.getElementById('atak-opclock')) return;
      const box = document.createElement('div');
      box.id = 'atak-opclock';
      box.innerHTML =
        '<div><div class="op-lbl">OPERATION CLOCK</div><div class="op-val" id="op-val">00:00:00</div></div>' +
        '<div class="op-btns"><button type="button" class="sb" id="op-tog"></button><button type="button" class="sb alt" id="op-rst">↺</button></div>';
      tmList.prepend(box);
      box.querySelector('#op-tog').onclick = function () {
        if (opState.running) { opState.elapsedMs = getOpMs(); opState.running = false; }
        else { opState.startedAt = Date.now(); opState.running = true; }
        saveOp();
        window.__atakBridge.send({ kind: 'opclock', op: opState });
        renderOpClock();
      };
      box.querySelector('#op-rst').onclick = function () {
        if (typeof room !== 'undefined' && room && typeof hostOnly === 'function' && hostOnly()) {
          safeToast('Only the room host can reset the OP clock');
          return;
        }
        opState.running = false; opState.elapsedMs = 0; opState.startedAt = 0;
        saveOp();
        window.__atakBridge.send({ kind: 'opclock', op: opState });
        renderOpClock();
      };
    }

    function renderOpClock() {
      const valEl = document.getElementById('op-val'), togEl = document.getElementById('op-tog');
      const txt = fmtHMS(getOpMs());
      if (valEl) valEl.textContent = txt;
      if (togEl) togEl.textContent = opState.running ? '❚❚' : '▶';
      const chips = document.getElementById('tchips');
      if (chips) {
        let chip = document.getElementById('atak-op-chip');
        if (opState.running || opState.elapsedMs > 0) {
          if (!chip) {
            chip = document.createElement('div');
            chip.id = 'atak-op-chip'; chip.className = 'tchip';
            chip.style.cssText = 'border:1px solid #00ff41;color:#00ff41;';
            chip.onclick = () => typeof openSide === 'function' && openSide('tm');
            chips.prepend(chip);
          }
          chip.textContent = 'OP ' + txt;
        } else if (chip) chip.remove();
      }
    }

    if (typeof paintSide === 'function' && !paintSide._atakOp) {
      const origPaintSide = paintSide;
      paintSide = function (force) {
        try { origPaintSide.apply(this, arguments); } catch (_) {}
        ensureOpClockUI();
        renderOpClock();
      };
      paintSide._atakOp = true;
    }
    setInterval(renderOpClock, 500);
  })();

  // --- Route Summary, Connector Hover Distance/ETA & 9-Line PING TGT ---
  (function initRoutesAndTargetPing() {
    if (!stage) return;
    let hoverConnInfo = null, reportPulses = [], pulseRaf = 0;

    let rsBox = document.getElementById('atak-route-summary');
    if (!rsBox) {
      rsBox = document.createElement('div');
      rsBox.id = 'atak-route-summary';
      stage.appendChild(rsBox);
      rsBox.addEventListener('pointerdown', (e) => e.stopPropagation());
    }

    function drawHudPill(wx, wy, line1, line2, line3, accent) {
      if (typeof ctx === 'undefined' || typeof v === 'undefined') return;
      const u = 1 / v.s;
      ctx.save(); ctx.translate(wx, wy); ctx.rotate(-v.r);
      ctx.font = '700 ' + (11 * u) + 'px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w1 = ctx.measureText(line1).width;
      const w2 = line2 ? ctx.measureText(line2).width : 0;
      const w3 = line3 ? ctx.measureText(line3).width : 0;
      const lines = 1 + (line2 ? 1 : 0) + (line3 ? 1 : 0);
      const bw = Math.max(w1, w2, w3) + 16 * u, bh = (lines === 3 ? 46 : lines === 2 ? 32 : 18) * u;
      ctx.fillStyle = 'rgba(9,11,9,0.95)'; ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.strokeStyle = accent || '#00ff41'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
      ctx.fillStyle = accent || '#00ff41';
      const y1 = lines === 3 ? -14 * u : lines === 2 ? -7 * u : 0;
      ctx.fillText(line1, 0, y1);
      if (line2) { ctx.fillStyle = '#e2e8f0'; ctx.fillText(line2, 0, lines === 3 ? 0 : 8 * u); }
      if (line3) { ctx.fillStyle = '#94a3b8'; ctx.fillText(line3, 0, 14 * u); }
      ctx.restore();
    }

    function connLengthPx(it) {
      if (typeof connPts !== 'function') return 0;
      const pts = connPts(it);
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      return len;
    }

    function chainRoutePx(startConn) {
      if (typeof items === 'undefined') return { totalPx: 0, legs: 1 };
      const visited = new Set([startConn.id]), queue = [startConn];
      let totalPx = connLengthPx(startConn);
      while (queue.length) {
        const cItem = queue.shift();
        [cItem.ca, cItem.cb].forEach((nodeId) => {
          if (!nodeId) return;
          const node = items.find((i) => i.id === nodeId);
          if (!node || node.type !== 'wp') return;
          items.forEach((other) => {
            if (other.type === 'conn' && !visited.has(other.id) && (other.ca === nodeId || other.cb === nodeId)) {
              visited.add(other.id); totalPx += connLengthPx(other); queue.push(other);
            }
          });
        });
      }
      return { totalPx, legs: visited.size };
    }

    const getMpp = () => { try { return parseFloat(localStorage.getItem('atak-mpp') || '0') || 0; } catch (_) { return 0; } };
    function fmtDist(px) {
      const mpp = getMpp();
      if (!(mpp > 0)) return Math.round(px) + ' px';
      const m = Math.round(px * mpp);
      return m >= 1000 ? (m / 1000).toFixed(2) + ' km' : m + ' m';
    }
    function fmtDur(sec) {
      if (sec < 60) return Math.max(1, Math.round(sec)) + 's';
      const m = Math.round(sec / 60);
      if (m < 60) return m + 'm';
      const h = Math.floor(m / 60), rm = m % 60;
      return h + 'h' + (rm ? rm + 'm' : '');
    }
    function fmtEta(px) {
      const mpp = getMpp();
      if (!(mpp > 0)) return '';
      const m = px * mpp;
      return 'FOOT ' + fmtDur(m / 1.4) + ' · VEH ' + fmtDur(m / 14) + ' · HELO ' + fmtDur(m / 60);
    }

    function updateRouteSummary() {
      if (!rsBox || typeof items === 'undefined' || typeof connPts !== 'function') return;
      const nlEl = document.getElementById('nl');
      if (nlEl && nlEl.classList.contains('open')) { rsBox.style.display = 'none'; return; }
      const conns = items.filter((i) => i.type === 'conn');
      if (!conns.length) { rsBox.style.display = 'none'; return; }
      rsBox.textContent = '';
      const hdr = document.createElement('div');
      hdr.className = 'rs-hdr';
      hdr.textContent = 'ROUTE SUMMARY (' + conns.length + ')';
      rsBox.appendChild(hdr);
      conns.forEach((it) => {
        const pts = connPts(it), a = pts[0], b = pts[pts.length - 1];
        const px = connLengthPx(it);
        const hdg = String((((Math.round(Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI) % 360) + 360) % 360)).padStart(3, '0');
        const hasG = typeof grid !== 'undefined' && grid && typeof toGrid === 'function' && typeof fmt8 === 'function';
        const gA = hasG ? fmt8(toGrid(a)) : '---- ----';
        const gB = hasG ? fmt8(toGrid(b)) : '---- ----';
        const ta = it.ca && items.find((i) => i.id === it.ca), tb = it.cb && items.find((i) => i.id === it.cb);
        const lbl = [ta && ta.label, tb && tb.label].filter(Boolean).join(' -> ');
        const eta = fmtEta(px);
        const row = document.createElement('div');
        row.className = 'rs-row';
        const d1 = document.createElement('div'); d1.className = 'rs-mgrs'; d1.textContent = gA + ' -> ' + gB;
        const d2 = document.createElement('div'); d2.className = 'rs-meta'; d2.textContent = fmtDist(px) + ' (' + hdg + '°T)' + (eta ? ' · ' + eta : '');
        row.append(d1, d2);
        if (lbl) { const d3 = document.createElement('div'); d3.className = 'rs-name'; d3.textContent = lbl; row.appendChild(d3); }
        rsBox.appendChild(row);
      });
      rsBox.style.display = 'flex';
    }

    stage.addEventListener('pointermove', function (e) {
      if (typeof world !== 'function' || typeof hit !== 'function' || typeof items === 'undefined' || typeof v === 'undefined' || typeof connPts !== 'function') return;
      const p = world(e), tol = 10 / v.s;
      let found = null;
      for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].type === 'conn' && hit(items[i], p, tol)) { found = items[i]; break; }
      }
      if (found) {
        if (hoverConnInfo && hoverConnInfo.id === found.id && Math.hypot(p[0] - hoverConnInfo.x, p[1] - hoverConnInfo.y) * v.s < 4) return;
        const pts = connPts(found), a = pts[0], b = pts[pts.length - 1];
        const hdg = (((Math.round(Math.atan2(b[0] - a[0], -(b[1] - a[1])) * 180 / Math.PI) % 360) + 360) % 360);
        const segPx = connLengthPx(found), route = chainRoutePx(found);
        const ta = found.ca && items.find((i) => i.id === found.ca), tb = found.cb && items.find((i) => i.id === found.cb);
        const wpOnly = (ta && ta.type === 'wp') || (tb && tb.type === 'wp');
        const totalPx = (route.legs > 1 && wpOnly) ? route.totalPx : segPx;
        hoverConnInfo = {
          id: found.id, x: p[0], y: p[1],
          legTxt: fmtDist(segPx) + '  (' + String(hdg).padStart(3, '0') + '°T)',
          routeTxt: (route.legs > 1 && wpOnly) ? ('ROUTE (' + route.legs + '): ' + fmtDist(route.totalPx)) : '',
          etaTxt: fmtEta(totalPx)
        };
        safeDraw();
      } else if (hoverConnInfo) {
        hoverConnInfo = null;
        safeDraw();
      }
    });

    function addReportPulse(x, y, tag, gridStr, by) {
      if (reportPulses.length >= 8) reportPulses.shift();
      reportPulses.push({ x, y, tag: tag || 'TARGET', grid: gridStr || '', by: by || '', t0: performance.now() });
      if (!pulseRaf) pulseRaf = requestAnimationFrame(function tickPulse() {
        const now = performance.now();
        reportPulses = reportPulses.filter((rp) => now - rp.t0 < 15000);
        safeDraw();
        pulseRaf = reportPulses.length ? requestAnimationFrame(tickPulse) : 0;
      });
    }

    window.__atakBridge.on((d) => {
      if (d.kind === 'nlping') addReportPulse(d.x, d.y, d.tag, d.grid, d.by);
    });

    window.__atakBridge.addLayer(function () {
      if (typeof v === 'undefined' || typeof ctx === 'undefined' || typeof c === 'undefined') return;
      const u = 1 / v.s, now = performance.now(), d = typeof dpr !== 'undefined' ? dpr : 1;
      updateRouteSummary();
      if (typeof cur !== 'undefined' && cur && cur.type === 'conn' && typeof connPts === 'function') {
        const px = connLengthPx(cur);
        if (px * v.s > 12) {
          const pts = connPts(cur), mid = [(pts[0][0] + pts[pts.length - 1][0]) / 2, (pts[0][1] + pts[pts.length - 1][1]) / 2];
          drawHudPill(mid[0], mid[1] - 18 * u, fmtDist(px), '', '', '#00ff41');
        }
      }
      if (hoverConnInfo) {
        drawHudPill(hoverConnInfo.x, hoverConnInfo.y - 28 * u, hoverConnInfo.legTxt, hoverConnInfo.routeTxt, hoverConnInfo.etaTxt, '#00ff41');
      }
      const cw = c.width / d, ch = c.height / d, co = Math.cos(v.r), si = Math.sin(v.r);
      reportPulses.forEach((rp) => {
        const a = now - rp.t0, ph = (a % 1100) / 1100, fade = Math.max(0, 1 - a / 15000);
        ctx.save();
        ctx.strokeStyle = '#ff9900'; ctx.globalAlpha = (1 - ph) * fade; ctx.lineWidth = 3 * u;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, (14 + 62 * ph) * u, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = Math.min(1, fade * 1.5);
        const r = 14 * u;
        ctx.strokeStyle = '#ff3b3b'; ctx.lineWidth = 2.5 * u;
        ctx.beginPath();
        ctx.moveTo(rp.x, rp.y - r); ctx.lineTo(rp.x + r, rp.y);
        ctx.lineTo(rp.x, rp.y + r); ctx.lineTo(rp.x - r, rp.y); ctx.closePath(); ctx.stroke();
        drawHudPill(rp.x, rp.y - 28 * u, rp.tag + (rp.grid ? ' [' + rp.grid + ']' : ''), rp.by ? 'BY: ' + rp.by : '', '', '#ff9900');
        ctx.restore();

        const sx = v.x + v.s * (co * rp.x - si * rp.y);
        const sy = v.y + v.s * (si * rp.x + co * rp.y);
        const pad = 26;
        if (sx < pad || sx > cw - pad || sy < pad || sy > ch - pad) {
          const cx = cw / 2, cy = ch / 2, ang = Math.atan2(sy - cy, sx - cx);
          const ix = Math.max(pad, Math.min(cw - pad, cx + Math.cos(ang) * (cw / 2 - pad)));
          const iy = Math.max(pad, Math.min(ch - pad, cy + Math.sin(ang) * (ch / 2 - pad)));
          ctx.save();
          ctx.setTransform(d, 0, 0, d, 0, 0);
          ctx.translate(ix, iy); ctx.rotate(ang);
          ctx.globalAlpha = Math.min(1, fade * 1.4);
          ctx.fillStyle = '#ff9900';
          ctx.beginPath();
          ctx.moveTo(10, 0); ctx.lineTo(-7, -6); ctx.lineTo(-4, 0); ctx.lineTo(-7, 6);
          ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      });
    });

    const nlFoot = document.getElementById('nlFoot');
    if (nlFoot && !document.getElementById('nl-ping-tgt')) {
      const pingBtn = document.createElement('button');
      pingBtn.id = 'nl-ping-tgt'; pingBtn.type = 'button'; pingBtn.textContent = 'PING TGT';
      pingBtn.title = 'Drop a temporary high-visibility target marker using the report MGRS';
      pingBtn.onclick = function () {
        if (typeof grid === 'undefined' || !grid || typeof img === 'undefined' || !img) return safeToast('Calibrate grid first');
        if (typeof parseGrid !== 'function' || typeof fromGrid !== 'function' || typeof fmt8 !== 'function' || typeof nlTab === 'undefined' || typeof nlD === 'undefined') return;
        const fieldIdx = { m: 'l0', c: 'l6', s: 'l2', f: 'l2', r: 'l2' }[nlTab];
        const tagMap = { m: 'MEDEVAC LZ', c: 'CAS TARGET', s: 'SALUTE', f: 'CFF TARGET', r: 'SITREP' };
        const parsed = fieldIdx && nlD[nlTab] ? parseGrid(nlD[nlTab][fieldIdx]) : null;
        if (!parsed) return safeToast('Enter or pick a valid MGRS in the report');
        const wp = fromGrid(parsed), g8 = fmt8(parsed), by = (typeof myNick !== 'undefined' && myNick) ? myNick : 'OP';
        addReportPulse(wp[0], wp[1], tagMap[nlTab], g8, by);
        window.__atakBridge.send({ kind: 'nlping', x: wp[0], y: wp[1], tag: tagMap[nlTab], grid: g8, by });
        if (typeof centerOn === 'function') centerOn(wp, false);
        safeToast(tagMap[nlTab] + ' marked at ' + g8);
      };
      nlFoot.insertBefore(pingBtn, document.getElementById('nlClear'));
    }
  })();

  // --- Contextual Radial Menu + 4 Tactical Sub-Pings + TIC ---
  (function initRadialAndSubPings() {
    const radial = document.getElementById('atak-radial');
    if (!stage || !radial) return;

    let activeSubPing = 'std', subPings = [], subRaf = 0;
    let rDownPt = null, hoverTimer = null, activeSubHost = null;
    let lastWorldRC = null, hitItemRC = null, pActx = null;

    function playPingSound(kind) {
      if (window.__atakAudioMuted) return;
      try {
        if (!pActx) pActx = new (window.AudioContext || window.webkitAudioContext)();
        if (pActx.state === 'suspended') pActx.resume();
        const now = pActx.currentTime;
        const playTone = (startOff, freq, dur, wave, vol) => {
          const osc = pActx.createOscillator(), g = pActx.createGain();
          osc.type = wave; osc.frequency.setValueAtTime(freq, now + startOff);
          g.gain.setValueAtTime(vol, now + startOff);
          g.gain.setValueAtTime(vol, now + startOff + dur - 0.004);
          g.gain.linearRampToValueAtTime(0, now + startOff + dur);
          osc.connect(g); g.connect(pActx.destination);
          osc.start(now + startOff); osc.stop(now + startOff + dur + 0.005);
        };
        if (kind === 'tic') {
          playTone(0, 1320, 0.055, 'sawtooth', 0.075);
          playTone(0.07, 990, 0.070, 'sawtooth', 0.075);
          playTone(0.18, 1320, 0.055, 'sawtooth', 0.075);
          playTone(0.25, 990, 0.075, 'sawtooth', 0.075);
        } else {
          playTone(0, 660, 0.030, 'square', 0.03);
        }
      } catch (_) {}
    }

    const SUBPING_META = {
      obs: { label: 'OBSERVE', color: '#38bdf8' },
      atk: { label: 'ATTACK', color: '#ef4444' },
      def: { label: 'DEFEND', color: '#3b82f6' },
      mov: { label: 'MOVE', color: '#00ff41' },
      tic: { label: 'TIC', color: '#ff3b3b' }
    };

    function addSubPing(x, y, t, col, nm) {
      if (!SUBPING_META[t]) return;
      if (subPings.length >= 16) subPings.shift();
      subPings.push({ x, y, t, col: col || SUBPING_META[t].color, nm: nm || '', t0: performance.now() });
      playPingSound(t);
      if (!subRaf) subRaf = requestAnimationFrame(function tickSub() {
        const now = performance.now();
        subPings = subPings.filter((p) => now - p.t0 < (p.t === 'tic' ? 18000 : 10000));
        safeDraw();
        subRaf = subPings.length ? requestAnimationFrame(tickSub) : 0;
      });
    }

    window.__atakBridge.on((d) => {
      if (d.kind === 'subping') addSubPing(d.x, d.y, d.t, d.c, d.n);
    });

    if (typeof sendPing === 'function' && !sendPing._atakSub) {
      const origSendPing = sendPing;
      sendPing = function (p) {
        if (activeSubPing === 'std') return origSendPing(p);
        const meta = SUBPING_META[activeSubPing];
        const nick = typeof myNick !== 'undefined' ? myNick : '';
        addSubPing(p[0], p[1], activeSubPing, meta.color, '');
        window.__atakBridge.send({ kind: 'subping', x: p[0], y: p[1], t: activeSubPing, c: meta.color, n: nick });
        if (typeof room !== 'undefined' && room && typeof channel !== 'undefined' && channel) {
          try {
            const cid = typeof clientId !== 'undefined' ? clientId : '';
            channel.send({ type: 'broadcast', event: 'ping', payload: { id: cid, x: p[0], y: p[1], c: meta.color, n: '[' + meta.label + '] ' + nick } });
          } catch (_) {}
        }
      };
      sendPing._atakSub = true;
    }

    window.__atakBridge.addLayer(function () {
      if (typeof v === 'undefined' || typeof ctx === 'undefined') return;
      const u = 1 / v.s, now = performance.now();
      subPings.forEach((p) => {
        const maxT = p.t === 'tic' ? 18000 : 10000;
        const a = now - p.t0, period = p.t === 'tic' ? 900 : 1500;
        const ph = (a % period) / period, fade = Math.max(0, 1 - a / maxT);
        ctx.save();
        ctx.strokeStyle = p.col; ctx.globalAlpha = (1 - ph) * fade * 0.85; ctx.lineWidth = (p.t === 'tic' ? 3 : 2.5) * u;
        ctx.beginPath(); ctx.arc(p.x, p.y, (10 + 42 * ph) * u, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = Math.min(1, fade * 1.4);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-v.r);
        ctx.strokeStyle = p.col; ctx.fillStyle = p.col; ctx.lineWidth = 2.2 * u; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        if (p.t === 'obs') {
          ctx.beginPath(); ctx.moveTo(-11 * u, 0); ctx.quadraticCurveTo(0, -10 * u, 11 * u, 0); ctx.quadraticCurveTo(0, 10 * u, -11 * u, 0); ctx.closePath();
          ctx.fillStyle = 'rgba(8,12,16,0.85)'; ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, 3.2 * u, 0, Math.PI * 2); ctx.fillStyle = p.col; ctx.fill();
        } else if (p.t === 'atk') {
          ctx.beginPath(); ctx.moveTo(-8 * u, 8 * u); ctx.lineTo(8 * u, -8 * u);
          ctx.moveTo(-6 * u, 1 * u); ctx.lineTo(-1 * u, 6 * u);
          ctx.moveTo(4 * u, -8 * u); ctx.lineTo(8 * u, -8 * u); ctx.lineTo(8 * u, -4 * u); ctx.stroke();
        } else if (p.t === 'def') {
          ctx.beginPath(); ctx.moveTo(0, -10 * u); ctx.lineTo(9 * u, -6 * u); ctx.lineTo(8 * u, 3 * u);
          ctx.quadraticCurveTo(0, 11 * u, 0, 11 * u); ctx.quadraticCurveTo(0, 11 * u, -8 * u, 3 * u); ctx.lineTo(-9 * u, -6 * u); ctx.closePath();
          ctx.fillStyle = 'rgba(8,12,16,0.85)'; ctx.fill(); ctx.stroke();
        } else if (p.t === 'mov') {
          ctx.beginPath(); ctx.moveTo(-8 * u, 8 * u); ctx.lineTo(8 * u, -8 * u);
          ctx.moveTo(0, -8 * u); ctx.lineTo(8 * u, -8 * u); ctx.lineTo(8 * u, 0); ctx.stroke();
        } else if (p.t === 'tic') {
          ctx.beginPath(); ctx.moveTo(0, -11 * u); ctx.lineTo(10 * u, 8 * u); ctx.lineTo(-10 * u, 8 * u); ctx.closePath();
          ctx.fillStyle = 'rgba(20,4,4,0.9)'; ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, -4 * u); ctx.lineTo(0, 2 * u); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 5 * u, 1 * u, 0, Math.PI * 2); ctx.fillStyle = p.col; ctx.fill();
        }
        const lbl = p.t === 'tic' ? 'TIC' : (SUBPING_META[p.t].label + (p.nm ? ' · ' + p.nm : ''));
        ctx.font = '700 ' + (10.5 * u) + 'px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const tw = ctx.measureText(lbl).width + 14 * u;
        ctx.fillStyle = 'rgba(9,11,9,0.95)'; ctx.fillRect(-tw / 2, -32 * u, tw, 16 * u);
        ctx.strokeStyle = p.col; ctx.lineWidth = 1.1 * u; ctx.strokeRect(-tw / 2, -32 * u, tw, 16 * u);
        ctx.fillStyle = p.col; ctx.fillText(lbl, 0, -24 * u);
        ctx.restore();
        ctx.restore();
      });
    });

    const SVG_MAP = {
      std: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
      eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
      sword: '<svg viewBox="0 0 24 24"><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/></svg>',
      shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
      move: '<svg viewBox="0 0 24 24"><path d="M5 19L19 5M10 5h9v9"/></svg>',
      tic: '<svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
      grid: '<svg viewBox="0 0 24 24"><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>',
      mgrs: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
      ctr: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>',
      north: '<svg viewBox="0 0 24 24"><path d="M12 2l4 10-4-2-4 2z"/><path d="M12 12v10"/></svg>',
      del: '<svg viewBox="0 0 24 24"><path d="M3 6h18M19 6v14H5V6M9 6V4h6v2"/></svg>',
      list: '<svg viewBox="0 0 24 24"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>'
    };

    const pingBar = document.createElement('div');
    pingBar.id = 'atak-pingbar';
    const PING_MODES = [
      { id: 'std', title: 'Standard Ping', html: SVG_MAP.std },
      { id: 'obs', title: 'Observe', html: SVG_MAP.eye },
      { id: 'atk', title: 'Attack', html: SVG_MAP.sword },
      { id: 'def', title: 'Defend', html: SVG_MAP.shield },
      { id: 'mov', title: 'Move', html: SVG_MAP.move },
      { id: 'tic', title: 'TIC', html: SVG_MAP.tic }
    ];
    function syncPingBar() {
      pingBar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.p === activeSubPing));
      pingBar.classList.toggle('open', typeof tool !== 'undefined' && tool === 'ping');
    }
    PING_MODES.forEach((pm) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.p = pm.id; b.title = pm.title; b.innerHTML = pm.html;
      if (pm.id === 'tic') b.className = 'tic';
      b.onclick = () => { activeSubPing = pm.id; syncPingBar(); };
      pingBar.appendChild(b);
    });
    stage.appendChild(pingBar);
    pingBar.addEventListener('pointerdown', (e) => e.stopPropagation());

    if (typeof setTool === 'function' && !setTool._atakPingBar) {
      const origSetTool = setTool;
      setTool = function (t) {
        try { origSetTool.apply(this, arguments); } catch (_) {}
        syncPingBar();
      };
      setTool._atakPingBar = true;
    }

    const useTool = (t) => { if (typeof setTool === 'function') setTool(t); };

    function getRadialSpec() {
      const it = hitItemRC, w = lastWorldRC;
      const panChildren = it ? [
        { title: 'MGRS', html: SVG_MAP.mgrs, fn: () => {
          if (typeof grid !== 'undefined' && grid && w && typeof toGrid === 'function' && typeof fmt8 === 'function') {
            const c8 = fmt8(toGrid(w));
            copyStr(c8, 'MGRS COPIED: ' + c8);
          } else safeToast('Calibrate grid first');
        }},
        { title: 'SELECT', html: document.getElementById('b-pan')?.innerHTML || 'SEL', fn: () => { useTool('pan'); if (typeof sel !== 'undefined') sel = it; if (typeof multi !== 'undefined') multi = []; safeDraw(); } },
        { title: 'DEL', html: SVG_MAP.del, fn: () => {
          if ((typeof lockedOut === 'function' && lockedOut()) || it.k === 'map' || typeof items === 'undefined') return;
          const idx = items.indexOf(it);
          if (idx > -1) {
            if (typeof hist !== 'undefined') hist.push({ t: 'del', it, i: idx });
            items.splice(idx, 1);
            if (typeof pushDel === 'function') pushDel([it.id]);
            if (typeof save === 'function') save();
            safeDraw();
          }
        }}
      ] : [
        { title: 'CENTER', html: SVG_MAP.ctr, fn: () => { if (typeof recenter === 'function') recenter(); } },
        { title: 'NORTH', html: SVG_MAP.north, fn: () => { if (typeof setRot === 'function') setRot(0); } },
        { title: 'GRID', html: SVG_MAP.grid, fn: () => { if (typeof window.toggleMgrsGrid === 'function') window.toggleMgrsGrid(); } },
        { title: 'TAGS', html: '<b>#</b>', fn: () => { if (typeof toggleNums === 'function') toggleNums(); } }
      ];

      return [
        { id: 'b-sym', short: 'SYM', title: 'MILSPEC Symbols' },
        { id: 'b-wp', short: 'WP', title: 'Waypoints & Tags', children: [
          { title: 'WP', html: document.getElementById('b-wp')?.innerHTML || 'WP', fn: () => useTool('wp') },
          { title: 'NUM', html: document.getElementById('b-num')?.innerHTML || '#', fn: () => useTool('num') },
          { title: 'LIST', html: SVG_MAP.list, fn: () => { if (typeof openSide === 'function') openSide('wp'); } }
        ]},
        { id: 'b-meas', short: 'MEAS', title: 'Compass / Measure' },
        { id: 'b-ping', short: 'PING', title: 'Ping / Sub-Pings', children: [
          { title: 'OBS', html: SVG_MAP.eye, fn: () => { activeSubPing = 'obs'; useTool('ping'); safeToast('PING: OBSERVE'); } },
          { title: 'ATK', html: SVG_MAP.sword, fn: () => { activeSubPing = 'atk'; useTool('ping'); safeToast('PING: ATTACK'); } },
          { title: 'DEF', html: SVG_MAP.shield, fn: () => { activeSubPing = 'def'; useTool('ping'); safeToast('PING: DEFEND'); } },
          { title: 'MOV', html: SVG_MAP.move, fn: () => { activeSubPing = 'mov'; useTool('ping'); safeToast('PING: MOVE'); } },
          { title: 'TIC', html: SVG_MAP.tic, cls: 'tic', fn: () => { activeSubPing = 'tic'; useTool('ping'); safeToast('PING: TIC'); } }
        ]},
        { id: 'b-draw', short: 'DRAW', title: 'Draw & Text', children: [
          { title: 'PEN', html: document.getElementById('b-pen')?.innerHTML || 'PEN', fn: () => useTool('pen') },
          { title: 'TEXT', html: document.getElementById('b-text')?.innerHTML || 'T', fn: () => useTool('text') },
          { title: 'HL', html: document.getElementById('b-hl')?.innerHTML || 'HL', fn: () => useTool('hl') },
          { title: 'CONN', html: document.getElementById('b-conn')?.innerHTML || 'CONN', fn: () => useTool('conn') },
          { title: 'SHAPE', html: document.getElementById('b-shape')?.innerHTML || 'SHP', fn: () => useTool('shape') },
          { title: 'NOTE', html: document.getElementById('b-note')?.innerHTML || 'NOTE', fn: () => useTool('note') },
          { title: 'FIRE', html: document.getElementById('b-fire')?.innerHTML || 'FIRE', fn: () => useTool('fire') }
        ]},
        { id: 'b-eraser', short: 'ERASE', title: 'Eraser' },
        { id: 'b-pan', short: it ? 'OBJ' : 'VIEW', title: it ? 'Item Actions' : 'Move / View', children: panChildren }
      ];
    }

    function arcPath(rIn, rOut, a0, a1) {
      const x0 = rOut * Math.cos(a0), y0 = rOut * Math.sin(a0);
      const x1 = rOut * Math.cos(a1), y1 = rOut * Math.sin(a1);
      const x2 = rIn * Math.cos(a1), y2 = rIn * Math.sin(a1);
      const x3 = rIn * Math.cos(a0), y3 = rIn * Math.sin(a0);
      const large = (a1 - a0) > Math.PI ? 1 : 0;
      return 'M' + x0.toFixed(1) + ',' + y0.toFixed(1) +
        ' A' + rOut + ',' + rOut + ' 0 ' + large + ' 1 ' + x1.toFixed(1) + ',' + y1.toFixed(1) +
        ' L' + x2.toFixed(1) + ',' + y2.toFixed(1) +
        ' A' + rIn + ',' + rIn + ' 0 ' + large + ' 0 ' + x3.toFixed(1) + ',' + y3.toFixed(1) + ' Z';
    }

    const NS = 'http://www.w3.org/2000/svg';
    function makeWedge(rIn, rOut, a0, a1, iconHtml, labelTxt, cls, hasArr) {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'atak-wedge' + (cls ? ' ' + cls : ''));
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('class', 'w-bg');
      p.setAttribute('d', arcPath(rIn, rOut, a0, a1));
      g.appendChild(p);
      const aMid = (a0 + a1) / 2, rMid = (rIn + rOut) / 2;
      const cx = rMid * Math.cos(aMid), cy = rMid * Math.sin(aMid);
      const fo = document.createElementNS(NS, 'foreignObject');
      fo.setAttribute('class', 'w-fo');
      fo.setAttribute('x', (cx - 24).toFixed(1));
      fo.setAttribute('y', (cy - 18).toFixed(1));
      fo.setAttribute('width', '48');
      fo.setAttribute('height', '36');
      fo.innerHTML = '<div xmlns="http://www.w3.org/1999/xhtml" class="w-cell">' + iconHtml + (labelTxt ? '<span>' + labelTxt + '</span>' : '') + '</div>';
      g.appendChild(fo);
      if (hasArr) {
        const rArr = rOut - 7, ax = rArr * Math.cos(aMid), ay = rArr * Math.sin(aMid), deg = (aMid * 180 / Math.PI).toFixed(1);
        const tri = document.createElementNS(NS, 'polygon');
        tri.setAttribute('class', 'w-arr');
        tri.setAttribute('points', '4,0 -3,-3.5 -3,3.5');
        tri.setAttribute('transform', 'translate(' + ax.toFixed(1) + ',' + ay.toFixed(1) + ') rotate(' + deg + ')');
        g.appendChild(tri);
      }
      return g;
    }

    function renderSubRing(subLayer, children, parentAngle) {
      subLayer.innerHTML = '';
      if (!children || !children.length) return;
      const step = Math.min(0.46, (Math.PI * 1.15) / children.length), gap = 0.025;
      const startA = parentAngle - (children.length * step) / 2;
      children.forEach((ch, idx) => {
        const a0 = startA + idx * step + gap / 2, a1 = startA + (idx + 1) * step - gap / 2;
        const w = makeWedge(110, 178, a0, a1, ch.html || '', ch.title || '', 'outer' + (ch.cls ? ' ' + ch.cls : ''), false);
        w.onclick = function (ev) {
          ev.stopPropagation();
          radial.classList.remove('open');
          subLayer.innerHTML = '';
          ch.fn();
        };
        subLayer.appendChild(w);
      });
    }

    stage.addEventListener('pointerdown', (e) => { if (e.button === 2) rDownPt = { x: e.clientX, y: e.clientY }; });
    stage.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (!rDownPt) return;
      const moved = Math.hypot(e.clientX - rDownPt.x, e.clientY - rDownPt.y); rDownPt = null;
      if (moved > 6) return;
      clearTimeout(hoverTimer); activeSubHost = null;
      lastWorldRC = typeof world === 'function' ? world(e) : null;
      const idx = (typeof topHit === 'function' && lastWorldRC && typeof v !== 'undefined') ? topHit(lastWorldRC, 14 / v.s) : -1;
      hitItemRC = (idx >= 0 && typeof items !== 'undefined') ? items[idx] : null;

      radial.innerHTML = '';
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'atak-wheel');
      svg.setAttribute('viewBox', '-190 -190 380 380');
      const subLayer = document.createElementNS(NS, 'g');
      const mainLayer = document.createElementNS(NS, 'g');
      const specs = getRadialSpec(), step = (Math.PI * 2) / specs.length, gap = 0.035;

      specs.forEach((sp, i) => {
        const origBtn = document.getElementById(sp.id); if (!origBtn) return;
        const aMid = i * step - Math.PI / 2, a0 = aMid - step / 2 + gap / 2, a1 = aMid + step / 2 - gap / 2;
        const wedge = makeWedge(38, 104, a0, a1, origBtn.innerHTML, sp.short || '', '', !!sp.children);
        wedge.onclick = (ev) => {
          ev.stopPropagation();
          if (sp.id === 'b-ping') { activeSubPing = 'std'; syncPingBar(); }
          origBtn.click();
          radial.classList.remove('open');
        };
        wedge.addEventListener('mouseenter', () => {
          clearTimeout(hoverTimer);
          if (!sp.children) {
            if (activeSubHost) { activeSubHost.classList.remove('sub-open'); activeSubHost = null; }
            renderSubRing(subLayer, [], 0);
            return;
          }
          hoverTimer = setTimeout(() => {
            if (activeSubHost) activeSubHost.classList.remove('sub-open');
            activeSubHost = wedge;
            wedge.classList.add('sub-open');
            renderSubRing(subLayer, sp.children, aMid);
          }, 200);
        });
        mainLayer.appendChild(wedge);
      });

      const hub = document.createElementNS(NS, 'circle');
      hub.setAttribute('class', 'atak-hub-bg'); hub.setAttribute('r', '32');
      const hubTxt = document.createElementNS(NS, 'text');
      hubTxt.setAttribute('class', 'atak-hub-txt'); hubTxt.textContent = 'ATAK';
      svg.append(subLayer, mainLayer, hub, hubTxt);
      radial.appendChild(svg);
      const rect = (stage || document.body).getBoundingClientRect();
      const padX = isElectron() ? 115 : 115;
      const padY = isElectron() ? 105 : 115;
      const rx = Math.max(padX, Math.min(rect.width - padX, e.clientX - rect.left));
      const ry = Math.max(padY, Math.min(rect.height - padY, e.clientY - rect.top));
      radial.style.left = rx + 'px';
      radial.style.top = ry + 'px';
      radial.classList.add('open');
    });

    document.addEventListener('pointerdown', (e) => {
      if (e.button === 0 && !radial.contains(e.target)) { clearTimeout(hoverTimer); radial.classList.remove('open'); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { clearTimeout(hoverTimer); radial.classList.remove('open'); }
    });
  })();

  // --- Patch 4: Squad ORBAT & Host Override ---
  (function initSquadOrbat() {
    if (!stage) return;
    const SQUAD_OPTS = ['ALPHA', 'BRAVO', 'CHARLIE', 'DELTA', 'AIR', 'CMD'];
    const ROLE_OPTS = ['OP', 'SL', 'TL', 'MEDIC', 'JTAC', 'PILOT', 'MG', 'SNIPER', 'ENG'];
    const rosterData = {};
    try {
      const s = JSON.parse(localStorage.getItem('atak-roster') || 'null');
      if (s && typeof s === 'object') Object.assign(rosterData, s);
    } catch (_) {}
    const saveRoster = () => { try { localStorage.setItem('atak-roster', JSON.stringify(rosterData)); } catch (_) {} };
    const myKey = () => (typeof myMid !== 'undefined' && myMid)
      ? myMid
      : 'local:' + (document.getElementById('nameIn')?.value || 'OPERATOR').trim();

    function updateCallHUD() {
      const tkCall = document.getElementById('tk-call');
      if (!tkCall) return;
      const me = rosterData[myKey()];
      const rm = (typeof room !== 'undefined' && room) ? room.toUpperCase() : 'LOCAL';
      const nick = (document.getElementById('nameIn')?.value || 'OPERATOR').toUpperCase();
      tkCall.textContent = (me && me.callsign)
        ? (me.callsign + ' [' + me.squad + '/' + me.role + '] · ' + rm)
        : ('ID: ' + nick + '  [' + rm + ']');
    }
    window.__atakUpdateCallHUD = updateCallHUD;

    if (!document.getElementById('atak-orbat')) {
      const orb = document.createElement('aside');
      orb.id = 'atak-orbat';
      orb.innerHTML =
        '<button id="atak-orbat-grip" type="button" title="Squad & Callsigns (O)">SQUAD</button>' +
        '<div id="atak-orbat-head"><span>SQUAD ORBAT // CALLSIGNS</span><button id="atak-orbat-x" type="button">✕</button></div>' +
        '<div id="atak-orbat-body"></div>';
      stage.appendChild(orb);
      window.orbatOpen = function (on) {
        const nlEl = document.getElementById('nl');
        if (on && nlEl && nlEl.classList.contains('open') && typeof nlOpen === 'function') nlOpen(false);
        orb.classList.toggle('open', !!on);
        if (on) paintOrbat();
      };
      const grip = orb.querySelector('#atak-orbat-grip');
      const closeBtn = orb.querySelector('#atak-orbat-x');
      if (grip) grip.onclick = () => window.orbatOpen(!orb.classList.contains('open'));
      if (closeBtn) closeBtn.onclick = () => window.orbatOpen(false);
      orb.addEventListener('pointerdown', (e) => e.stopPropagation());
      orb.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') window.orbatOpen(false); });
    }

    function paintOrbat() {
      const body = document.getElementById('atak-orbat-body');
      if (!body) return;
      body.textContent = '';
      const list = (typeof peers !== 'undefined' && Array.isArray(peers) && peers.length)
        ? peers.slice().sort((a, b) => (b.me - a.me) || a.name.localeCompare(b.name))
        : [{ id: 'local', mid: myKey(), name: document.getElementById('nameIn')?.value || 'OPERATOR', me: true, role: 'host' }];

      list.forEach((pp) => {
        const key = pp.mid || ('nick:' + pp.name);
        const entry = rosterData[key] || { callsign: '', squad: 'ALPHA', role: 'OP' };
        const editable = pp.me || (typeof isHost !== 'undefined' && isHost);
        const card = document.createElement('div');
        card.className = 'orb-card' + (!pp.me && editable ? ' host-edit' : '');

        const top = document.createElement('div'); top.className = 'orb-top';
        const nm = document.createElement('span'); nm.className = 'orb-name'; nm.textContent = pp.name + (pp.me ? ' (YOU)' : '');
        const bd = document.createElement('span'); bd.className = 'orb-badge' + (pp.role === 'host' ? ' host' : '');
        bd.textContent = pp.role === 'host' ? 'HOST' : pp.role === 'editor' ? 'EDITOR' : (pp.mid ? 'SQUAD' : 'VANILLA');
        top.append(nm, bd);

        const gridEl = document.createElement('div'); gridEl.className = 'orb-grid';
        const csIn = document.createElement('input');
        csIn.type = 'text'; csIn.maxLength = 14; csIn.placeholder = 'CALLSIGN';
        csIn.value = entry.callsign || ''; csIn.disabled = !editable;
        const sqSel = document.createElement('select');
        SQUAD_OPTS.forEach((s) => { const o = document.createElement('option'); o.value = s; o.textContent = s; sqSel.appendChild(o); });
        sqSel.value = SQUAD_OPTS.includes(entry.squad) ? entry.squad : 'ALPHA'; sqSel.disabled = !editable;
        const rlSel = document.createElement('select');
        ROLE_OPTS.forEach((r) => { const o = document.createElement('option'); o.value = r; o.textContent = r; rlSel.appendChild(o); });
        rlSel.value = ROLE_OPTS.includes(entry.role) ? entry.role : 'OP'; rlSel.disabled = !editable;

        const commit = () => {
          rosterData[key] = { callsign: csIn.value.trim().toUpperCase(), squad: sqSel.value, role: rlSel.value };
          saveRoster();
          window.__atakBridge.send({ kind: 'roster', map: { [key]: rosterData[key] } });
          updateCallHUD();
        };
        csIn.onchange = commit; sqSel.onchange = commit; rlSel.onchange = commit;
        gridEl.append(csIn, sqSel, rlSel);
        card.append(top, gridEl);
        body.appendChild(card);
      });
      updateCallHUD();
    }

    window.__atakBridge.on((d) => {
      if (d.kind === 'roster' && d.map && typeof d.map === 'object') {
        Object.assign(rosterData, d.map); saveRoster(); paintOrbat();
      } else if (d.kind === 'roster_req' && typeof isHost !== 'undefined' && isHost) {
        window.__atakBridge.send({ kind: 'roster', map: rosterData });
      }
    });

    window.__atakBridge.onAttach(() => {
      setTimeout(() => {
        if (typeof isHost !== 'undefined' && isHost) window.__atakBridge.send({ kind: 'roster', map: rosterData });
        else window.__atakBridge.send({ kind: 'roster_req' });
      }, 500);
    });

    if (typeof renderPresence === 'function' && !renderPresence._atakOrbat) {
      const origPres = renderPresence;
      renderPresence = function () {
        try { origPres.apply(this, arguments); } catch (_) {}
        paintOrbat();
      };
      renderPresence._atakOrbat = true;
    }
    setTimeout(paintOrbat, 400);
  })();

  // --- Patch 5: Deep Tactical Hotkeys + Hold-Space Pan + Keybinds Menu ---
  (function initHotkeysAndBinds() {
    let spacePrevTool = null;
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && typeof window.orbatOpen === 'function') window.orbatOpen(false);
      if (typeof miroId !== 'undefined' && miroId) return;
      if (!e.target || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
      if (document.documentElement.classList.contains('land')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        if (typeof tool !== 'undefined' && tool !== 'pan' && typeof setTool === 'function') {
          spacePrevTool = tool;
          setTool('pan');
          if (typeof c !== 'undefined' && c) c.style.cursor = 'grab';
        }
        return;
      }

      const k = e.key.toLowerCase();
      const map = { '1': 'pan', 'v': 'pan', '2': 'pen', 'b': 'pen', '3': 'text', 't': 'text', '4': 'num', 'n': 'num', '5': 'wp', 'w': 'wp', '7': 'meas', 'm': 'meas', '8': 'ping', 'p': 'ping', '9': 'eraser', 'e': 'eraser' };
      if (map[k] && typeof setTool === 'function') { e.preventDefault(); setTool(map[k]); return; }
      if (k === '6' || k === 's') { e.preventDefault(); document.getElementById('b-sym')?.click(); return; }
      if (k === 'g') { e.preventDefault(); if (typeof window.toggleMgrsGrid === 'function') window.toggleMgrsGrid(); return; }
      if (k === 'h') { e.preventDefault(); if (typeof toggleNums === 'function') toggleNums(); return; }
      if (k === 'f') { e.preventDefault(); if (typeof recenter === 'function') recenter(); return; }
      if (k === '0') { e.preventDefault(); if (typeof setRot === 'function') setRot(0); return; }
      if (k === '[' && typeof setRot === 'function' && typeof v !== 'undefined') { e.preventDefault(); setRot(v.r - Math.PI / 12); return; }
      if (k === ']' && typeof setRot === 'function' && typeof v !== 'undefined') { e.preventDefault(); setRot(v.r + Math.PI / 12); return; }
      if (e.key === 'Tab') { e.preventDefault(); if (typeof nlOpen === 'function') nlOpen(!document.getElementById('nl')?.classList.contains('open')); return; }
      if (k === 'o') { e.preventDefault(); if (typeof window.orbatOpen === 'function') window.orbatOpen(!document.getElementById('atak-orbat')?.classList.contains('open')); }
    });

    const endSpacePan = function (e) {
      if (e && e.type === 'keyup' && e.code !== 'Space') return;
      if (spacePrevTool) {
        const r = spacePrevTool;
        spacePrevTool = null;
        if (typeof setTool === 'function') setTool(r);
      }
    };
    document.addEventListener('keyup', endSpacePan);
    window.addEventListener('blur', endSpacePan);

    const bindsBox = document.getElementById('binds');
    if (bindsBox) {
      const list = [
        ['ATAK Radial Contextual', 'Clic derecho (mantén)'],
        ['Pan temporal', 'Mantener Espacio'],
        ['Herramientas 1–9', 'V, B, T, N, W, S, M, P, E'],
        ['Toggle Grid MGRS / Números #', 'G / H'],
        ['Centrar mapa / Norte arriba', 'F / 0'],
        ['Rotar mapa ±15°', '[  /  ]'],
        ['Panel 9-Line / Squad ORBAT', 'Tab / O'],
        ['Copiar MGRS 8 dígitos', 'Ctrl + Clic'],
        ['Deshacer / Pegar mapa', 'Ctrl + Z / Ctrl + V'],
        ['Borrar seleccionado / Cerrar', 'Supr / Esc']
      ];
      bindsBox.textContent = '';
      list.forEach(([a, b]) => {
        const row = document.createElement('div');
        const sp = document.createElement('span'); sp.textContent = a;
        const bd = document.createElement('b'); bd.textContent = b;
        row.append(sp, bd);
        bindsBox.appendChild(row);
      });
    }
  })();

  // --- Section 3: OVERHAUL // SYSTEM Panel inside Menu (≡) ---
  (function initSystemPanel() {
    const menuEl = document.getElementById('menu');
    const bindsEl = document.getElementById('binds');
    if (!menuEl || document.getElementById('atak-system-sec')) return;

    const sec = document.createElement('div');
    sec.id = 'atak-system-sec';
    sec.innerHTML =
      '<div class="sh">OVERHAUL // SYSTEM</div>' +
      '<div class="sys-grid">' +
        '<div class="sys-row"><span class="sys-k">BUILD / VER</span><span class="sys-v" id="atak-sys-ver">---</span></div>' +
        '<div class="sys-row"><span class="sys-k">RUNTIME MODE</span><span class="sys-v" id="atak-sys-mode">---</span></div>' +
        '<div class="sys-row"><span class="sys-k">CACHE USAGE</span><span class="sys-v" id="atak-sys-cache">MEASURING...</span></div>' +
      '</div>' +
      '<div class="sys-actions">' +
        '<button type="button" id="atak-sys-clear">Limpiar caché de mapas / build</button>' +
      '</div>';

    if (!isElectron()) {
      const origBtn = document.createElement('button');
      origBtn.type = 'button';
      origBtn.id = 'atak-sys-orig';
      origBtn.className = 'alt';
      origBtn.textContent = 'Abrir en RO-TAK Original';
      origBtn.onclick = function () {
        const u = new URL(location.href);
        u.searchParams.set('rotak', 'off');
        location.href = u.toString();
      };
      sec.querySelector('.sys-actions').appendChild(origBtn);
    }

    if (bindsEl && bindsEl.parentNode === menuEl) bindsEl.before(sec);
    else menuEl.appendChild(sec);

    const fmtBytes = (b) => {
      if (!(b > 0)) return '0.0 MB';
      if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
      return (b / 1048576).toFixed(1) + ' MB';
    };

    function askUserscriptSys(type) {
      return new Promise((resolve) => {
        const reqId = 'sys-' + Math.random().toString(36).slice(2);
        const timer = setTimeout(() => { window.removeEventListener('message', onMsg); resolve(null); }, 1800);
        function onMsg(ev) {
          if (ev.origin !== location.origin || typeof ev.data !== 'string') return;
          if (ev.data.indexOf('rotak:sys:res:') !== 0) return;
          let p; try { p = JSON.parse(ev.data.slice(14)); } catch (_) { return; }
          if (p && p.id === reqId) {
            clearTimeout(timer);
            window.removeEventListener('message', onMsg);
            resolve(p);
          }
        }
        window.addEventListener('message', onMsg);
        window.postMessage('rotak:sys:' + JSON.stringify({ id: reqId, action: type }), location.origin);
      });
    }

    async function refreshSystemInfo() {
      const verEl = document.getElementById('atak-sys-ver');
      const modeEl = document.getElementById('atak-sys-mode');
      const cacheEl = document.getElementById('atak-sys-cache');
      if (!verEl || !modeEl || !cacheEl) return;

      const meta = getMeta();
      if (isElectron()) {
        let appVer = getActiveVersion();
        try {
          if (typeof window.rotak.getAppInfo === 'function') {
            const info = await window.rotak.getAppInfo();
            if (info && info.version) appVer = info.version;
          }
        } catch (_) {}
        verEl.textContent = 'v' + appVer;
        modeEl.textContent = 'DESKTOP (ELECTRON)';
        try {
          if (typeof window.rotak.getMapCacheInfo === 'function') {
            const ci = await window.rotak.getMapCacheInfo();
            cacheEl.textContent = fmtBytes(ci.bytes || 0) + ' (' + (ci.files || 0) + ' map' + (ci.files === 1 ? '' : 's') + ')';
          } else {
            cacheEl.textContent = 'N/A';
          }
        } catch (_) {
          cacheEl.textContent = 'UNAVAILABLE';
        }
        return;
      }

      if (meta) {
        verEl.textContent = 'v' + (meta.script || getActiveVersion()) + ' · ' + (meta.ref || meta.pin || 'main');
        modeEl.textContent = meta.fromCache ? 'USERSCRIPT (OFFLINE CACHE)' : 'USERSCRIPT (LIVE)';
      } else {
        verEl.textContent = 'v' + getActiveVersion();
        modeEl.textContent = 'WEB (STANDALONE)';
      }

      try {
        let estTxt = '';
        if (navigator.storage && typeof navigator.storage.estimate === 'function') {
          const est = await navigator.storage.estimate();
          if (est && typeof est.usage === 'number') {
            estTxt = fmtBytes(est.usage) + (est.quota ? ' / ' + fmtBytes(est.quota) : '');
          }
        }
        if (meta) {
          const usInfo = await askUserscriptSys('info');
          if (usInfo && typeof usInfo.idbBytes === 'number') {
            estTxt = fmtBytes(usInfo.idbBytes) + (estTxt ? ' (Origin: ' + estTxt + ')' : '');
          }
        }
        cacheEl.textContent = estTxt || '0.0 MB';
      } catch (_) {
        cacheEl.textContent = 'UNAVAILABLE';
      }
    }

    const clearBtn = document.getElementById('atak-sys-clear');
    if (clearBtn) {
      clearBtn.onclick = async function () {
        clearBtn.disabled = true;
        try {
          try {
            localStorage.removeItem('atak-native-map');
            localStorage.removeItem('atak-map');
          } catch (_) {}

          if (isElectron() && typeof window.rotak.clearMapCache === 'function') {
            await window.rotak.clearMapCache();
            safeToast('Caché local de mapas borrada');
            await refreshSystemInfo();
          } else if (getMeta()) {
            safeToast('Limpiando caché y recargando...');
            await askUserscriptSys('clear');
            const u = new URL(location.href);
            u.searchParams.delete('rotak');
            location.href = u.toString();
          } else {
            if (window.caches && typeof window.caches.keys === 'function') {
              const keys = await window.caches.keys();
              await Promise.all(keys.map((k) => window.caches.delete(k)));
            }
            safeToast('Caché de mapas borrada');
            await refreshSystemInfo();
          }
        } catch (err) {
          safeToast('Error limpiando caché');
        } finally {
          clearBtn.disabled = false;
        }
      };
    }

    const menuBtn = document.getElementById('b-menu');
    if (menuBtn) menuBtn.addEventListener('click', () => setTimeout(refreshSystemInfo, 20));
    new MutationObserver(() => {
      if (menuEl.classList.contains('open')) refreshSystemInfo();
    }).observe(menuEl, { attributes: true, attributeFilter: ['class'] });
    setTimeout(refreshSystemInfo, 250);
  })();
})();
