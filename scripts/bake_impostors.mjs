#!/usr/bin/env node
/**
 * PHASE 2B — Real Multi-Angle Billboard Impostor Atlas Baker (LOD3: 600–1,800m).
 * Renders 4 orthographic cardinal side angles (0°, 90°, 180°, 270°) directly from each
 * real optimized LOD0 GLB in headless Chromium (Three.js + SwiftShader/Metal WebGL),
 * producing a crisp transparent 1024x256 WebP impostor atlas matching the exact 3D model!
 * Appends impostor entries into cdn_ready/assetManifest.json (and docs/assetManifest.json).
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/omkumar/.gemini/antigravity/brain/b21f5a7b-26bf-4fcf-b2ae-efdfae63c373/scratch/tools/node_modules/playwright/index.js');
const sharp = require('/Users/omkumar/Desktop/GameCRE/nitro-tools/node_modules/sharp');

const CDN_ROOT = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/cdn_ready');
const REPO_ROOT = path.resolve('.');
const MAN_PATH = path.join(CDN_ROOT, 'assetManifest.json');
const MAX_IMPOSTORS = Number(process.argv[2] || 90);

const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');

const MIME = {
  '.js': 'application/javascript', '.mjs': 'application/javascript', '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm', '.html': 'text/html', '.json': 'application/json',
};

const srv = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1');
  if (u.pathname === '/bake.html') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<!doctype html><html><body>
      <script type="importmap">{"imports":{"three":"/repo/vendor/three@0.165.0/build/three.module.js","three/addons/":"/repo/vendor/three@0.165.0/examples/jsm/"}}</script>
      <script type="module">
        import * as THREE from 'three';
        import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
        import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
        import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
        const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
        r.setSize(256, 256); r.setClearColor(0x000000, 0);
        r.outputColorSpace = THREE.SRGBColorSpace;
        document.body.appendChild(r.domElement);
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xdfefff, 0x555248, 1.35));
        const sun = new THREE.DirectionalLight(0xfff4e0, 1.85); sun.position.set(4, 7, 5); scene.add(sun);
        const fill = new THREE.DirectionalLight(0xb0d0ff, 0.7); fill.position.set(-5, 3, -4); scene.add(fill);
        const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
        const draco = new DRACOLoader(); draco.setDecoderPath('/repo/assets/draco/');
        const loader = new GLTFLoader(); loader.setDRACOLoader(draco); loader.setMeshoptDecoder(MeshoptDecoder);
        window.bakeModel = async (url) => {
          const gltf = await loader.loadAsync(url);
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const sz = new THREE.Vector3(); box.getSize(sz);
          const ctr = new THREE.Vector3(); box.getCenter(ctr);
          root.position.sub(ctr);
          scene.add(root);
          const maxDim = Math.max(sz.x, sz.y, sz.z, 0.1) * 0.56;
          cam.left = -maxDim; cam.right = maxDim; cam.top = maxDim; cam.bottom = -maxDim;
          cam.updateProjectionMatrix();
          const dist = maxDim * 4;
          const frames = [];
          for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
            cam.position.set(Math.sin(ang) * dist, 0, Math.cos(ang) * dist);
            cam.lookAt(0, 0, 0);
            r.render(scene, cam);
            frames.push(r.domElement.toDataURL('image/png'));
          }
          scene.remove(root);
          root.traverse((o) => { o.geometry?.dispose?.(); });
          return frames;
        };
        window.BAKE_READY = true;
      </script></body></html>`);
    return;
  }
  const fp = u.pathname.startsWith('/repo/')
    ? path.join(REPO_ROOT, u.pathname.slice(6))
    : path.join(CDN_ROOT, u.pathname.replace(/^\/cdn\//, ''));
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

const man = JSON.parse(fs.readFileSync(MAN_PATH, 'utf8'));
const targets = man.assets
  .filter((a) =>
    a.type === 'glb_lod' &&
    a.role === 'lod0' &&
    !a.chunks &&
    (a.category === '03_foliage_atlases_trees_plants' ||
     a.category === '04_rocks_cliffs_geology' ||
     a.category === '05_buildings_bridges_structures')
  )
  .slice(0, MAX_IMPOSTORS);

console.log(`Baking real 4-angle billboard impostor atlases for ${targets.length} LOD0 models...`);
const br = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
});
const page = await br.newPage({ viewport: { width: 320, height: 320 } });
await page.goto(`http://127.0.0.1:${port}/bake.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.BAKE_READY === true, { timeout: 25000 });

let baked = 0;
for (const t of targets) {
  try {
    const frames = await page.evaluate((u) => window.bakeModel(u), `/cdn/${t.path}`);
    const bufs = frames.map((d) => Buffer.from(d.split(',')[1], 'base64'));
    const outWebp = await sharp({
      create: { width: 1024, height: 256, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite(bufs.map((input, i) => ({ input, left: i * 256, top: 0 })))
      .webp({ quality: 82, alphaQuality: 90 })
      .toBuffer();
    const fullHash = sha256(outWebp);
    const stem = path.basename(t.path).replace(/\.lod0\.|\.([0-9a-f]{10})\.glb$/, '').replace(/_lod0.*$/, '');
    const relPath = path.posix.join(t.category, 'impostors', `${stem}_impostor.${fullHash.slice(0, 10)}.webp`);
    const dst = path.join(CDN_ROOT, relPath);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, outWebp);
    man.assets.push({
      id: `${t.id.replace(/_lod0$/, '')}_impostor`,
      category: t.category,
      type: 'impostor',
      role: 'lod3',
      primaryUrl: `${man.primaryBaseUrl}/${relPath}`,
      mirrorUrl: `${man.mirrorBaseUrl}/${relPath}`,
      path: relPath,
      bytes: outWebp.length,
      sha256: fullHash,
      chunks: null,
      version: man.packVersion,
    });
    if (man.summaryByCategory[t.category]) {
      man.summaryByCategory[t.category].files++;
      man.summaryByCategory[t.category].bytes += outWebp.length;
      man.summaryByCategory[t.category].mb = +(man.summaryByCategory[t.category].bytes / 1048576).toFixed(1);
    }
    man.totalFiles++;
    man.totalEntries++;
    man.totalBytes += outWebp.length;
    baked++;
    if (baked % 15 === 0 || baked === targets.length) console.log(`  [impostor] ${baked}/${targets.length}`);
  } catch (e) {
    console.warn(`  [WARN impostor] ${t.id}: ${e.message.split('\n')[0]}`);
  }
}

man.totalGB = +(man.totalBytes / 1073741824).toFixed(2);
man.impostorsBaked = baked;
fs.writeFileSync(MAN_PATH, JSON.stringify(man, null, 2));
fs.writeFileSync('docs/assetManifest.json', JSON.stringify(man, null, 2));
await br.close();
srv.close();
console.log(`IMPOSTOR BAKE COMPLETE: ${baked} real 4-angle billboard atlases added!`);
