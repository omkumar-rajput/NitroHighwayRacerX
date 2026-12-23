import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/omkumar/.gemini/antigravity/brain/b21f5a7b-26bf-4fcf-b2ae-efdfae63c373/scratch/tools/node_modules/playwright/index.js');

const OUT_DIR = '/Users/omkumar/Desktop/GameCRE/NitroHighwayRacerX/docs/progress/4k/phase3';
fs.mkdirSync(OUT_DIR, { recursive: true });
const URL = 'http://127.0.0.1:8132/';

const consoleErrors = [];
const pageErrors = [];
const webglWarnings = [];
const cdnRequestsModeA = [];
let trackingModeA = true;
const cdnRequestsModeB = [];

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: [
    '--use-gl=angle',
    '--use-angle=metal',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
    '--no-sandbox',
  ],
});

try {
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  page.on('console', (msg) => {
    const t = msg.text();
    if (msg.type() === 'error') {
      if (!/leaderboard|workers\.dev|fonts\.|favicon/i.test(t)) consoleErrors.push(t);
    } else if (/THREE\.WebGL|WebGL.*warning|GL_INVALID|INVALID_OPERATION|CSP/i.test(t)) {
      webglWarnings.push(t);
    }
  });
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('/cdn-local/') || u.includes('pages.dev')) {
      if (trackingModeA) cdnRequestsModeA.push(u);
      else cdnRequestsModeB.push(u);
    }
  });

  console.log('=== MODE A: Fresh session (Base Core LOW-ULTRA, 0 CDN requests) ===');
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#mainNav', { timeout: 20000 });
  await page.waitForTimeout(2200);

  // Open Settings tab to inspect Downloads UI
  await page.click('#mainNav .nav-btn[data-screen="settings"]');
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT_DIR, 'modeA_lobby_settings.png'), timeout: 15000 });

  // Click EXT before download -> must stay on Base Core and emit 0 CDN requests!
  await page.click('.quality-btn[data-quality="EXTREME"]');
  await page.waitForTimeout(1000);
  const preDlToast = await page.textContent('#coolModeToast').catch(() => '');
  console.log('Pre-download EXT toast:', preDlToast?.trim() || '(none)');

  // Select HIGH and start solo race
  await page.click('.quality-btn[data-quality="HIGH"]');
  await page.waitForTimeout(400);
  await page.click('#mainNav .nav-btn[data-screen="hub"]');
  await page.waitForTimeout(400);
  await page.click('#modeCards .mode-card[data-mode="endless"]');
  await page.waitForTimeout(3500);

  // Toggle F3 on
  await page.keyboard.press('F3');
  await page.waitForTimeout(700);
  const statsHighA = await page.evaluate(() => window.__NITRO_STATS__);
  await page.screenshot({ path: path.join(OUT_DIR, 'modeA_high_before.png'), timeout: 15000 });
  console.log('Mode A HIGH stats:', JSON.stringify(statsHighA));

  // Cycle to ULTRA via Back to Garage -> Settings or pressing G once
  await page.keyboard.press('g');
  await page.waitForTimeout(1800);
  const statsUltraA = await page.evaluate(() => window.__NITRO_STATS__);
  await page.screenshot({ path: path.join(OUT_DIR, 'modeA_ultra_before.png'), timeout: 15000 });
  console.log('Mode A ULTRA stats:', JSON.stringify(statsUltraA));
  console.log('Mode A CDN requests (MUST BE 0):', cdnRequestsModeA.length);

  // === MODE B: Download HD Pack via Settings > Downloads (same-origin /cdn-local/) ===
  console.log('\n=== MODE B: Testing Settings > Downloads & EXTREME / 4K NATIVE ===');
  trackingModeA = false;
  await page.keyboard.press('q');
  await page.waitForTimeout(400);
  await page.click('#pauseGarageBtn');
  await page.waitForTimeout(800);
  await page.click('#mainNav .nav-btn[data-screen="settings"]');
  await page.waitForTimeout(600);

  // Wait for HD Pack install (full-offline or quota-aware hybrid-stream)
  console.log('Clicking #dlDownloadHdBtn...');
  const dlStart = Date.now();
  await page.click('#dlDownloadHdBtn');
  let dlDone = false;
  for (let s = 0; s < 120; s++) {
    await page.waitForTimeout(1000);
    const stateTxt = await page.textContent('#dlHdState');
    const msgTxt = await page.textContent('#dlStatusMsg');
    if (s % 5 === 0) console.log(`  [${s}s] ${stateTxt} | ${msgTxt}`);
    if (/Installed/i.test(stateTxt || '')) { dlDone = true; break; }
  }
  console.log(`Download finished=${dlDone} in ${((Date.now() - dlStart) / 1000).toFixed(1)}s`);
  await page.screenshot({ path: path.join(OUT_DIR, 'modeB_settings_installed.png'), timeout: 15000 });

  if (!dlDone) {
    throw new Error('HD Pack download did not complete within 120s!');
  }

  // Click EXTREME (NO ?hd4k=1 flag!)
  await page.click('.quality-btn[data-quality="EXTREME"]');
  await page.waitForTimeout(600);
  await page.click('#mainNav .nav-btn[data-screen="hub"]');
  await page.waitForTimeout(400);
  await page.click('#modeCards .mode-card[data-mode="endless"]');

  // Helper to cleanly return to lobby regardless of whether player is racing, paused, or wrecked
  async function returnToSettings() {
    const goGarage = async (sel) => {
      const vis = await page.locator(sel).isVisible().catch(() => false);
      if (vis) { await page.click(sel); await page.waitForTimeout(500); return true; }
      return false;
    };
    if (!(await goGarage('#backToGarageBtn')) && !(await goGarage('#pauseGarageBtn'))) {
      await page.keyboard.press('q');
      await page.waitForTimeout(400);
      if (!(await goGarage('#pauseGarageBtn'))) {
        await goGarage('#backToGarageBtn');
      }
    }
    await page.waitForSelector('#mainNav', { timeout: 10000 });
    await page.click('#mainNav .nav-btn[data-screen="settings"]');
    await page.waitForTimeout(450);
  }

  // Wait for HD world subsystems to finish streaming (restarting race if traffic hits idle car during wait)
  let hdStatus = null;
  for (let s = 0; s < 45; s++) {
    await page.waitForTimeout(1000);
    const wrecked = await page.locator('#restartRaceBtn').isVisible().catch(() => false);
    if (wrecked) { await page.click('#restartRaceBtn'); await page.waitForTimeout(400); }
    hdStatus = await page.evaluate(() => window.__NITRO_HD_WORLD__?.());
    if (s % 4 === 0) console.log(`  [HD stream ${s}s]`, JSON.stringify(hdStatus));
    if (hdStatus?.hdTreesReady && hdStatus?.hdRoadApplied && hdStatus?.hdTerrainApplied && hdStatus?.hdMountainRingActive && hdStatus?.hdHdriApplied && hdStatus?.hdTrafficSwapped >= 10) {
      break;
    }
  }
  await page.waitForTimeout(1200);
  // Ensure fresh non-wrecked frame for hero screenshot
  if (await page.locator('#restartRaceBtn').isVisible().catch(() => false)) {
    await page.click('#restartRaceBtn');
    await page.waitForTimeout(1200);
  }

  // Capture EXTREME Sunny with F3 open (also force inline style cleanly & verify computed display)
  await page.evaluate(() => {
    const el = document.getElementById('fps');
    if (el) el.style.display = 'block';
  });
  await page.waitForTimeout(1200);
  const statsExtB = await page.evaluate(() => window.__NITRO_STATS__);
  const hdStatusFinal = await page.evaluate(() => window.__NITRO_HD_WORLD__?.());
  await page.screenshot({ path: path.join(OUT_DIR, 'modeB_extreme_sunny_f3.png'), timeout: 20000 });
  console.log('Mode B EXTREME stats:', JSON.stringify(statsExtB));
  console.log('Mode B HD status:', JSON.stringify(hdStatusFinal));

  // Hide F3 for clean shots
  await page.evaluate(() => {
    const el = document.getElementById('fps');
    if (el) el.style.display = 'none';
  });
  if (await page.locator('#restartRaceBtn').isVisible().catch(() => false)) {
    await page.click('#restartRaceBtn');
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT_DIR, 'modeB_extreme_sunny_clean.png'), timeout: 20000 });

  // Drive forward ~3.0s holding W & gently weaving left to dodge traffic while capturing motion
  await page.keyboard.down('w');
  await page.keyboard.down('a');
  await page.waitForTimeout(900);
  await page.keyboard.up('a');
  await page.waitForTimeout(2100);
  await page.screenshot({ path: path.join(OUT_DIR, 'modeB_extreme_driving.png'), timeout: 20000 });
  await page.keyboard.up('w');

  // Cycle T through Sunset (1), Cloudy (2), Rain (3), Night (4), Snow (5)
  const skyShots = [
    ['modeB_extreme_sunset.png', 1],
    ['modeB_extreme_cloudy.png', 1],
    ['modeB_extreme_rain.png', 1],
    ['modeB_extreme_night.png', 1],
    ['modeB_extreme_snow.png', 1],
  ];
  for (const [fname, presses] of skyShots) {
    if (await page.locator('#restartRaceBtn').isVisible().catch(() => false)) {
      await page.click('#restartRaceBtn');
      await page.waitForTimeout(600);
    }
    for (let k = 0; k < presses; k++) await page.keyboard.press('t');
    await page.waitForTimeout(2400);
    await page.screenshot({ path: path.join(OUT_DIR, fname), timeout: 20000 });
    console.log('Captured', fname);
  }

  // Return to Sunny (press T once)
  await page.keyboard.press('t');
  await page.waitForTimeout(1800);

  // Verify switching back down to HIGH immediately restores Base Core & frees HD VRAM!
  await returnToSettings();
  await page.click('.quality-btn[data-quality="HIGH"]');
  await page.waitForTimeout(1000);
  await page.click('#mainNav .nav-btn[data-screen="hub"]');
  await page.waitForTimeout(300);
  await page.click('#modeCards .mode-card[data-mode="endless"]');
  await page.waitForTimeout(1800);
  await page.evaluate(() => { const el = document.getElementById('fps'); if (el) el.style.display = 'block'; });
  await page.waitForTimeout(600);
  const statsRollback = await page.evaluate(() => window.__NITRO_STATS__);
  console.log('Mode B Rollback -> HIGH stats:', JSON.stringify(statsRollback));
  await page.screenshot({ path: path.join(OUT_DIR, 'modeB_rollback_high.png'), timeout: 15000 });

  // Capture 3840x2160 4K NATIVE
  await page.setViewportSize({ width: 1920, height: 1080 });
  await returnToSettings();
  await page.click('.quality-btn[data-quality="ULTRA_4K"]');
  await page.waitForTimeout(600);
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.click('#mainNav .nav-btn[data-screen="hub"]');
  await page.waitForTimeout(400);
  await page.click('#modeCards .mode-card[data-mode="endless"]');
  for (let s = 0; s < 18; s++) {
    await page.waitForTimeout(800);
    const hs = await page.evaluate(() => window.__NITRO_HD_WORLD__?.());
    if (hs?.hdTreesReady && hs?.hdRoadApplied && hs?.hdTerrainApplied && hs?.hdHdriApplied) break;
  }
  await page.waitForTimeout(1200);
  if (await page.locator('#restartRaceBtn').isVisible().catch(() => false)) {
    await page.click('#restartRaceBtn');
    await page.waitForTimeout(800);
  }
  const stats4k = await page.evaluate(() => window.__NITRO_STATS__);
  console.log('Mode B 4K NATIVE stats:', JSON.stringify(stats4k));
  await page.screenshot({ path: path.join(OUT_DIR, 'modeB_4k_native.png'), timeout: 25000 });

  const report = {
    consoleErrors,
    pageErrors,
    webglWarnings,
    modeACdnRequestsCount: cdnRequestsModeA.length,
    modeBCdnRequestsCount: cdnRequestsModeB.length,
    statsHighA,
    statsUltraA,
    statsExtB,
    hdStatusFinal,
    statsRollback,
    stats4k,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'verification_report.json'), JSON.stringify(report, null, 2));
  console.log('\n=== SUMMARY ===');
  console.log('Console errors:', consoleErrors.length, consoleErrors);
  console.log('Page errors:', pageErrors.length, pageErrors);
  console.log('WebGL/CSP warnings:', webglWarnings.length, webglWarnings.slice(0, 5));
  console.log('Mode A CDN reqs:', cdnRequestsModeA.length, '(expected 0)');
  console.log('Mode B CDN reqs:', cdnRequestsModeB.length);
  console.log('Rollback hdActive:', statsRollback?.assetProof?.hdActive, 'hdVramMB:', statsRollback?.assetProof?.hdVramMB);
} finally {
  await browser.close();
}
