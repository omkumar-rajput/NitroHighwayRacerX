#!/usr/bin/env node
/**
 * Local Dev Server for Nitro Highway Racer X (Phase 3+).
 * Serves the repo cleanly at http://127.0.0.1:8132/ (NO ?hd4k=1 redirect!)
 * AND mounts /Users/omkumar/Desktop/GameCRE/nitro-cdn-source/cdn_ready/ on
 * same-origin /cdn-local/ so testing the full opt-in Settings > Downloads flow
 * works locally without weakening production Cloudflare Pages CORS.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CDN_READY_ROOT = path.resolve(REPO_ROOT, '../nitro-cdn-source/cdn_ready');
const PORT = Number(process.env.PORT || 8132);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ktx2': 'image/ktx2',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  let fp;
  let baseDir = REPO_ROOT;
  let isCdnLocal = false;
  if (pathname.startsWith('/cdn-local/')) {
    baseDir = CDN_READY_ROOT;
    isCdnLocal = true;
    fp = path.resolve(CDN_READY_ROOT, pathname.slice('/cdn-local/'.length));
  } else {
    fp = path.resolve(REPO_ROOT, pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, ''));
  }

  if (!fp.startsWith(baseDir) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  const stat = fs.statSync(fp);
  const ext = path.extname(fp).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': isCdnLocal ? 'public, max-age=3600' : 'no-store',
  });
  fs.createReadStream(fp).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Nitro Highway Racer X running at: http://${HOST}:${PORT}/`);
  console.log(`  Same-origin /cdn-local/ -> ${CDN_READY_ROOT} (${fs.existsSync(CDN_READY_ROOT) ? 'READY' : 'MISSING'})`);
});
