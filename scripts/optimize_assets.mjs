#!/usr/bin/env node
/**
 * Phase 2 — Real-Time Matched LOD Chain Generator (`LOD0` / `LOD1` / `LOD2`).
 * Reads raw Poly Haven GLTFs from ../nitro-cdn-source/hd/raw_models/
 * Welds vertices, decimates cleanly with meshoptimizer (`--lock-border false`),
 * compresses textures to WebP & geometry to Draco, and writes matched LOD0/1/2 GLBs
 * to ../nitro-cdn-source/hd/lods/ (keeping Core repo untouched & < 50 MB).
 *
 * Targets (triangles per asset):
 *   - Hero trees: LOD0 <= 6,000 | LOD1 <= 1,800 | LOD2 <= 500
 *   - Shrubs:     LOD0 <= 1,200 | LOD1 <=   500 | LOD2 <= 200
 *   - Props/Rock: LOD0 <= 2,000 | LOD1 <=   800 | LOD2 <= 300
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const RAW_ROOT = path.resolve(process.argv[2] || '../nitro-cdn-source/hd/raw_models');
const OUT_ROOT = path.resolve(process.argv[3] || '../nitro-cdn-source/hd/lods');
const GT = path.resolve('node_modules/.bin/gltf-transform');

fs.mkdirSync(OUT_ROOT, { recursive: true });

const BUDGETS = {
  fir_sapling:            { lod0: 5500, lod1: 1800, lod2: 500, tex: 1024, kind: 'tree' },
  pine_sapling_small:     { lod0: 5000, lod1: 1600, lod2: 450, tex: 1024, kind: 'tree' },
  island_tree_02:         { lod0: 6000, lod1: 1800, lod2: 500, tex: 1024, kind: 'tree' },
  searsia_lucida:         { lod0: 4800, lod1: 1500, lod2: 450, tex: 1024, kind: 'tree' },
  shrub_01:               { lod0: 1200, lod1: 450,  lod2: 180, tex: 1024, kind: 'shrub' },
  street_lamp_02:         { lod0: 2200, lod1: 900,  lod2: 350, tex: 1024, kind: 'prop' },
  concrete_road_barrier:  { lod0: 1500, lod1: 600,  lod2: 240, tex: 1024, kind: 'prop' },
  Barrel_01:              { lod0: 1400, lod1: 600,  lod2: 240, tex: 1024, kind: 'prop' },
  Barrel_02:              { lod0: 1200, lod1: 500,  lod2: 200, tex: 1024, kind: 'prop' },
  propane_tank:           { lod0: 1800, lod1: 750,  lod2: 300, tex: 1024, kind: 'prop' },
  rock_07:                { lod0: 1800, lod1: 700,  lod2: 260, tex: 1024, kind: 'rock' },
  rock_09:                { lod0: 1600, lod1: 650,  lod2: 240, tex: 1024, kind: 'rock' },
  rock_moss_set_01:       { lod0: 2000, lod1: 800,  lod2: 300, tex: 1024, kind: 'rock' },
  coastal_cliff_01:       { lod0: 2400, lod1: 950,  lod2: 350, tex: 1024, kind: 'rock' },
  old_tyre:               { lod0: 1400, lod1: 550,  lod2: 220, tex: 512,  kind: 'prop' },
  rollershutter_door:     { lod0: 1200, lod1: 500,  lod2: 220, tex: 1024, kind: 'prop' },
  fire_hydrant:           { lod0: 1800, lod1: 700,  lod2: 280, tex: 512,  kind: 'prop' },
  metal_trash_can:        { lod0: 1400, lod1: 550,  lod2: 220, tex: 512,  kind: 'prop' },
  exterior_aircon_unit:   { lod0: 1600, lod1: 650,  lod2: 260, tex: 512,  kind: 'prop' },
  modular_chainlink_fence:{ lod0: 1800, lod1: 700,  lod2: 280, tex: 1024, kind: 'prop' },
  tree_stump_01:          { lod0: 1500, lod1: 600,  lod2: 250, tex: 1024, kind: 'prop' },
};

function readGlbStats(file) {
  const b = fs.readFileSync(file);
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  let tris = 0;
  for (const m of g.meshes || []) {
    for (const p of m.primitives || []) {
      if (p.indices !== undefined) tris += g.accessors[p.indices].count / 3;
      else if (p.attributes?.POSITION !== undefined) tris += g.accessors[p.attributes.POSITION].count / 3;
    }
  }
  return { bytes: b.length, tris: Math.round(tris) };
}

function buildLodChain(name, budget) {
  const srcDir = path.join(RAW_ROOT, name);
  if (!fs.existsSync(srcDir)) return null;
  const gltf = fs.readdirSync(srcDir).find((f) => f.endsWith('.gltf') || f.endsWith('.glb'));
  if (!gltf) return null;
  const src = path.join(srcDir, gltf);
  const tmpBase = path.join(OUT_ROOT, `_${name}_welded.glb`);

  // Step 1: pack + weld + webp textures (shared base)
  execFileSync(GT, ['optimize', src, tmpBase, '--compress', 'false', '--simplify', 'false', '--texture-compress', 'webp', '--texture-size', String(budget.tex)], { stdio: 'pipe' });
  const baseStats = readGlbStats(tmpBase);
  const report = { name, baseTris: baseStats.tris, lods: {} };

  let prevSrc = tmpBase;
  let prevTris = baseStats.tris;
  for (const lodKey of ['lod0', 'lod1', 'lod2']) {
    const targetTris = budget[lodKey];
    const ratio = Math.min(1, Math.max(0.004, targetTris / Math.max(1, prevTris)));
    const outFile = path.join(OUT_ROOT, `${name}_${lodKey}.glb`);
    const tmpNext = path.join(OUT_ROOT, `_${name}_${lodKey}_raw.glb`);
    const texSize = lodKey === 'lod0' ? budget.tex : lodKey === 'lod1' ? Math.max(512, budget.tex >> 1) : 256;
    if (ratio < 0.98) {
      execFileSync(GT, ['simplify', prevSrc, tmpNext, '--ratio', ratio.toFixed(4), '--error', '1.0', '--lock-border', 'false'], { stdio: 'pipe' });
    } else {
      fs.copyFileSync(prevSrc, tmpNext);
    }
    execFileSync(GT, ['optimize', tmpNext, outFile, '--compress', 'draco', '--simplify', 'false', '--texture-compress', 'webp', '--texture-size', String(texSize)], { stdio: 'pipe' });
    const st = readGlbStats(outFile);
    report.lods[lodKey] = { kb: Math.round(st.bytes / 1024), tris: st.tris };
    if (prevSrc !== tmpBase && fs.existsSync(prevSrc)) fs.unlinkSync(prevSrc);
    prevSrc = tmpNext;
    prevTris = st.tris;
  }
  if (prevSrc !== tmpBase && fs.existsSync(prevSrc)) fs.unlinkSync(prevSrc);

  fs.unlinkSync(tmpBase);
  console.log(
    `${name.padEnd(24)} base=${String(baseStats.tris).padStart(7)} -> ` +
    `LOD0:${report.lods.lod0.tris}t/${report.lods.lod0.kb}KB  ` +
    `LOD1:${report.lods.lod1.tris}t/${report.lods.lod1.kb}KB  ` +
    `LOD2:${report.lods.lod2.tris}t/${report.lods.lod2.kb}KB`
  );
  return report;
}

const manifest = [];
for (const [name, budget] of Object.entries(BUDGETS)) {
  try {
    const r = buildLodChain(name, budget);
    if (r) manifest.push(r);
  } catch (e) {
    console.warn(`ERR ${name}: ${e.message.split('\n')[0]}`);
  }
}
fs.writeFileSync(path.join(OUT_ROOT, 'lod_manifest.json'), JSON.stringify({ generatedAt: new Date().toISOString(), assets: manifest }, null, 2));
console.log(`Built matched LOD0/1/2 chains for ${manifest.length} assets in ${OUT_ROOT}`);
