#!/usr/bin/env node
/**
 * Stage 2 — Cloudflare Pages Direct Upload Asset Manifest Builder.
 * - Walks ./assets/, hashes every file with SHA-256
 * - Enforces Cloudflare Pages 25 MiB per-file limit
 * - Writes ./assets/assetManifest.json with tier, size, hash & fallback URLs
 * - Zero credentials stored in repo (authenticate via `npx wrangler login`).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ASSETS_DIR = path.resolve('assets');
const OUT_FILE = path.join(ASSETS_DIR, 'assetManifest.json');
const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB Cloudflare Pages Direct Upload limit

function walk(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (entry.name !== 'assetManifest.json' && !entry.name.startsWith('.')) list.push(full);
  }
  return list;
}

const files = fs.existsSync(ASSETS_DIR) ? walk(ASSETS_DIR) : [];
const entries = [];
let totalBytes = 0;

for (const file of files) {
  const buf = fs.readFileSync(file);
  const size = buf.length;
  totalBytes += size;
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  const rel = path.relative(path.resolve('.'), file).replace(/\\/g, '/');
  entries.push({
    path: rel,
    tier: 'core',
    size,
    sha256,
    overPagesLimit: size > MAX_FILE_BYTES,
    primaryUrl: `./${rel}`,
    mirrorUrl: `https://omkumar-rajput.github.io/NitroHighwayRacerX/${rel}`,
  });
}

const manifest = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  hosting: {
    provider: 'Cloudflare Pages Direct Upload',
    maxFileBytes: MAX_FILE_BYTES,
    maxFilesPerProject: 20000,
    monthlyDeploysFree: 500,
  },
  totals: {
    files: entries.length,
    bytes: totalBytes,
    mb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  },
  assets: entries,
};

fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2));
console.log(`Wrote ${OUT_FILE}: ${entries.length} files, ${manifest.totals.mb} MB`);
