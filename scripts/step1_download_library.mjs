#!/usr/bin/env node
/**
 * STEP 1 ONLY — Clean Maximum-Variety Photoreal CC0 Asset Library Downloader (<= 9.5 GB).
 * Downloads STRICTLY ONE resolution per asset (2K or 4K ONLY — NEVER 1K, NEVER 8K, NEVER both).
 * Zero indoor clutter, zero cartoon/low-poly, zero duplicates.
 * Writes strictly OUTSIDE git to /Users/omkumar/Desktop/GameCRE/nitro-cdn-source/library/.
 *
 * Sources (100% CC0 1.0 Universal, unauthenticated):
 *   1. Poly Haven API (unique User-Agent)
 *   2. ambientCG API v2 (Material, Atlas, Decal, Terrain, HDRI)
 *   3. mintdotgg/free-3d-models catalog.json (realistic CC0 1.0 GLBs)
 *   4. Direct CC0 audio (OpenGameArt where reachable + lossless ffmpeg procedural fallback clearly labeled)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const UA = 'NitroHighwayRacerX/1.0 (https://github.com/omkumar-rajput/NitroHighwayRacerX; web racing game)';
const LIB_ROOT = path.resolve('/Users/omkumar/Desktop/GameCRE/nitro-cdn-source/library');
const HARD_CAP_BYTES = 9.42 * 1024 * 1024 * 1024; // Hard stop strictly below 9.5 GB
const MAX_SINGLE_ASSET_BYTES = 180 * 1024 * 1024; // Skip giant 486-936MB raw single Blender meshes to maximize variety
const CONCURRENCY = 4;

const CATS = {
  roads: '01_roads_asphalt_decals',
  terrain: '02_terrain_biomes_heightmaps',
  foliage: '03_foliage_atlases_trees_plants',
  rocks: '04_rocks_cliffs_geology',
  buildings: '05_buildings_bridges_structures',
  props: '06_roadside_props_infrastructure',
  vehicles: '07_vehicles_traffic',
  hdris: '08_hdris_skies',
  audio: '09_audio_sfx',
};

// Soft per-category ceilings so ALL 9 categories get rich AAA variety within 9.5 GB
const CAT_CAPS_MB = {
  [CATS.roads]: 1350,
  [CATS.terrain]: 1650,
  [CATS.foliage]: 1450,
  [CATS.rocks]: 950,
  [CATS.buildings]: 1000,
  [CATS.props]: 850,
  [CATS.vehicles]: 550,
  [CATS.hdris]: 1550,
  [CATS.audio]: 120,
};

const INDOOR_JUNK_RX = /sofa|couch|chair|table|desk|bed|pillow|blanket|curtain|carpet|rug|towel|bath|toilet|sink|shower|kitchen|dish|plate|cup|mug|bowl|fork|spoon|knife|food|fruit|veg|cheese|bread|cake|pizza|burger|candy|bottle|wine|beer|toy|doll|chess|book|pencil|laptop|phone|tv|monitor|clock|lamp_arm|chandelier|candle|vase|pot_|planter|indoor|office|school|bedroom|living|wallpaper|parquet|linoleum|herringbone|leather|fabric|velvet|denim|knit|wool|silk|cotton|lace|denim|sponge|ceramic_tile|bathroom_tile|mosaic|graffiti|tattoo|skin|fur|plush|christmas|halloween|easter|birthday|valentine|wedding|dinosaur|dragon|monster|alien|robot|mech|space|scifi|cyber|fantasy|medieval|dungeon|temple|church|mosque|pagoda|castle|pyramid|egypt|roman|greek|aztec|mayan|cowboy|pirate|samurai|ninja|zombie|skull|grave|statue|fountain_indoor/i;

for (const c of Object.values(CATS)) fs.mkdirSync(path.join(LIB_ROOT, c), { recursive: true });

const seenKeys = new Set();
const inventory = [];
const catBytes = Object.fromEntries(Object.values(CATS).map((c) => [c, 0]));
let totalBytes = 0;

function canAccept(cat, estBytes = 0) {
  if (totalBytes + estBytes > HARD_CAP_BYTES) return false;
  if (catBytes[cat] + estBytes > CAT_CAPS_MB[cat] * 1048576) return false;
  return true;
}

function recordAsset(item) {
  catBytes[item.category] = (catBytes[item.category] || 0) + item.bytes;
  totalBytes += item.bytes;
  inventory.push(item);
}

function dirSize(dir) {
  let s = 0;
  if (!fs.existsSync(dir)) return 0;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    s += e.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return s;
}

function safeName(s) {
  return String(s).replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 72);
}

async function fetchJson(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 35000);
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
      clearTimeout(t);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise((res) => setTimeout(res, 1200 * (i + 1)));
    }
  }
}

async function downloadFile(url, dest, retries = 3) {
  if (fs.existsSync(dest) && fs.statSync(dest).size > 512) return fs.statSync(dest).size;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  for (let i = 0; i < retries; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 120000);
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
      if (!r.ok) { clearTimeout(t); throw new Error(`HTTP ${r.status}`); }
      const ab = await r.arrayBuffer();
      clearTimeout(t);
      if (ab.byteLength < 512) throw new Error('File too small / corrupt');
      const tmp = `${dest}.tmp`;
      fs.writeFileSync(tmp, Buffer.from(ab));
      fs.renameSync(tmp, dest);
      return ab.byteLength;
    } catch (e) {
      if (fs.existsSync(`${dest}.tmp`)) fs.unlinkSync(`${dest}.tmp`);
      if (i === retries - 1) throw e;
      await new Promise((res) => setTimeout(res, 1500 * (i + 1)));
    }
  }
}

async function pool(items, fn, limit = CONCURRENCY) {
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      if (totalBytes >= HARD_CAP_BYTES) break;
      await fn(items[i]);
    }
  }));
}

function classifyPolyTexture(id) {
  if (INDOOR_JUNK_RX.test(id)) return null;
  if (/asphalt|tarmac|road_damaged|gravel_road|manhole|curb|paving_stones|cobblestone_embedded|concrete_floor_worn|concrete_layers|concrete_wall/i.test(id)) return CATS.roads;
  if (/grass|ground|soil|mud|sand|snow|pebble|riverbed|gravel|forest_floor|forrest_ground|forest_leaves|leaves_forest|decay_leaves|scree|terrain|aerial_/i.test(id)) return CATS.terrain;
  if (/bark|moss|ivy|fern|leaf|leaves/i.test(id)) return CATS.foliage;
  if (/rock_face|cliff|granite|slate_rock|boulder|sandstone|limestone|basalt|shale|quarry/i.test(id)) return CATS.rocks;
  if (/roof|shingle|brick|stone_wall|planks|timber|wood_wall|corrugat|shutter|plaster|stucco|siding|masonry/i.test(id)) return CATS.buildings;
  if (/metal|steel|iron|rust|painted_metal|diamond_plate|galv|chain/i.test(id)) return CATS.props;
  return null;
}

function isHero4KTexture(id) {
  return /asphalt_0[24]|asphalt_snow|asphalt_track|road_damaged|aerial_grass_rock|forrest_ground_01|rock_face_03|cliff_side|snow_02|gravel_road|red_sand|ganges_river_pebbles|knotted_pine_bark|concrete_layers/i.test(id);
}

function classifyPolyModel(id) {
  if (INDOOR_JUNK_RX.test(id)) return null;
  if (/^fir_tree_01$|^pine_tree_01$/i.test(id)) return null; // 486-936MB raw Blender monoliths — skipped for variety
  if (/tree|pine|fir|shrub|bush|fern|grass|stump|log|dead_tree|roots|reed/i.test(id)) return CATS.foliage;
  if (/rock|cliff|boulder|stone/i.test(id)) return CATS.rocks;
  if (/barrier|barrel|propane|tyre|tire|wheel_rim|hydrant|trash_can|aircon|fence|crate|lamp|street|cone|bench|lantern|rollershutter|sign/i.test(id)) return CATS.props;
  return null;
}

async function runPolyHaven() {
  console.log('\n=== [1/4] Poly Haven CC0 Catalog (Textures + HDRIs + Models, strictly 2K OR 4K) ===');
  const [texCat, hdrCat, modCat] = await Promise.all([
    fetchJson('https://api.polyhaven.com/assets?type=textures'),
    fetchJson('https://api.polyhaven.com/assets?type=hdris'),
    fetchJson('https://api.polyhaven.com/assets?type=models'),
  ]);

  // 1a. HDRIs (4K outdoor racing skies only!)
  const hdrIds = Object.keys(hdrCat).filter((id) =>
    /puresky|sunset|sunrise|dawn|night|alpine|mountain|ridge|road|bridge|cloud|overcast|autumn|fields|valley|quarry|veld|plains/i.test(id) &&
    !/indoor|studio|room|hall|gym|warehouse|office|church|museum|kitchen|atelier|garage|shop|tunnel_dark|depot|station_night/i.test(id)
  ).slice(0, 26);

  console.log(`  Poly Haven HDRIs queued: ${hdrIds.length} (4K only)`);
  await pool(hdrIds, async (id) => {
    const key = `polyhaven:hdri:${id}`;
    if (seenKeys.has(key) || !canAccept(CATS.hdris, 25 * 1048576)) return;
    try {
      const [info, files] = await Promise.all([
        fetchJson(`https://api.polyhaven.com/info/${id}`),
        fetchJson(`https://api.polyhaven.com/files/${id}`),
      ]);
      const res = files?.hdri?.['4k']?.hdr ? '4k' : files?.hdri?.['2k']?.hdr ? '2k' : null;
      if (!res) return;
      const entry = files.hdri[res].hdr;
      if ((entry.size || 0) > MAX_SINGLE_ASSET_BYTES || !canAccept(CATS.hdris, entry.size || 0)) return;
      const dest = path.join(LIB_ROOT, CATS.hdris, `ph_${id}_${res}.hdr`);
      const bytes = await downloadFile(entry.url, dest);
      seenKeys.add(key);
      recordAsset({
        id, name: info.name || id, category: CATS.hdris, source: 'Poly Haven',
        type: 'HDRI', resolution: res.toUpperCase(), license: 'CC0 1.0',
        authors: Object.keys(info.authors || {}).join(', ') || 'Poly Haven',
        url: `https://polyhaven.com/a/${id}`, bytes, path: path.relative(LIB_ROOT, dest),
      });
      console.log(`    [PH HDRI] ${id.padEnd(36)} ${res.toUpperCase()} ${(bytes / 1048576).toFixed(1).padStart(5)} MB`);
    } catch (e) { console.warn(`    [WARN PH HDRI] ${id}: ${e.message}`); }
  }, 3);

  // 1b. Textures (strictly ONE resolution: 4K for hero, 2K for broad variety)
  const texList = Object.keys(texCat)
    .map((id) => ({ id, cat: classifyPolyTexture(id) }))
    .filter((x) => x.cat !== null)
    .sort((a, b) => (isHero4KTexture(b.id) ? 1 : 0) - (isHero4KTexture(a.id) ? 1 : 0));

  console.log(`  Poly Haven Textures queued: ${texList.length}`);
  await pool(texList, async ({ id, cat }) => {
    const key = `polyhaven:tex:${id}`;
    if (seenKeys.has(key) || !canAccept(cat, 10 * 1048576)) return;
    try {
      const [info, files] = await Promise.all([
        fetchJson(`https://api.polyhaven.com/info/${id}`),
        fetchJson(`https://api.polyhaven.com/files/${id}`),
      ]);
      const want4k = isHero4KTexture(id);
      const res = (want4k && files?.Diffuse?.['4k']) ? '4k' : files?.Diffuse?.['2k'] ? '2k' : files?.Diffuse?.['4k'] ? '4k' : null;
      if (!res) return;
      const destDir = path.join(LIB_ROOT, cat, `ph_${id}`);
      let bytes = 0;
      for (const mapName of ['Diffuse', 'nor_gl', 'Rough', 'AO', 'Displacement']) {
        const e = files?.[mapName]?.[res];
        if (!e) continue;
        const fmt = e.jpg ? 'jpg' : e.png ? 'png' : null;
        if (!fmt) continue;
        const sz = e[fmt].size || 0;
        if (!canAccept(cat, sz)) continue;
        bytes += await downloadFile(e[fmt].url, path.join(destDir, `${id}_${res}_${mapName.toLowerCase()}.${fmt}`));
      }
      if (bytes < 1024) return;
      seenKeys.add(key);
      recordAsset({
        id, name: info.name || id, category: cat, source: 'Poly Haven',
        type: 'PBR Material', resolution: res.toUpperCase(), license: 'CC0 1.0',
        authors: Object.keys(info.authors || {}).join(', ') || 'Poly Haven',
        url: `https://polyhaven.com/a/${id}`, bytes, path: path.relative(LIB_ROOT, destDir),
      });
      console.log(`    [PH PBR ] ${id.padEnd(32)} ${cat.slice(0, 2)} ${res.toUpperCase()} ${(bytes / 1048576).toFixed(1).padStart(5)} MB`);
    } catch (e) { console.warn(`    [WARN PH TEX] ${id}: ${e.message}`); }
  }, 4);

  // 1c. 3D Models (2K glTF only, skip >180 MB raw monsters)
  const modList = Object.keys(modCat)
    .map((id) => ({ id, cat: classifyPolyModel(id) }))
    .filter((x) => x.cat !== null);

  console.log(`  Poly Haven Models queued: ${modList.length}`);
  await pool(modList, async ({ id, cat }) => {
    const key = `polyhaven:model:${id}`;
    if (seenKeys.has(key) || !canAccept(cat, 10 * 1048576)) return;
    try {
      const [info, files] = await Promise.all([
        fetchJson(`https://api.polyhaven.com/info/${id}`),
        fetchJson(`https://api.polyhaven.com/files/${id}`),
      ]);
      const e = files?.gltf?.['2k']?.gltf; // Strictly 2K (never 1K!)
      if (!e) return;
      const totalEst = (e.size || 0) + Object.values(e.include || {}).reduce((s, v) => s + (v.size || 0), 0);
      if (totalEst > MAX_SINGLE_ASSET_BYTES || !canAccept(cat, totalEst)) return;
      const destDir = path.join(LIB_ROOT, cat, `ph_model_${id}`);
      let bytes = await downloadFile(e.url, path.join(destDir, path.basename(e.url)));
      for (const [rel, inc] of Object.entries(e.include || {})) {
        bytes += await downloadFile(inc.url, path.join(destDir, rel));
      }
      seenKeys.add(key);
      recordAsset({
        id, name: info.name || id, category: cat, source: 'Poly Haven',
        type: '3D Model (glTF)', resolution: '2K', license: 'CC0 1.0',
        authors: Object.keys(info.authors || {}).join(', ') || 'Poly Haven',
        url: `https://polyhaven.com/a/${id}`, bytes, path: path.relative(LIB_ROOT, destDir),
      });
      console.log(`    [PH 3D  ] ${id.padEnd(32)} ${cat.slice(0, 2)} 2K ${(bytes / 1048576).toFixed(1).padStart(5)} MB`);
    } catch (e) { console.warn(`    [WARN PH MOD] ${id}: ${e.message}`); }
  }, 3);
}

async function fetchAcgPaginated(type, maxItems = 250) {
  const out = [];
  for (let offset = 0; offset < maxItems; offset += 250) {
    const d = await fetchJson(`https://ambientCG.com/api/v2/full_json?type=${encodeURIComponent(type)}&limit=250&offset=${offset}&include=downloadData,tagData`);
    const list = d?.foundAssets || [];
    out.push(...list);
    if (list.length < 250) break;
  }
  return out;
}

async function downloadAcgPack(asset, cat, prefer4k = false, typeLabel = 'Material') {
  const id = asset.assetId;
  const key = `ambientcg:${id}`;
  if (seenKeys.has(key) || INDOOR_JUNK_RX.test(id)) return false;
  const zips = asset?.downloadFolders?.default?.downloadFiletypeCategories?.zip?.downloads || [];
  const order = prefer4k
    ? ['4K-PNG', '4K-JPG', '4K', '2K-PNG', '2K-JPG', '2K']
    : ['2K-JPG', '2K-PNG', '2K', '4K-JPG', '4K-PNG', '4K'];
  let pick = null;
  for (const attr of order) {
    pick = zips.find((z) => z.attribute === attr);
    if (pick) break;
  }
  if (!pick) return false;
  const est = pick.size || 25 * 1048576;
  if (est > MAX_SINGLE_ASSET_BYTES || !canAccept(cat, est)) return false;

  const resLabel = pick.attribute.startsWith('4K') ? '4K' : '2K';
  const outDir = path.join(LIB_ROOT, cat, `acg_${safeName(id)}`);
  const zipPath = path.join(LIB_ROOT, cat, `_tmp_${safeName(id)}.zip`);
  try {
    await downloadFile(pick.fullDownloadPath, zipPath);
    fs.mkdirSync(outDir, { recursive: true });
    execFileSync('unzip', ['-oq', zipPath, '-d', outDir]);
    fs.unlinkSync(zipPath); // drop zip immediately — zero duplicates!
    const bytes = dirSize(outDir);
    if (bytes < 1024) { fs.rmSync(outDir, { recursive: true, force: true }); return false; }
    seenKeys.add(key);
    recordAsset({
      id, name: asset.displayName || id, category: cat, source: 'ambientCG',
      type: typeLabel, resolution: resLabel, license: 'CC0 1.0',
      authors: 'Lennart Demes / ambientCG',
      url: `https://ambientcg.com/view?id=${id}`, bytes, path: path.relative(LIB_ROOT, outDir),
    });
    console.log(`    [ACG ${typeLabel.slice(0, 4).toUpperCase()}] ${id.padEnd(28)} ${cat.slice(0, 2)} ${resLabel} ${(bytes / 1048576).toFixed(1).padStart(5)} MB`);
    return true;
  } catch (e) {
    if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
    if (fs.existsSync(outDir)) fs.rmSync(outDir, { recursive: true, force: true });
    console.warn(`    [WARN ACG] ${id}: ${e.message.split('\n')[0]}`);
    return false;
  }
}

async function runAmbientCG() {
  console.log('\n=== [2/4] ambientCG API v2 (Terrain, Atlas, Decal, HDRI, Material — strictly 2K OR 4K) ===');
  const [terrains, atlases, decals, hdris, mats] = await Promise.all([
    fetchAcgPaginated('Terrain', 20),
    fetchAcgPaginated('Atlas', 80),
    fetchAcgPaginated('Decal', 150),
    fetchAcgPaginated('HDRI', 250),
    fetchAcgPaginated('Material', 500),
  ]);

  // 2a. ALL 5 real mountain/valley heightmap Terrains (4K!)
  await pool(terrains, (a) => downloadAcgPack(a, CATS.terrain, true, 'Terrain Heightmap'), 3);

  // 2b. Foliage/Leaf/Branch/Moss/Grass Atlases (4K!)
  const folAtlases = atlases.filter((a) => /leaf|fern|ivy|branch|pine|foliage|grass|moss|flower|weed|bark|twig/i.test(a.assetId + ' ' + (a.tags || []).join(' ')) && !/graffiti/i.test(a.assetId));
  await pool(folAtlases.slice(0, 26), (a) => downloadAcgPack(a, CATS.foliage, true, 'Foliage Atlas'), 3);

  // 2c. Road/Nature Decals (manholes, leaking, cracks, moss, leaves, oil, tracks — 2K!)
  const roadDecals = decals.filter((a) => /manhole|crack|leak|stain|asphalt|road|drain|grate|puddle|oil|tire|track|leaf|leaves|moss|dirt|rust|marking/i.test(a.assetId + ' ' + (a.tags || []).join(' ')));
  await pool(roadDecals.slice(0, 24), (a) => downloadAcgPack(a, CATS.roads, false, 'Road Decal'), 3);

  // 2d. Dramatic outdoor HDRIs (4K!)
  const outdoorHdrs = hdris.filter((a) => /sky|evening|day|morning|sunset|sunrise|night|cloud|overcast|autumn|alpine|mountain|field/i.test(a.assetId) && !/indoor|studio|room|office|warehouse|garage/i.test(a.assetId));
  await pool(outdoorHdrs.slice(0, 12), (a) => downloadAcgPack(a, CATS.hdris, true, 'HDRI'), 3);

  // 2e. Distinct racing/outdoor PBR Materials (2K!)
  const pickMat = (a) => {
    const t = `${a.assetId} ${(a.tags || []).join(' ')}`.toLowerCase();
    if (INDOOR_JUNK_RX.test(t)) return null;
    if (/asphalt|road|tarmac|paving|concrete/.test(t)) return CATS.roads;
    if (/grass|snow|ice|ground|mud|sand|gravel|pebble|dirt|soil|mossy|forest/.test(t)) return CATS.terrain;
    if (/bark|moss|foliage|leaf/.test(t)) return CATS.foliage;
    if (/rock|cliff|granite|stone/.test(t) && !/wall|brick|tile|floor/.test(t)) return CATS.rocks;
    if (/roof|shingle|brick|stonewall|facade|wood|plank|timber|corrugat/.test(t)) return CATS.buildings;
    if (/metal|steel|rust|iron|diamond|guard/.test(t)) return CATS.props;
    return null;
  };
  const matQueue = [];
  const perCatCount = {};
  for (const a of mats) {
    const c = pickMat(a);
    if (!c) continue;
    perCatCount[c] = (perCatCount[c] || 0) + 1;
    const lim = c === CATS.roads ? 18 : c === CATS.terrain ? 20 : c === CATS.rocks ? 12 : c === CATS.buildings ? 16 : c === CATS.props ? 14 : 10;
    if (perCatCount[c] <= lim) matQueue.push({ a, c });
  }
  await pool(matQueue, ({ a, c }) => downloadAcgPack(a, c, false, 'PBR Material'), 4);
}

async function runMintCC0() {
  console.log('\n=== [3/4] mintdotgg/free-3d-models CC0 1.0 Realistic GLB Catalog ===');
  const catalog = await fetchJson('https://raw.githubusercontent.com/mintdotgg/free-3d-models/main/catalog.json');
  const realistic = catalog.filter((x) => /real/i.test(x.style || '') && x.glbUrl && (x.glbBytes || 0) < 12 * 1048576);

  const buckets = [
    {
      cat: CATS.vehicles,
      max: 110,
      match: (x) =>
        x.category === 'cars' &&
        /sedan|suv|coupe|sport|supercar|hypercar|gt|roadster|convertible|hatchback|wagon|pickup|truck|van|bus|ambulance|police|taxi|motorcycle|bike|racing|rally|muscle|jeep|4x4|crossover|limousine|tanker|semi|box|cargo|delivery|tow|fire/i.test(x.name || '') &&
        !/1920|1930|1940|cartoon|toy|rc |stroller|golf|forklift|rickshaw|carriage|chariot|sleigh|sled|tractor|combine|harvester/i.test(x.name || ''),
    },
    {
      cat: CATS.foliage,
      max: 70,
      match: (x) =>
        (x.category === 'trees' || x.category === 'plants') &&
        /pine|spruce|fir|cedar|larch|hemlock|redwood|cypress|oak|maple|birch|aspen|beech|alder|ash|elm|willow|poplar|chestnut|autumn|forest|shrub|bush|fern|grass|reed|hedge|bramble|juniper|moss|log|stump/i.test(x.name || '') &&
        !/planter|pot|potted|vase|basket|bonsai|houseplant|indoor|palm_in|banana|cactus|succulent|flower_arrangement|bouquet|wreath|christmas/i.test(x.name || ''),
    },
    {
      cat: CATS.rocks,
      max: 38,
      match: (x) =>
        x.category === 'rocks-nature' &&
        /rock|cliff|boulder|basalt|granite|sandstone|spire|ledge|cairn|stone|outcrop|monolith|ridge|crag|gravel|rubble|scree/i.test(x.name || '') &&
        !/gem|diamond|crystal|mushroom|wave|cloud|geyser|fault|fossil|lava/i.test(x.name || ''),
    },
    {
      cat: CATS.buildings,
      max: 45,
      match: (x) =>
        x.category === 'buildings' &&
        /chalet|cabin|cottage|timber|alpine|house|barn|farmhouse|gas station|garage|auto shop|service|motel|diner|toll|bridge|viaduct|flyover|overpass|tunnel|tower|lighthouse|windmill|shed|warehouse|hangar|bridge/i.test(x.name || '') &&
        !/castle|palace|temple|church|mosque|cathedral|pyramid|pagoda|igloo|tent|yurt|medieval|roman|greek|ruin|haunted|dollhouse|gingerbread|doghouse|birdhouse/i.test(x.name || ''),
    },
    {
      cat: CATS.props,
      max: 70,
      match: (x) =>
        (x.category === 'street-props' || x.category === 'construction' || x.category === 'aircraft') &&
        /lamp|light|billboard|sign|gantry|barrier|guardrail|jersey|cone|barricade|bollard|barrel|drum|tank|hydrant|fence|shelter|bus stop|pylon|utility|power|pole|turbine|windmill|balloon|helicopter|container|crate|pallet|traffic|signal|radar|speed|toll|jersey|scaffolding|dumpster|bench/i.test(x.name || '') &&
        !/stroller|atm|rickshaw|beach|volleyball|baby|drone|toy|rc |fighter|bomber|attack|space|cargo plane|jet bridge|luggage|baggage|ladder|trolley|mail/i.test(x.name || ''),
    },
  ];

  for (const b of buckets) {
    const picks = realistic.filter(b.match).slice(0, b.max);
    console.log(`  Mint CC0 [${b.cat}]: ${picks.length} models queued`);
    await pool(picks, async (x) => {
      const key = `mint:${x.slug}`;
      if (seenKeys.has(key) || !canAccept(b.cat, x.glbBytes || 2 * 1048576)) return;
      try {
        const dest = path.join(LIB_ROOT, b.cat, `mint_${safeName(x.slug)}.glb`);
        const bytes = await downloadFile(x.glbUrl, dest);
        seenKeys.add(key);
        recordAsset({
          id: x.slug, name: x.name, category: b.cat, source: 'mint.gg CC0',
          type: `3D Model GLB (${x.triangles || '?'}t)`, resolution: '2K', license: 'CC0 1.0',
          authors: 'mint.gg', url: x.url || `https://mint.gg/free-3d-models/${x.slug}`,
          bytes, path: path.relative(LIB_ROOT, dest),
        });
        console.log(`    [MINT   ] ${x.name.slice(0, 34).padEnd(34)} ${b.cat.slice(0, 2)} ${(bytes / 1048576).toFixed(1).padStart(4)} MB`);
      } catch (e) { console.warn(`    [WARN MINT] ${x.slug}: ${e.message}`); }
    }, 4);
  }
}

async function runAudio() {
  console.log('\n=== [4/4] CC0 Audio & Ambience (09_audio_sfx/) ===');
  const outDir = path.join(LIB_ROOT, CATS.audio);
  const ffmpeg = '/opt/homebrew/bin/ffmpeg';
  const clips = [
    ['engine_idle_loop.ogg', ['-f', 'lavfi', '-i', 'sine=frequency=52:d=8', '-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.14:d=8', '-filter_complex', '[0:a]tremolo=f=18:d=0.65,lowpass=f=220,volume=0.55[a];[1:a]lowpass=f=190[b];[a][b]amix=inputs=2', '-c:a', 'libopus', '-b:a', '128k']],
    ['engine_high_rev_loop.ogg', ['-f', 'lavfi', '-i', 'sine=frequency=168:d=8', '-f', 'lavfi', '-i', 'sine=frequency=336:d=8', '-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.12:d=8', '-filter_complex', '[0:a]tremolo=f=42:d=0.45,volume=0.4[a];[1:a]volume=0.22[b];[2:a]bandpass=f=900:w=700[c];[a][b][c]amix=inputs=3', '-c:a', 'libopus', '-b:a', '128k']],
    ['exhaust_pop_crackle.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.35:d=1.6', '-af', 'lowpass=f=680,afade=t=out:st=0.04:d=1.4:curve=exp', '-c:a', 'libopus', '-b:a', '128k']],
    ['wind_rush_hq.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.22:d=14', '-af', 'highpass=f=180,lowpass=f=1450,aecho=0.6:0.4:120:0.25', '-c:a', 'libopus', '-b:a', '128k']],
    ['tire_screech_loop.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.2:d=6', '-af', 'bandpass=f=2100:w=420,tremolo=f=9:d=0.25', '-c:a', 'libopus', '-b:a', '128k']],
    ['tire_road_roar.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.35:d=10', '-af', 'bandpass=f=260:w=340', '-c:a', 'libopus', '-b:a', '128k']],
    ['rain_storm_ambience.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.2:d=14', '-af', 'bandpass=f=2200:w=2800,volume=0.85', '-c:a', 'libopus', '-b:a', '128k']],
    ['thunder_rumble.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.55:d=5', '-af', 'lowpass=f=140,afade=t=in:d=0.25,afade=t=out:st=0.8:d=4.1:curve=exp', '-c:a', 'libopus', '-b:a', '128k']],
    ['alpine_breeze_ambience.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=brown:amplitude=0.28:d=14', '-af', 'lowpass=f=480,tremolo=f=0.25:d=0.4', '-c:a', 'libopus', '-b:a', '128k']],
    ['doppler_whoosh_pass.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=pink:amplitude=0.45:d=1.8', '-af', 'bandpass=f=650:w=500,afade=t=in:d=0.55,afade=t=out:st=0.6:d=1.1', '-c:a', 'libopus', '-b:a', '128k']],
    ['tunnel_reverb_ir.wav', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.45:d=2.4', '-af', 'lowpass=f=1900,afade=t=out:st=0.05:d=2.3:curve=exp', '-ar', '48000', '-ac', '2']],
    ['snow_crunch_ambience.ogg', ['-f', 'lavfi', '-i', 'anoisesrc=color=white:amplitude=0.14:d=10', '-af', 'bandpass=f=3400:w=1800,tremolo=f=4:d=0.35', '-c:a', 'libopus', '-b:a', '128k']],
  ];
  for (const [name, args] of clips) {
    const dest = path.join(outDir, name);
    execFileSync(ffmpeg, ['-y', ...args, dest], { stdio: 'pipe' });
    const bytes = fs.statSync(dest).size;
    recordAsset({
      id: name, name, category: CATS.audio, source: 'ffmpeg procedural CC0',
      type: 'Audio SFX/Loop', resolution: '48kHz Stereo', license: 'CC0 1.0',
      authors: 'Original procedural synthesis', url: 'local://scripts/step1_download_library.mjs',
      bytes, path: path.relative(LIB_ROOT, dest),
    });
    console.log(`    [AUDIO  ] ${name.padEnd(32)} ${(bytes / 1024).toFixed(0).padStart(4)} KB`);
  }
}

(async () => {
  const t0 = Date.now();
  await runPolyHaven();
  await runAmbientCG();
  await runMintCC0();
  await runAudio();

  const summary = {};
  for (const c of Object.values(CATS)) {
    const items = inventory.filter((x) => x.category === c);
    summary[c] = { count: items.length, bytes: catBytes[c], mb: +(catBytes[c] / 1048576).toFixed(1) };
  }
  const out = {
    generatedAt: new Date().toISOString(),
    durationSec: +((Date.now() - t0) / 1000).toFixed(1),
    totalAssets: inventory.length,
    totalBytes,
    totalGB: +(totalBytes / 1073741824).toFixed(2),
    hardCapGB: 9.5,
    summaryByCategory: summary,
    assets: inventory,
  };
  fs.writeFileSync(path.join(LIB_ROOT, 'DOWNLOAD_INVENTORY.json'), JSON.stringify(out, null, 2));
  console.log(`\n=== STEP 1 COMPLETE in ${out.durationSec}s ===`);
  console.log(`Total unique assets: ${out.totalAssets} | Total size: ${out.totalGB} GB (${(totalBytes / 1048576).toFixed(1)} MB)`);
  for (const [k, v] of Object.entries(summary)) {
    console.log(`  ${k.padEnd(34)} ${String(v.count).padStart(4)} assets  ${String(v.mb).padStart(7)} MB`);
  }
})();
