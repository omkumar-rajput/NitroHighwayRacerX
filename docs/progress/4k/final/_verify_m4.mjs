import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/omkumar/.gemini/antigravity/brain/b21f5a7b-26bf-4fcf-b2ae-efdfae63c373/scratch/tools/node_modules/playwright/index.js');

const root = '/Users/omkumar/Desktop/GameCRE/NitroHighwayRacerX';
const outDir = path.join(root, 'docs/progress/4k/final');
fs.mkdirSync(outDir, { recursive: true });
const mime = { '.html':'text/html', '.js':'application/javascript', '.mjs':'application/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.jpg':'image/jpeg', '.webp':'image/webp', '.glb':'model/gltf-binary', '.hdr':'application/octet-stream', '.wasm':'application/wasm', '.mp3':'audio/mpeg', '.svg':'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const fp = path.join(root, urlPath === '/' ? 'index.html' : urlPath);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise(r => srv.listen(8149, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox']
});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
page.on('console', m => {
  const txt = m.text();
  if (m.type() === 'error' || txt.includes('THREE.WebGL') || txt.includes('Content Security Policy')) errs.push(`[${m.type()}] ${txt}`);
});
page.on('pageerror', e => errs.push(`[pageerror] ${String(e)}`));

const cdp = await page.context().newCDPSession(page);
const ensureAlive = async () => {
  const dead = await page.evaluate(() => {
    const el = document.getElementById('gameOver');
    return el && getComputedStyle(el).display !== 'none';
  });
  if (dead) {
    await page.click('#restartRaceBtn').catch(() => {});
    await page.waitForTimeout(500);
  }
  return dead;
};
const snap = async (name) => {
  const dead = await page.evaluate(() => {
    const el = document.getElementById('gameOver');
    return el && getComputedStyle(el).display !== 'none';
  });
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(outDir, name), Buffer.from(data, 'base64'));
  const st = await page.evaluate(() => window.__NITRO_STATS__);
  console.log(`SNAP ${name} | go=${dead} fps=${st?.fps} ms=${st?.frameMs} dc=${st?.calls} tri=${st?.triangles} tex=${st?.textures} geo=${st?.geometries} heap=${st?.heapMB}MB preset=${st?.governor?.current?.presetId}`);
  return st;
};

await page.goto('http://127.0.0.1:8149/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => (window.__NITRO_STATS__?.triangles || 0) > 25000, { timeout: 30000 }).catch(() => {});
const rendererInfo = await page.evaluate(() => {
  const gl = document.querySelector('canvas')?.getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
});
console.log('GPU:', rendererInfo);

await page.waitForTimeout(4200);
await snap('lobby_1920x1080.png');

// Open Settings tab to verify COOL preset, Frame Cap, and Downloads panel
await page.click('.nav-btn[data-screen="settings"]');
await page.waitForTimeout(1000);
await snap('settings_1920x1080.png');

await page.click('.nav-btn[data-screen="hub"]');
await page.waitForTimeout(600);
await page.click('.mode-card[data-mode="endless"]');
await page.waitForSelector('#hud', { state: 'visible', timeout: 25000 });

// Hold W only 350ms + let camera settle; stay cleanly in open starting lane (no traffic collision!)
await page.keyboard.down('w');
await page.waitForTimeout(350);
await page.keyboard.up('w');
await page.waitForTimeout(1200);
await ensureAlive();
await snap('race_sunny_1920x1080.png');

// Toggle F3 profiler overlay to verify it displays crisp metrics
await page.keyboard.press('F3');
await page.waitForTimeout(350);
await snap('race_profiler_f3_1920x1080.png');
await page.keyboard.press('F3');

// Cycle lighting modes cleanly — restart if coasting ever touched traffic
await ensureAlive();
await page.keyboard.press('t'); // Golden Sunset
await page.waitForTimeout(1100);
await ensureAlive();
await snap('race_sunset_1920x1080.png');

await page.keyboard.press('t'); // Cloudy
await page.keyboard.press('t'); // Rainstorm
await page.waitForTimeout(1200);
await ensureAlive();
await snap('race_rain_1920x1080.png');

await page.keyboard.press('t'); // Night
await page.waitForTimeout(1200);
await ensureAlive();
await snap('race_night_1920x1080.png');

await page.keyboard.press('t'); // Snowfall
await page.waitForTimeout(1200);
await ensureAlive();
await snap('race_snow_1920x1080.png');

// Switch back to Sunny for mobile landscape 844x390 check
await page.keyboard.press('t'); // Sunny
await page.setViewportSize({ width: 844, height: 390 });
await page.waitForTimeout(800);
await ensureAlive();
await snap('race_mobile_844x390.png');

// 60-second real Apple M4 stability soak test at 1440x900 HIGH (not claimed as 20-min!)
await page.setViewportSize({ width: 1440, height: 900 });
await page.waitForTimeout(600);
await ensureAlive();
const samples = [];
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(5000);
  await ensureAlive();
  const st = await page.evaluate(() => window.__NITRO_STATS__);
  if (st) samples.push({ t: (i + 1) * 5, fps: st.fps, ms: st.frameMs, dc: st.calls, tri: st.triangles, heap: st.heapMB });
  console.log(`SOAK t=${(i + 1) * 5}s | fps=${st?.fps} ms=${st?.frameMs} dc=${st?.calls} tri=${st?.triangles} heap=${st?.heapMB}MB`);
}
if (samples.length >= 2) {
  const first = samples[0];
  const last = samples[samples.length - 1];
  const fpsDriftPct = (((last.fps - first.fps) / Math.max(1, first.fps)) * 100).toFixed(1);
  const heapDriftPct = (((last.heap - first.heap) / Math.max(1, first.heap)) * 100).toFixed(1);
  console.log(`SOAK_SUMMARY 60s | first=${first.fps}fps/${first.ms}ms/${first.heap}MB | last=${last.fps}fps/${last.ms}ms/${last.heap}MB | fpsDrift=${fpsDriftPct}% heapDrift=${heapDriftPct}%`);
}

console.log('TOTAL_ERRS:', errs.length, errs.slice(0, 20));
await browser.close();
srv.close();
