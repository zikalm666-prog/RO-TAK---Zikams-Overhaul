#!/usr/bin/env node
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const UPSTREAM_REPO = 'rice-evans/RO-TAK';
const UPSTREAM_RAW = `https://raw.githubusercontent.com/${UPSTREAM_REPO}/main/`;

const WATCH_CODE = ['supabase.js', 'milsymbol.js', 'symdata.js'];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function extractUpstreamAssets(userJsText) {
  const m = userJsText.match(/const UPSTREAM_ASSETS = new Set\(\[([\s\S]*?)\]\);/);
  if (!m) return [];
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'ro-tak-overhaul-sync-check' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main() {
  const strict = process.argv.includes('--strict');
  let drift = 0;

  console.log(`[sync:check] Checking upstream ${UPSTREAM_REPO} (main)...`);

  for (const file of WATCH_CODE) {
    const localPath = path.join(rootDir, file);
    const localHash = fs.existsSync(localPath) ? sha256(fs.readFileSync(localPath)) : 'MISSING';
    try {
      const remoteBuf = await fetchText(UPSTREAM_RAW + file);
      const remoteHash = sha256(remoteBuf);
      if (localHash !== remoteHash) {
        drift++;
        console.log(`  [CHANGED] ${file} differs from upstream (${localHash.slice(0, 8)} vs ${remoteHash.slice(0, 8)})`);
      } else {
        console.log(`  [OK]      ${file} matches upstream`);
      }
    } catch (e) {
      console.log(`  [WARN]    ${file}: ${e.message}`);
    }
  }

  try {
    const vj = JSON.parse((await fetchText(UPSTREAM_RAW + 'vercel.json')).toString('utf8'));
    const rewrites = (vj.rewrites || []).map((r) => r.source);
    console.log(`  [INFO]    Upstream vercel.json routes: ${rewrites.join(', ')}`);
  } catch (e) {
    console.log(`  [WARN]    vercel.json check failed: ${e.message}`);
  }

  try {
    const upIndex = (await fetchText(UPSTREAM_RAW + 'index.html')).toString('utf8');
    const localIndex = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
    const upSupa = upIndex.match(/SUPABASE_URL\s*=\s*'([^']+)'/);
    const locSupa = localIndex.match(/SUPABASE_URL\s*=\s*'([^']+)'/);
    if (upSupa && locSupa && upSupa[1] !== locSupa[1]) {
      drift++;
      console.log(`  [ALERT]   SUPABASE_URL changed upstream: ${upSupa[1]}`);
    } else {
      console.log('  [OK]      SUPABASE_URL matches upstream');
    }
    const upSite = upIndex.match(/const SITE\s*=\s*'([^']+)'/);
    if (upSite) console.log(`  [INFO]    Upstream SITE: ${upSite[1]} | index.html lines: ${upIndex.split('\n').length}`);
  } catch (e) {
    console.log(`  [WARN]    index.html check failed: ${e.message}`);
  }

  const userJs = fs.readFileSync(path.join(rootDir, 'zikam-rotak-overhaul.user.js'), 'utf8');
  const assets = extractUpstreamAssets(userJs);
  let missingAssets = 0, assetFetchErrors = 0;
  for (const a of assets) {
    try {
      const res = await fetch(UPSTREAM_RAW + a, { method: 'HEAD' });
      if (!res.ok) { missingAssets++; drift++; console.log(`  [MISSING] UPSTREAM_ASSETS entry missing upstream: ${a}`); }
    } catch (_) {
      assetFetchErrors++;
    }
  }
  if (assetFetchErrors) console.log(`  [WARN]    Could not check ${assetFetchErrors}/${assets.length} UPSTREAM_ASSETS (network error)`);
  else if (!missingAssets) console.log(`  [OK]      All ${assets.length} UPSTREAM_ASSETS exist upstream`);

  if (drift > 0) {
    console.log(`[sync:check] Detected ${drift} upstream difference(s). Review before merging.`);
    if (strict) process.exit(1);
  } else {
    console.log('[sync:check] No breaking upstream drift detected.');
  }
}

main().catch((err) => {
  console.error('[sync:check] Fatal error:', err);
  process.exit(1);
});
