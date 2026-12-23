#!/usr/bin/env node
/**
 * PHASE 2B — Non-Interactive Free Cloudflare Pages Direct Upload (Primary + Mirror).
 * $0 ONLY — no R2, no S3, no billing. Data-only static files + immutable CORS headers.
 * Always passes CI=1, stdin='ignore', and --branch=main so clean *.pages.dev
 * production URLs serve directly without ever hanging on interactive prompts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const CDN_DIR = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/cdn_ready');
const PRIMARY = 'nitro-assets-hd';
const MIRROR = 'nitro-assets-hd-mirror';

const WRANGLER_ENV = {
  ...process.env,
  CI: '1',
  WRANGLER_SEND_METRICS: 'false',
  WRANGLER_HIDE_BANNER: 'true',
};

if (!fs.existsSync(path.join(CDN_DIR, 'assetManifest.json'))) {
  throw new Error(`Missing ${CDN_DIR}/assetManifest.json — run phase2b_build_cdn.mjs first`);
}
const man = JSON.parse(fs.readFileSync(path.join(CDN_DIR, 'assetManifest.json'), 'utf8'));
console.log(`Deploying ${man.totalFiles} files (${man.totalGB} GB, max file ${man.maxSingleFileMB} MB) to Cloudflare Pages Free...`);
if (man.totalFiles > 19500) throw new Error(`Too many files for 1 Pages project: ${man.totalFiles}`);
if (man.maxSingleFileMB > 24.5) throw new Error(`File exceeds 25 MiB cap: ${man.maxSingleFileMB} MB`);

function runWrangler(args, opts = {}) {
  const out = execFileSync('npx', ['wrangler', ...args], {
    env: WRANGLER_ENV,
    stdio: ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    ...opts,
  });
  return out;
}

const existingOut = runWrangler(['pages', 'project', 'list']);
console.log('==> Existing Pages projects checked.');

for (const proj of [PRIMARY, MIRROR]) {
  const exists = new RegExp(`\\b${proj.replace(/-/g, '\\-')}\\b`).test(existingOut);
  if (exists) {
    console.log(`\n==> Project '${proj}' already exists — skipping create.`);
  } else {
    console.log(`\n==> Creating Pages project '${proj}' (non-interactive)...`);
    try {
      const cOut = runWrangler(['pages', 'project', 'create', proj, '--production-branch=main', '--force']);
      console.log(cOut.trim().split('\n').slice(-6).join('\n'));
    } catch (e) {
      const msg = `${e.stdout || ''}\n${e.stderr || ''}`;
      if (/already exists|8000002/i.test(msg)) {
        console.log(`  (Project '${proj}' already exists — continuing deploy)`);
      } else {
        console.error(msg);
        throw e;
      }
    }
  }
  console.log(`==> Deploying ${CDN_DIR} -> https://${proj}.pages.dev (--branch=main) ...`);
  const dOut = runWrangler([
    'pages', 'deploy', CDN_DIR,
    `--project-name=${proj}`,
    '--branch=main',
    '--commit-dirty=true',
  ]);
  console.log(dOut.trim().split('\n').slice(-10).join('\n'));
}

console.log(`\nDEPLOY COMPLETE:\n  Primary: https://${PRIMARY}.pages.dev/assetManifest.json\n  Mirror : https://${MIRROR}.pages.dev/assetManifest.json`);
