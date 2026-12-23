import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/omkumar/.gemini/antigravity/brain/b21f5a7b-26bf-4fcf-b2ae-efdfae63c373/scratch/tools/node_modules/playwright/index.js');

const out = '/Users/omkumar/Desktop/GameCRE/NitroHighwayRacerX/docs/progress/4k/mega_upgrade';
fs.mkdirSync(out, { recursive: true });

const br = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-gl=angle', '--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox'],
});

const p = await br.newPage({ viewport: { width: 1920, height: 1080 } });
const errs = [];
const lodHits = new Set();
p.on('console', (m) => {
  const t = m.text();
  if (m.type() === 'error' || t.includes('THREE.WebGL') || t.includes('Content Security Policy')) errs.push(`[${m.type()}] ${t}`);
});
p.on('pageerror', (e) => errs.push(`[pageerror] ${e.message}`));
p.on('response', (r) => {
  if (r.url().includes('/hd4k/lods/')) lodHits.add(`${r.status()} ${path.basename(r.url())}`);
});

const cdp = await p.context().newCDPSession(p);
const ensureAlive = async () => {
  const dead = await p.evaluate(() => {
    const e = document.getElementById('gameOver');
    return e && getComputedStyle(e).display !== 'none';
  });
  if (dead) {
    await p.click('#restartRaceBtn').catch(() => {});
    await p.waitForTimeout(500);
  }
  return dead;
};
const snap = async (name) => {
  await ensureAlive();
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(out, name), Buffer.from(data, 'base64'));
  const st = await p.evaluate(() => window.__NITRO_STATS__);
  console.log(`SNAP ${name} | fps=${st?.fps} ms=${st?.frameMs} dc=${st?.calls} tri=${st?.triangles} tex=${st?.textures} heap=${st?.heapMB}MB preset=${st?.governor?.current?.presetId}`);
  return st;
};

await p.goto('http://127.0.0.1:8132/?hd4k=1', { waitUntil: 'domcontentloaded' });
await p.waitForFunction(() => (window.__NITRO_STATS__?.triangles || 0) > 25000, { timeout: 30000 }).catch(() => {});
await p.waitForTimeout(3000);
await snap('06_lobby_clean.png');

await p.click('.mode-card[data-mode="endless"]');
await p.waitForSelector('#hud', { state: 'visible', timeout: 25000 });
await p.waitForTimeout(3200);
await p.keyboard.down('w'); await p.waitForTimeout(600); await p.keyboard.up('w');
await p.waitForTimeout(900);
await snap('01_sunny_matched_lods.png');

await p.keyboard.down('w'); await p.keyboard.down(' '); await p.waitForTimeout(2600); await p.keyboard.up(' '); await p.keyboard.up('w');
await p.waitForTimeout(500);
await snap('08_sunny_drive_far.png');

await p.keyboard.press('t'); // Sunset
await p.waitForTimeout(1300);
await snap('02_sunset_matched_lods.png');

await p.keyboard.press('t'); // Cloudy
await p.keyboard.press('t'); // Rain
await p.waitForTimeout(1300);
await snap('03_rain_wet_lods.png');

await p.keyboard.press('t'); // Night
await p.waitForTimeout(1300);
await snap('04_night_lamps.png');

await p.keyboard.press('t'); // Snow
await p.waitForTimeout(1300);
await snap('05_snow_matched_lods.png');

// Native 3840x2160 capture
const p4k = await br.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
p4k.on('console', (m) => { if (m.type() === 'error') errs.push(`[4k] ${m.text()}`); });
await p4k.goto('http://127.0.0.1:8132/?hd4k=1', { waitUntil: 'domcontentloaded' });
await p4k.waitForFunction(() => (window.__NITRO_STATS__?.triangles || 0) > 25000, { timeout: 30000 }).catch(() => {});
await p4k.click('.nav-btn[data-screen="settings"]');
await p4k.waitForTimeout(400);
await p4k.click('.quality-btn[data-quality="ULTRA_4K"]');
await p4k.click('.nav-btn[data-screen="hub"]');
await p4k.click('.mode-card[data-mode="endless"]');
await p4k.waitForSelector('#hud', { state: 'visible', timeout: 25000 });
await p4k.waitForTimeout(3000);
await p4k.keyboard.down('w'); await p4k.waitForTimeout(500); await p4k.keyboard.up('w');
await p4k.waitForTimeout(800);
const cdp4k = await p4k.context().newCDPSession(p4k);
const s4k = await cdp4k.send('Page.captureScreenshot', { format: 'png' });
fs.writeFileSync(path.join(out, '07_sunny_native_3840x2160.png'), Buffer.from(s4k.data, 'base64'));
const st4k = await p4k.evaluate(() => window.__NITRO_STATS__);
console.log(`SNAP 07_sunny_native_3840x2160.png | fps=${st4k?.fps} ms=${st4k?.frameMs} dc=${st4k?.calls} tri=${st4k?.triangles} tex=${st4k?.textures} heap=${st4k?.heapMB}MB preset=${st4k?.governor?.current?.presetId}`);
await p4k.close();

// 120-second stability soak test at 1440x900 HIGH (Sunny)
await p.setViewportSize({ width: 1440, height: 900 });
await p.keyboard.press('t'); // back to Sunny
await p.waitForTimeout(800);
const samples = [];
for (let i = 0; i < 8; i++) {
  await p.waitForTimeout(15000);
  await ensureAlive();
  const st = await p.evaluate(() => window.__NITRO_STATS__);
  if (st) samples.push({ t: (i + 1) * 15, fps: st.fps, ms: st.frameMs, dc: st.calls, tri: st.triangles, heap: st.heapMB });
  console.log(`SOAK t=${(i + 1) * 15}s | fps=${st?.fps} ms=${st?.frameMs} dc=${st?.calls} tri=${st?.triangles} heap=${st?.heapMB}MB`);
}
if (samples.length >= 2) {
  const f = samples[0], l = samples[samples.length - 1];
  console.log(`SOAK_SUMMARY 120s | first=${f.fps}fps/${f.ms}ms/${f.heap}MB | last=${l.fps}fps/${l.ms}ms/${l.heap}MB | fpsDrift=${(((l.fps - f.fps) / Math.max(1, f.fps)) * 100).toFixed(1)}% heapDrift=${(((l.heap - f.heap) / Math.max(1, f.heap)) * 100).toFixed(1)}%`);
}

console.log(`LOD_ASSETS_LOADED (${lodHits.size}):`, [...lodHits].sort());
console.log(`TOTAL_ERRS: ${errs.length}`, errs.slice(0, 15));
await br.close();
