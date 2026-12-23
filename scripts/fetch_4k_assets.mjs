#!/usr/bin/env node
/**
 * Phase 1 — Repeatable 4K/8K CC0 Asset Acquisition Pipeline
 * Downloads genuine CC0 1.0 PBR texture sets, sky HDRIs, and 3D models from
 * Poly Haven API and ambientCG API v2 into /Users/omkumar/Desktop/GameCRE/nitro-cdn-source/
 * (outside the git repo so Core stays < 50 MB).
 *
 * Usage:
 *   node scripts/fetch_4k_assets.mjs [--tiers=std,hd,ultra] [--out=../nitro-cdn-source]
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const UA = 'NitroHighwayRacerX/1.0 (https://github.com/omkumar-rajput/NitroHighwayRacerX; web racing game)';
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v = 'true'] = a.replace(/^--/, '').split('=');
    return [k, v];
  })
);
const OUT_ROOT = path.resolve(args.out || '../nitro-cdn-source');
const TIERS = new Set((args.tiers || 'hd').split(',').map((s) => s.trim()));

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function downloadFile(url, dest) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 1000) {
    return { bytes: fs.statSync(dest).size, skipped: true };
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(dest, buf);
  return { bytes: buf.length, skipped: false };
}

const POLY_TEXTURES = [
  'asphalt_04',
  'aerial_grass_rock',
  'rock_face_03',
  'forrest_ground_01',
  'bark_brown_02',
  'concrete_layers',
  'gravel_road',
  'rusty_metal_02',
  'snow_02',
  'red_sand',
  'corrugated_iron',
  'planks_brown_10',
];

const POLY_HDRIS = [
  { id: 'kloofendal_48d_partly_cloudy_puresky', slot: 'sunny' },
  { id: 'industrial_sunset_puresky', slot: 'sunset' },
  { id: 'kloofendal_28d_misty_puresky', slot: 'snow' },
  { id: 'overcast_soil_puresky', slot: 'cloudy' },
  { id: 'autumn_field_puresky', slot: 'autumn' },
  { id: 'belfast_sunset_puresky', slot: 'dusk' },
];

// Upgrade prop scans to 2K raw (stop downloading 1K glTFs!)
const POLY_MODELS_2K = [
  ['street_lamp_02', '2k'],
  ['concrete_road_barrier', '2k'],
  ['Barrel_01', '2k'],
  ['Barrel_02', '2k'],
  ['propane_tank', '2k'],
  ['old_tyre', '2k'],
  ['rollershutter_door', '2k'],
  ['fire_hydrant', '2k'],
  ['metal_trash_can', '2k'],
  ['exterior_aircon_unit', '2k'],
  ['modular_chainlink_fence', '2k'],
  ['rock_07', '2k'],
  ['rock_09', '2k'],
  ['rock_moss_set_01', '2k'],
  ['coastal_cliff_01', '2k'],
  ['tree_stump_01', '2k'],
  ['fir_sapling', '2k'],
  ['island_tree_02', '2k'],
  ['searsia_lucida', '2k'],
  ['shrub_01', '2k'],
];

const AMBIENT_QUERIES = [
  { q: 'asphalt', tag: 'asphalt' },
  { q: 'gravel', tag: 'gravel' },
  { q: 'galvanized metal', tag: 'metal_galv' },
  { q: 'autumn leaves', tag: 'autumn_litter' },
  { q: 'snow', tag: 'snow_fresh' },
  { q: 'roof shingles', tag: 'roof_shingles' },
  { q: 'red rock', tag: 'canyon_rock' },
];

async function runPolyHavenTier(tierName, texRes, hdrRes, includeModels = false, includeUltraOnly = false) {
  const tierDir = path.join(OUT_ROOT, tierName);
  fs.mkdirSync(tierDir, { recursive: true });
  const credits = [];
  let bytes = 0;

  const texList = includeUltraOnly ? POLY_TEXTURES.slice(0, 4) : POLY_TEXTURES;
  for (const tid of texList) {
    try {
      const [info, files] = await Promise.all([
        fetchJson(`https://api.polyhaven.com/info/${tid}`),
        fetchJson(`https://api.polyhaven.com/files/${tid}`),
      ]);
      const tDir = path.join(tierDir, 'pbr', tid);
      for (const mapName of ['Diffuse', 'nor_gl', 'Rough', 'AO']) {
        const entry = files?.[mapName]?.[texRes];
        if (!entry) continue;
        const fmt = entry.jpg ? 'jpg' : entry.png ? 'png' : null;
        if (!fmt) continue;
        const dest = path.join(tDir, `${tid}_${texRes}_${mapName.toLowerCase()}.${fmt}`);
        const r = await downloadFile(entry[fmt].url, dest);
        bytes += r.bytes;
        console.log(`[${tierName}] ${r.skipped ? 'SKIP' : 'OK  '} ${path.basename(dest)} (${(r.bytes / 1048576).toFixed(1)} MB)`);
      }
      credits.push({ source: 'Poly Haven', id: tid, res: texRes, license: 'CC0 1.0', authors: info.authors, url: `https://polyhaven.com/a/${tid}` });
    } catch (e) {
      console.warn(`[${tierName}] WARN texture ${tid}: ${e.message}`);
    }
  }

  const hdrList = includeUltraOnly ? POLY_HDRIS.slice(0, 3) : POLY_HDRIS;
  for (const h of hdrList) {
    try {
      const [info, files] = await Promise.all([
        fetchJson(`https://api.polyhaven.com/info/${h.id}`),
        fetchJson(`https://api.polyhaven.com/files/${h.id}`),
      ]);
      const entry = files?.hdri?.[hdrRes]?.hdr;
      if (!entry) continue;
      const dest = path.join(tierDir, 'hdr', `${h.id}_${hdrRes}.hdr`);
      const r = await downloadFile(entry.url, dest);
      bytes += r.bytes;
      console.log(`[${tierName}] ${r.skipped ? 'SKIP' : 'OK  '} ${path.basename(dest)} (${(r.bytes / 1048576).toFixed(1)} MB)`);
      credits.push({ source: 'Poly Haven', id: h.id, slot: h.slot, res: hdrRes, license: 'CC0 1.0', authors: info.authors, url: `https://polyhaven.com/a/${h.id}` });
    } catch (e) {
      console.warn(`[${tierName}] WARN hdri ${h.id}: ${e.message}`);
    }
  }

  if (includeModels) {
    for (const [mid, mres] of POLY_MODELS_2K) {
      try {
        const [info, files] = await Promise.all([
          fetchJson(`https://api.polyhaven.com/info/${mid}`),
          fetchJson(`https://api.polyhaven.com/files/${mid}`),
        ]);
        const entry = files?.gltf?.[mres]?.gltf;
        if (!entry) continue;
        const mDir = path.join(tierDir, 'raw_models', mid);
        const mainDest = path.join(mDir, path.basename(entry.url));
        const rMain = await downloadFile(entry.url, mainDest);
        let mBytes = rMain.bytes;
        for (const [rel, inc] of Object.entries(entry.include || {})) {
          const ri = await downloadFile(inc.url, path.join(mDir, rel));
          mBytes += ri.bytes;
        }
        bytes += mBytes;
        console.log(`[${tierName}] MODEL ${mid} (${mres}): ${(mBytes / 1048576).toFixed(1)} MB`);
        credits.push({ source: 'Poly Haven', id: mid, res: mres, license: 'CC0 1.0', authors: info.authors, url: `https://polyhaven.com/a/${mid}` });
      } catch (e) {
        console.warn(`[${tierName}] WARN model ${mid}: ${e.message}`);
      }
    }
  }

  fs.writeFileSync(path.join(tierDir, 'credits_polyhaven.json'), JSON.stringify(credits, null, 2));
  console.log(`[${tierName}] Poly Haven total: ${(bytes / 1048576).toFixed(1)} MB`);
  return credits;
}

async function runAmbientCG(tierName, zipRes = '4K-JPG') {
  const tierDir = path.join(OUT_ROOT, tierName, 'ambientcg');
  fs.mkdirSync(tierDir, { recursive: true });
  const credits = [];
  let bytes = 0;

  for (const aq of AMBIENT_QUERIES) {
    try {
      const data = await fetchJson(
        `https://ambientcg.com/api/v2/full_json?q=${encodeURIComponent(aq.q)}&type=Material&limit=1&include=downloadData`
      );
      const asset = data?.foundAssets?.[0];
      if (!asset) continue;
      const zips = asset?.downloadFolders?.default?.downloadFiletypeCategories?.zip?.downloads || [];
      const pick = zips.find((z) => z.attribute === zipRes);
      if (!pick) continue;
      const zipDest = path.join(tierDir, `${aq.tag}_${asset.assetId}_${zipRes}.zip`);
      const r = await downloadFile(pick.fullDownloadPath, zipDest);
      bytes += r.bytes;
      const outDir = path.join(tierDir, `${aq.tag}_${asset.assetId}`);
      if (!fs.existsSync(outDir)) {
        fs.mkdirSync(outDir, { recursive: true });
        execFileSync('unzip', ['-oq', zipDest, '-d', outDir]);
      }
      console.log(`[ambientCG/${tierName}] ${r.skipped ? 'SKIP' : 'OK  '} ${asset.assetId} ${zipRes} (${(r.bytes / 1048576).toFixed(1)} MB)`);
      credits.push({ source: 'ambientCG', id: asset.assetId, tag: aq.tag, res: zipRes, license: 'CC0 1.0', url: `https://ambientcg.com/view?id=${asset.assetId}` });
    } catch (e) {
      console.warn(`[ambientCG/${tierName}] WARN ${aq.q}: ${e.message}`);
    }
  }
  fs.writeFileSync(path.join(tierDir, 'credits_ambientcg.json'), JSON.stringify(credits, null, 2));
  console.log(`[ambientCG/${tierName}] total: ${(bytes / 1048576).toFixed(1)} MB`);
  return credits;
}

(async () => {
  if (TIERS.has('std')) await runPolyHavenTier('std', '2k', '2k', false, false);
  if (TIERS.has('hd')) {
    await runPolyHavenTier('hd', '4k', '4k', true, false);
    await runAmbientCG('hd', '4K-JPG');
  }
  if (TIERS.has('ultra')) {
    await runPolyHavenTier('ultra', '8k', '8k', false, true);
  }
  console.log('Fetch pipeline complete:', OUT_ROOT);
})();
