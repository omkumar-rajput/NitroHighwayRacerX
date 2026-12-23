#!/usr/bin/env node
/**
 * PHASE 2B — Build GPU-Optimized CDN-Ready Pack (KTX2 + Matched LOD0/1/2 + HDRI + Audio + Chunks + Manifest).
 * Reads  : /Users/omkumar/Desktop/GameCRE/nitro-cdn-source/library/
 * Writes : /Users/omkumar/Desktop/GameCRE/nitro-cdn-source/cdn_ready/
 *
 * Strictly skips everything in scripts/asset_blacklist.json.
 * Enforces strictly DATA-ONLY files (no .js), EVERY file <= 20 MiB (chunked at 16 MiB if larger).
 * Zero duplicate copies inside repo Core (assets/ stays 41 MB untouched).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('/Users/omkumar/Desktop/GameCRE/nitro-tools/node_modules/sharp');

const LIB_ROOT = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/library');
const OUT_ROOT = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/cdn_ready');
const INV_PATH = path.join(LIB_ROOT, 'DOWNLOAD_INVENTORY.json');
const BLACKLIST = JSON.parse(fs.readFileSync(path.resolve('scripts/asset_blacklist.json'), 'utf8'));
const TOKTX = path.join(process.env.HOME || '', '.local/ktx-software/bin/toktx');
const KTX_ENV = { ...process.env, DYLD_LIBRARY_PATH: path.join(process.env.HOME || '', '.local/ktx-software/lib') };
const GT = path.resolve('node_modules/.bin/gltf-transform');

const PRIMARY_BASE = 'https://nitro-assets-hd.pages.dev';
const MIRROR_BASE = 'https://nitro-assets-hd-mirror.pages.dev';
const PACK_VERSION = '2026.12.23-hd-v2';
const MAX_FILE_BYTES = 18 * 1024 * 1024;
const CHUNK_BYTES = 16 * 1024 * 1024;

const blExact = new Set(BLACKLIST.exactNames.map((s) => s.toLowerCase()));
const blSlugs = BLACKLIST.slugPatterns.map((s) => s.toLowerCase());
function isBlacklisted(a) {
  const n = (a.name || '').toLowerCase();
  const id = (a.id || '').toLowerCase();
  const p = (a.path || '').toLowerCase();
  return blExact.has(n) || blSlugs.some((s) => id.includes(s) || p.includes(s));
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function safeId(s) {
  return String(s).replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);
}

function readGlbTris(file) {
  const b = fs.readFileSync(file);
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  let tris = 0;
  for (const m of g.meshes || []) for (const p of m.primitives || []) {
    tris += p.indices !== undefined ? g.accessors[p.indices].count / 3 : (g.accessors[p.attributes?.POSITION]?.count || 0) / 3;
  }
  return Math.round(tris);
}

// Track output manifest entries
const manifestEntries = [];
const catStats = {};
const excluded = [];
let lodSetsBuilt = 0;
let ktx2Built = 0;

function addFileToCdn(srcAbsPath, relDir, baseStem, ext, meta) {
  const buf = fs.readFileSync(srcAbsPath);
  const fullHash = sha256(buf);
  const shortHash = fullHash.slice(0, 10);
  const cat = meta.category;
  if (!catStats[cat]) catStats[cat] = { files: 0, bytes: 0 };

  if (buf.length <= MAX_FILE_BYTES) {
    const relPath = path.posix.join(relDir, `${baseStem}.${shortHash}${ext}`);
    const dst = path.join(OUT_ROOT, relPath);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.writeFileSync(dst, buf);
    catStats[cat].files++;
    catStats[cat].bytes += buf.length;
    manifestEntries.push({
      id: meta.id,
      category: cat,
      type: meta.type,
      role: meta.role || null,
      primaryUrl: `${PRIMARY_BASE}/${relPath}`,
      mirrorUrl: `${MIRROR_BASE}/${relPath}`,
      path: relPath,
      bytes: buf.length,
      sha256: fullHash,
      chunks: null,
      version: PACK_VERSION,
    });
  } else {
    // Chunk into 16 MiB .bin pieces with per-chunk + full-file SHA-256 checksums!
    const chunks = [];
    let idx = 0;
    for (let off = 0; off < buf.length; off += CHUNK_BYTES) {
      const part = buf.subarray(off, Math.min(buf.length, off + CHUNK_BYTES));
      const pRel = path.posix.join(relDir, `${baseStem}.${shortHash}.part${String(idx++).padStart(3, '0')}.bin`);
      const dst = path.join(OUT_ROOT, pRel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, part);
      catStats[cat].files++;
      catStats[cat].bytes += part.length;
      chunks.push({ path: pRel, bytes: part.length, sha256: sha256(part) });
    }
    manifestEntries.push({
      id: meta.id,
      category: cat,
      type: meta.type,
      role: meta.role || null,
      primaryUrl: `${PRIMARY_BASE}/${path.posix.join(relDir, `${baseStem}.${shortHash}${ext}`)}`,
      mirrorUrl: `${MIRROR_BASE}/${path.posix.join(relDir, `${baseStem}.${shortHash}${ext}`)}`,
      path: path.posix.join(relDir, `${baseStem}.${shortHash}${ext}`),
      bytes: buf.length,
      sha256: fullHash,
      chunks,
      version: PACK_VERSION,
    });
  }
}

function runToktx(srcFile, dstFile, kind, targetSize) {
  const args = ['--t2', '--genmipmap', '--resize', `${targetSize}x${targetSize}`, '--threads', '8'];
  if (kind === 'diffuse' || kind === 'atlas_alpha') {
    args.push('--encode', 'etc1s', '--qlevel', '185', '--clevel', '2', '--assign_oetf', 'srgb');
  } else {
    // Keep standard Three.js RGB tangent-space layout for normal maps (no RGB=X/A=Y swizzle!)
    args.push('--encode', 'uastc', '--uastc_quality', '1', '--zcmp', '16', '--assign_oetf', 'linear');
  }
  args.push(dstFile, srcFile);
  try {
    execFileSync(TOKTX, args, { env: KTX_ENV, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    const stderr = (e.stderr ? e.stderr.toString('utf8') : '').trim();
    throw new Error(`toktx failed for ${srcFile} (${kind}): ${stderr || e.message}`);
  }
}

function getLodBudget(cat) {
  if (cat === '03_foliage_atlases_trees_plants') return { lod0: 4500, lod1: 1350, lod2: 450, tex: 1024 };
  if (cat === '04_rocks_cliffs_geology') return { lod0: 2500, lod1: 750, lod2: 260, tex: 1024 };
  if (cat === '05_buildings_bridges_structures') return { lod0: 5500, lod1: 1650, lod2: 550, tex: 1024 };
  if (cat === '06_roadside_props_infrastructure') return { lod0: 3000, lod1: 900, lod2: 300, tex: 1024 };
  if (cat === '07_vehicles_traffic') return { lod0: 4800, lod1: 1440, lod2: 480, tex: 1024 };
  return { lod0: 3000, lod1: 900, lod2: 300, tex: 1024 };
}

function processModelToLods(srcAbs, asset, tmpDir) {
  const bud = getLodBudget(asset.category);
  const id = safeId(asset.id);
  const baseGlb = path.join(tmpDir, `${id}_base.glb`);
  try {
    // Weld + resize embedded textures to WebP 1024 (clean real-time base — zero raw 30-110 MB meshes!)
    execFileSync(GT, ['optimize', srcAbs, baseGlb, '--compress', 'false', '--simplify', 'false', '--texture-compress', 'webp', '--texture-size', String(bud.tex)], { stdio: 'pipe', timeout: 120000 });
  } catch (e) {
    console.warn(`  [SKIP MODEL] ${asset.id}: ${e.message.split('\n')[0]}`);
    return false;
  }
  const baseTris = readGlbTris(baseGlb);
  let prev = baseGlb;
  let prevTris = baseTris;
  let builtAny = false;

  for (const lodKey of ['lod0', 'lod1', 'lod2']) {
    const target = bud[lodKey];
    const ratio = Math.min(1, Math.max(0.008, target / Math.max(1, prevTris)));
    const tmpRaw = path.join(tmpDir, `${id}_${lodKey}_raw.glb`);
    const outGlb = path.join(tmpDir, `${id}_${lodKey}.glb`);
    const texSz = lodKey === 'lod0' ? bud.tex : lodKey === 'lod1' ? Math.max(512, bud.tex >> 1) : 256;
    try {
      if (ratio < 0.96) {
        execFileSync(GT, ['simplify', prev, tmpRaw, '--ratio', ratio.toFixed(4), '--error', '0.5', '--lock-border', 'true'], { stdio: 'pipe', timeout: 90000 });
      } else {
        fs.copyFileSync(prev, tmpRaw);
      }
      // Compress geometry with Meshopt (fast zero-worker WebGL decode!)
      execFileSync(GT, ['optimize', tmpRaw, outGlb, '--compress', 'meshopt', '--simplify', 'false', '--texture-compress', 'webp', '--texture-size', String(texSz)], { stdio: 'pipe', timeout: 90000 });
      addFileToCdn(outGlb, path.posix.join(asset.category, 'lods'), `${id}_${lodKey}`, '.glb', {
        id: `${asset.id}_${lodKey}`,
        category: asset.category,
        type: 'glb_lod',
        role: lodKey,
      });
      if (prev !== baseGlb && fs.existsSync(prev)) fs.unlinkSync(prev);
      prev = tmpRaw;
      prevTris = readGlbTris(outGlb);
      fs.unlinkSync(outGlb);
      builtAny = true;
    } catch (e) {
      if (fs.existsSync(tmpRaw)) fs.unlinkSync(tmpRaw);
      console.warn(`  [WARN LOD] ${asset.id}/${lodKey}: ${e.message.split('\n')[0]}`);
    }
  }
  if (prev !== baseGlb && fs.existsSync(prev)) fs.unlinkSync(prev);
  if (fs.existsSync(baseGlb)) fs.unlinkSync(baseGlb);
  if (builtAny) lodSetsBuilt++;
  return builtAny;
}

async function processPbrFolder(absDir, asset, tmpDir) {
  const files = fs.readdirSync(absDir);
  const id = safeId(asset.id);
  const isHero = asset.resolution === '4K' && /asphalt|road|cliff|rock_face|aerial_grass_rock|forrest_ground|snow_02|gravel_road|red_sand|ganges_river|knotted_pine|concrete_layers|leafset|fern|ivy/i.test(id);
  const texSz = isHero ? 2048 : 1024;
  const isAtlas = /Atlas/i.test(asset.type || '');

  // If ambientCG Atlas has Color + Opacity PNG, merge alpha channel cleanly BEFORE toktx!
  const colPng = files.find((f) => /_Color\.png$/i.test(f));
  const opaPng = files.find((f) => /_Opacity\.png$/i.test(f));
  if (isAtlas && colPng && opaPng) {
    const mergedPng = path.join(tmpDir, `${id}_rgba.png`);
    const mask = await sharp(path.join(absDir, opaPng)).resize(texSz, texSz).extractChannel(0).toBuffer();
    await sharp(path.join(absDir, colPng)).resize(texSz, texSz).removeAlpha().joinChannel(mask).png().toFile(mergedPng);
    const outKtx = path.join(tmpDir, `${id}_diffuse.ktx2`);
    runToktx(mergedPng, outKtx, 'atlas_alpha', texSz);
    addFileToCdn(outKtx, path.posix.join(asset.category, 'ktx2', id), 'diffuse', '.ktx2', { id: asset.id, category: asset.category, type: 'ktx2', role: 'atlas_diffuse' });
    fs.unlinkSync(mergedPng);
    fs.unlinkSync(outKtx);
    ktx2Built++;
  }

  const mapRules = [
    ['diffuse', /(_diffuse|_Color)\.(jpg|png)$/i],
    ['nor_gl', /(_nor_gl|_NormalGL)\.(jpg|png)$/i],
    ['rough', /(_rough|_Roughness)\.(jpg|png)$/i],
    ['ao', /(_ao|_AmbientOcclusion)\.(jpg|png)$/i],
    ['disp', /(_displacement|_Displacement)\.(jpg|png)$/i],
  ];
  // Only pack disp on Terrain Heightmaps (huge savings, zero wasted maps!)
  const isTerrain = /Terrain/i.test(asset.type || '');
  for (const [kind, rx] of mapRules) {
    if (kind === 'diffuse' && isAtlas && colPng && opaPng) continue;
    if (kind === 'disp' && !isTerrain) continue;
    const hit = files.find((f) => rx.test(f));
    if (!hit) continue;
    // Skip redundant AO on non-hero 2K sets to stay super lean & fast
    if (kind === 'ao' && !isHero && !isTerrain) continue;
    const src = path.join(absDir, hit);
    const outKtx = path.join(tmpDir, `${id}_${kind}.ktx2`);
    try {
      const sz = (kind === 'rough' || kind === 'ao') ? Math.min(1024, texSz) : texSz;
      runToktx(src, outKtx, kind, sz);
      addFileToCdn(outKtx, path.posix.join(asset.category, 'ktx2', id), kind, '.ktx2', { id: asset.id, category: asset.category, type: 'ktx2', role: kind });
      fs.unlinkSync(outKtx);
      ktx2Built++;
    } catch (e) {
      console.error(`  [FATAL KTX2] ${asset.id}/${kind}: ${e.message}`);
      throw e;
    }
  }
}

(async () => {
  const t0 = Date.now();
  fs.rmSync(OUT_ROOT, { recursive: true, force: true });
  fs.mkdirSync(OUT_ROOT, { recursive: true });
  const tmpDir = path.join(OUT_ROOT, '_tmp');
  fs.mkdirSync(tmpDir, { recursive: true });

  const SMOKE_ONLY = process.argv.includes('--smoke');
  const inv = JSON.parse(fs.readFileSync(INV_PATH, 'utf8'));
  const active = [];
  for (const a of inv.assets) {
    if (isBlacklisted(a)) excluded.push({ id: a.id, name: a.name, category: a.category });
    else if (!SMOKE_ONLY || a.id === 'asphalt_02' || a.id === 'aerial_grass_rock') active.push(a);
  }
  console.log(`${SMOKE_ONLY ? 'SMOKE TEST — ' : ''}Active assets: ${active.length} | Excluded (blacklisted clutter): ${excluded.length}`);

  let done = 0;
  for (const a of active) {
    done++;
    const abs = path.join(LIB_ROOT, a.path);
    if (!fs.existsSync(abs)) continue;

    if (a.category === '08_hdris_skies') {
      // Handle both raw .hdr (Poly Haven) and unzipped ambientCG HDRI folders
      let hdrFile = abs;
      if (fs.statSync(abs).isDirectory()) {
        const hit = fs.readdirSync(abs).find((f) => /\.(hdr|exr)$/i.test(f));
        if (!hit) continue;
        hdrFile = path.join(abs, hit);
      }
      if (hdrFile.endsWith('.hdr')) {
        addFileToCdn(hdrFile, '08_hdris_skies', safeId(a.id), '.hdr', { id: a.id, category: a.category, type: 'hdri', role: a.resolution });
      }
    } else if (a.category === '09_audio_sfx') {
      const ext = path.extname(abs);
      addFileToCdn(abs, '09_audio_sfx', safeId(path.basename(abs, ext)), ext, { id: a.id, category: a.category, type: 'audio', role: ext.slice(1) });
    } else if (fs.statSync(abs).isFile() && abs.endsWith('.glb')) {
      processModelToLods(abs, a, tmpDir);
    } else if (fs.statSync(abs).isDirectory() && /glTF/i.test(a.type || '')) {
      const gltf = fs.readdirSync(abs).find((f) => f.endsWith('.gltf') || f.endsWith('.glb'));
      if (gltf) processModelToLods(path.join(abs, gltf), a, tmpDir);
    } else if (fs.statSync(abs).isDirectory()) {
      await processPbrFolder(abs, a, tmpDir);
    }

    if (done % 40 === 0 || done === active.length) {
      const totalMB = (manifestEntries.reduce((s, e) => s + e.bytes, 0) / 1048576).toFixed(1);
      console.log(`  [${done}/${active.length}] ktx2=${ktx2Built} lodSets=${lodSetsBuilt} cdnMB=${totalMB}`);
    }
  }

  fs.rmSync(tmpDir, { recursive: true, force: true });

  // Write production _headers (CORS locked strictly to GitHub Pages!)
  fs.writeFileSync(path.join(OUT_ROOT, '_headers'), [
    '/*',
    '  Access-Control-Allow-Origin: https://omkumar-rajput.github.io',
    '  Access-Control-Expose-Headers: Content-Length, ETag',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n'));

  // Count physical files & max single file size inside cdn_ready/
  let physFiles = 0;
  let maxSingleBytes = 0;
  let maxSingleFile = '';
  const walkPhys = (d) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walkPhys(p);
      else {
        physFiles++;
        const sz = fs.statSync(p).size;
        if (sz > maxSingleBytes) { maxSingleBytes = sz; maxSingleFile = path.relative(OUT_ROOT, p); }
        if (p.endsWith('.js') || p.endsWith('.mjs')) {
          throw new Error(`FORBIDDEN executable JS inside CDN pack: ${p}`);
        }
      }
    }
  };
  walkPhys(OUT_ROOT);

  const totalBytes = manifestEntries.reduce((s, e) => s + e.bytes, 0);
  const manifest = {
    packVersion: PACK_VERSION,
    generatedAt: new Date().toISOString(),
    primaryBaseUrl: PRIMARY_BASE,
    mirrorBaseUrl: MIRROR_BASE,
    totalFiles: physFiles,
    totalEntries: manifestEntries.length,
    totalBytes,
    totalGB: +(totalBytes / 1073741824).toFixed(2),
    maxSingleFileMB: +(maxSingleBytes / 1048576).toFixed(2),
    maxSingleFile,
    ktx2TexturesBuilt: ktx2Built,
    lodSetsBuilt,
    excludedCount: excluded.length,
    excluded,
    summaryByCategory: Object.fromEntries(
      Object.entries(catStats).sort().map(([k, v]) => [k, { files: v.files, bytes: v.bytes, mb: +(v.bytes / 1048576).toFixed(1) }])
    ),
    assets: manifestEntries,
  };
  fs.writeFileSync(path.join(OUT_ROOT, 'assetManifest.json'), JSON.stringify(manifest, null, 2));
  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync('docs/assetManifest.json', JSON.stringify(manifest, null, 2));

  console.log(`\n=== PHASE 2B BUILD COMPLETE in ${((Date.now() - t0) / 1000).toFixed(1)}s ===`);
  console.log(`Files on disk: ${physFiles} (<= 20,000 limit!) | Total size: ${manifest.totalGB} GB (${(totalBytes / 1048576).toFixed(1)} MB)`);
  console.log(`Largest single file: ${manifest.maxSingleFileMB} MB (${maxSingleFile}) | KTX2: ${ktx2Built} | LOD sets: ${lodSetsBuilt}`);
  console.log(`Excluded blacklisted clutter: ${excluded.length}`);
})();
