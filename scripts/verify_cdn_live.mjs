#!/usr/bin/env node
/**
 * PHASE 2B — Automated Live Cloudflare Pages Verification.
 * Checks HTTP 200, exact production CORS header, immutable Cache-Control,
 * SHA-256 integrity across ALL 9 categories (01..09), AND chunk reassembly on BOTH Primary & Mirror.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const MAN_PATH = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/cdn_ready/assetManifest.json');
const man = JSON.parse(fs.readFileSync(MAN_PATH, 'utf8'));
const EXPECTED_CORS = 'https://omkumar-rajput.github.io';
const EXPECTED_CC = 'public, max-age=31536000, immutable';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

async function verifyOneBase(label, baseUrl) {
  console.log(`\n=== Verifying ${label}: ${baseUrl} ===`);
  const mr = await fetch(`${baseUrl}/assetManifest.json`);
  if (mr.status !== 200) throw new Error(`${label} manifest HTTP ${mr.status}`);
  const cors = mr.headers.get('access-control-allow-origin');
  const cc = mr.headers.get('cache-control');
  console.log(`  manifest: HTTP ${mr.status} | CORS=${cors} | CC=${cc}`);
  if (cors !== EXPECTED_CORS) throw new Error(`${label} CORS mismatch: ${cors}`);
  if (!cc?.includes('immutable')) throw new Error(`${label} Cache-Control mismatch: ${cc}`);

  // Pick 2 non-chunked + up to 1 chunked sample per category (covering ALL 01..09!)
  const cats = Object.keys(man.summaryByCategory).sort();
  let ok = 0;
  let chunkedChecked = 0;
  for (const c of cats) {
    const items = man.assets.filter((a) => a.category === c);
    const singles = items.filter((a) => !a.chunks).slice(0, 2);
    const chunked = items.find((a) => a.chunks?.length);
    for (const a of singles) {
      const r = await fetch(`${baseUrl}/${a.path}`);
      if (r.status !== 200) throw new Error(`${label} ${a.path} HTTP ${r.status}`);
      const hCors = r.headers.get('access-control-allow-origin');
      const buf = Buffer.from(await r.arrayBuffer());
      const digest = sha256(buf);
      if (digest !== a.sha256) throw new Error(`${label} SHA mismatch: ${a.path}`);
      if (hCors !== EXPECTED_CORS) throw new Error(`${label} CORS mismatch on ${a.path}: ${hCors}`);
      ok++;
      console.log(`  [OK] ${c.slice(0, 2)} ${a.path.slice(-40).padEnd(40)} ${(buf.length / 1024).toFixed(0).padStart(6)} KB sha=${digest.slice(0, 10)}`);
    }
    if (chunked && chunkedChecked < 2) {
      const parts = [];
      for (const ch of chunked.chunks) {
        const r = await fetch(`${baseUrl}/${ch.path}`);
        if (r.status !== 200) throw new Error(`${label} chunk ${ch.path} HTTP ${r.status}`);
        const pb = Buffer.from(await r.arrayBuffer());
        if (sha256(pb) !== ch.sha256) throw new Error(`${label} chunk SHA mismatch: ${ch.path}`);
        parts.push(pb);
      }
      const joined = Buffer.concat(parts);
      if (sha256(joined) !== chunked.sha256) throw new Error(`${label} reassembled SHA mismatch: ${chunked.path}`);
      chunkedChecked++;
      ok++;
      console.log(`  [OK CHUNKED] ${c.slice(0, 2)} ${chunked.id} (${chunked.chunks.length} chunks, ${(joined.length / 1048576).toFixed(1)} MB) sha=${chunked.sha256.slice(0, 10)}`);
    }
  }
  console.log(`  ${label} PASS: ${ok} verified assets across all ${cats.length} categories (${chunkedChecked} chunk-reassembly checks)!`);
}

(async () => {
  await verifyOneBase('PRIMARY', man.primaryBaseUrl);
  await verifyOneBase('MIRROR', man.mirrorBaseUrl);
  console.log('\nALL LIVE CDN CHECKS PASSED!');
})();
