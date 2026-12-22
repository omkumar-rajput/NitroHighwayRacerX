#!/usr/bin/env node
/**
 * Local 4K Dev Server for Nitro Highway Racer X.
 * Serves the repo at http://127.0.0.1:8132/?hd4k=1 AND mounts the external
 * 247.9 MB CC0 Poly Haven 4K pack (../nitro-cdn-source/hd) at /hd4k/
 * so you can run REAL 4096x4096 textures & 4K HDRIs locally without
 * bloating the git repo.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const HD4K_ROOT = path.resolve(REPO_ROOT, '../nitro-cdn-source/hd');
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
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
};

if (!fs.existsSync(HD4K_ROOT)) {
  console.warn(`WARNING: HD 4K folder not found at ${HD4K_ROOT} — falling back to 2K Core assets.`);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  // Default root auto-enables ?hd4k=1 when external 4K pack is present
  if (pathname === '/' && !url.searchParams.has('hd4k') && fs.existsSync(HD4K_ROOT)) {
    res.writeHead(302, { Location: '/?hd4k=1' });
    res.end();
    return;
  }

  let fp;
  let baseDir = REPO_ROOT;
  if (pathname.startsWith('/hd4k/')) {
    baseDir = HD4K_ROOT;
    fp = path.resolve(HD4K_ROOT, pathname.slice('/hd4k/'.length));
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
    'Cache-Control': pathname.startsWith('/hd4k/') ? 'public, max-age=3600' : 'no-store',
  });
  fs.createReadStream(fp).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`Nitro Highway Racer X (4K Local Mode) running at:`);
  console.log(`  http://${HOST}:${PORT}/?hd4k=1`);
  console.log(`  Mounted 4K pack: ${HD4K_ROOT} (${fs.existsSync(HD4K_ROOT) ? 'READY' : 'MISSING'})`);
});
