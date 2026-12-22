#!/usr/bin/env node
/**
 * Stage 2 — Cloudflare Pages Direct Upload Asset Manifest & Chunking Pipeline.
 *
 * Verified Cloudflare Pages Free Plan limits (docs.cloudflare.com):
 * - Max file size: 25 MiB per file (any file > 16 MiB auto-splits into numbered chunks!)
 * - Max files per project: 20,000 files (Direct Upload via Wrangler)
 * - Monthly deploys: 500 builds/month
 * - Zero credentials stored in repo: authenticate via `npx wrangler login`,
 *   deploy each tier project, then run `npx wrangler logout`.
 *
 * Usage:
 *   node scripts/upload_assets.mjs [--tier=core] [--src=assets] [--out-stage=../cdn-stage]
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v = 'true'] = a.replace(/^--/, '').split('=');
    return [k, v];
  })
);

const TIER = args.tier || 'core';
const ASSETS_DIR = path.resolve(args.src || 'assets');
const STAGE_DIR = args['out-stage'] ? path.resolve(args['out-stage'], `nitro-assets-${TIER}`) : null;
const OUT_FILE = args['manifest-out']
  ? path.resolve(args['manifest-out'])
  : TIER === 'core'
    ? path.join(ASSETS_DIR, 'assetManifest.json')
    : STAGE_DIR
      ? path.join(STAGE_DIR, 'manifest.json')
      : path.resolve(`manifest.${TIER}.json`);
const HEADERS_TEMPLATE = path.resolve('scripts/pages_headers.template');

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MiB Cloudflare Pages Direct Upload limit
const CHUNK_BYTES = 16 * 1024 * 1024; // 16 MiB safe chunk size for parallel Worker reassembly

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function walk(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, list);
    else if (entry.name !== 'assetManifest.json' && entry.name !== 'manifest.json' && !entry.name.startsWith('.')) {
      list.push(full);
    }
  }
  return list;
}

const files = fs.existsSync(ASSETS_DIR) ? walk(ASSETS_DIR) : [];
const entries = [];
let totalBytes = 0;

if (STAGE_DIR) {
  fs.mkdirSync(STAGE_DIR, { recursive: true });
  if (fs.existsSync(HEADERS_TEMPLATE)) {
    fs.copyFileSync(HEADERS_TEMPLATE, path.join(STAGE_DIR, '_headers'));
  }
}

for (const file of files) {
  const buf = fs.readFileSync(file);
  const size = buf.length;
  totalBytes += size;
  const fullHash = sha256(buf);
  const shortHash = fullHash.slice(0, 12);
  const rel = path.relative(ASSETS_DIR, file).replace(/\\/g, '/');
  const ext = path.extname(file);
  const baseName = path.basename(file, ext);

  const chunks = [];
  if (size > CHUNK_BYTES) {
    let offset = 0;
    let idx = 0;
    while (offset < size) {
      const slice = buf.subarray(offset, Math.min(size, offset + CHUNK_BYTES));
      const cHash = sha256(slice);
      const chunkFile = `${baseName}.${shortHash}.part${String(idx).padStart(3, '0')}${ext}`;
      chunks.push({ index: idx, size: slice.length, sha256: cHash, file: chunkFile });
      if (STAGE_DIR) fs.writeFileSync(path.join(STAGE_DIR, chunkFile), slice);
      offset += slice.length;
      idx++;
    }
  } else if (STAGE_DIR) {
    const hashedName = `${baseName}.${shortHash}${ext}`;
    fs.writeFileSync(path.join(STAGE_DIR, hashedName), buf);
  }

  entries.push({
    path: TIER === 'core' ? `assets/${rel}` : rel,
    tier: TIER,
    size,
    sha256: fullHash,
    overPagesLimit: size > MAX_FILE_BYTES,
    chunked: chunks.length > 0,
    chunks,
    primaryUrl: TIER === 'core' ? `./assets/${rel}` : `https://nitro-assets-${TIER}.pages.dev/${baseName}.${shortHash}${ext}`,
    cdnProject: `https://nitro-assets-${TIER}.pages.dev/${baseName}.${shortHash}${ext}`,
    mirrorUrl: TIER === 'core' ? `https://omkumar-rajput.github.io/NitroHighwayRacerX/assets/${rel}` : null,
  });
}

const manifest = {
  schemaVersion: 2,
  tier: TIER,
  generatedAt: new Date().toISOString(),
  hosting: {
    provider: 'Cloudflare Pages Direct Upload',
    maxFileBytes: MAX_FILE_BYTES,
    chunkTargetBytes: CHUNK_BYTES,
    maxFilesPerProject: 20000,
    monthlyDeploysFree: 500,
    projects: ['nitro-assets-core', 'nitro-assets-std', 'nitro-assets-hd', 'nitro-assets-ultra'],
  },
  totals: {
    files: entries.length,
    bytes: totalBytes,
    mb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    chunkedFiles: entries.filter((e) => e.chunked).length,
  },
  assets: entries,
};

fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
fs.writeFileSync(OUT_FILE, JSON.stringify(manifest, null, 2));
console.log(`Wrote ${OUT_FILE}: ${entries.length} files, ${manifest.totals.mb} MB (${manifest.totals.chunkedFiles} chunked)${STAGE_DIR ? `, staged to ${STAGE_DIR}` : ''}`);
