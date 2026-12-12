const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const bootId = crypto.randomBytes(16).toString('hex');
const PUBLIC_ROOT = path.join(__dirname, '..', '..', 'public');

/** Extensiones que afectan al panel admin en el navegador. */
const ASSET_EXTS = new Set(['.html', '.js', '.css', '.svg', '.json']);

/** Carpetas a omitir del hash (vendor pesado / ruido). */
const SKIP_DIR = new Set(['vendor', 'node_modules', '.git']);

let cachedAssetsHash = '';
let scanning = false;

function walkStats(dir, parts, depth) {
  if (depth > 8) return;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIR.has(entry.name)) continue;
      walkStats(full, parts, depth + 1);
      continue;
    }
    const ext = path.extname(entry.name).toLowerCase();
    if (!ASSET_EXTS.has(ext)) continue;
    try {
      const st = fs.statSync(full);
      parts.push(`${path.relative(PUBLIC_ROOT, full).replace(/\\/g, '/')}:${st.size}:${Math.floor(st.mtimeMs)}`);
    } catch {
      /* ignore */
    }
  }
}

function computeAssetsHash() {
  const parts = [];
  walkStats(PUBLIC_ROOT, parts, 0);
  parts.sort();
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 16);
}

function refreshAssetsHash() {
  if (scanning) return cachedAssetsHash;
  scanning = true;
  try {
    cachedAssetsHash = computeAssetsHash();
  } catch {
    cachedAssetsHash = cachedAssetsHash || 'unknown';
  } finally {
    scanning = false;
  }
  return cachedAssetsHash;
}

cachedAssetsHash = refreshAssetsHash();
setInterval(refreshAssetsHash, 5000).unref?.();

function getClientVersion() {
  return {
    bootId,
    assetsHash: cachedAssetsHash || refreshAssetsHash(),
    generatedAt: new Date().toISOString(),
  };
}

module.exports = { getClientVersion, bootId, refreshAssetsHash };
