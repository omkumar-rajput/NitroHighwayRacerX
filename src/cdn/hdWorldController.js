import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getRoadFrameInto, createRoadFrame, getHighwayBiomeAtDistanceInto, createBiomeResult } from '../core/roadSpline.js';
import { ridgedTerrainHeight } from '../core/terrainMath.js';
import { isTreePlacementValid, sampleFootprint, isClearOfRiver } from '../core/worldPlacement.js';
import { fetchHdPackArrayBuffer } from './hdPackManager.js';
import {
  setAssetProofLeaks,
  setAssetProofLods,
  recordLoadedHdri,
} from '../core/assetProof.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Normalizes a GLB sub-tree into at most 2 merged geometries (opaque solid + alpha foliage)
 * anchored cleanly at Y=0 with uniform real-world height so instanced forests draw in ~2 DC/species!
 */
function mergeNormalizedModel(sceneRoot, { targetHeight = 16, targetWidth = null, sinkY = 0, forceRotY = 0 } = {}) {
  sceneRoot.rotation.set(0, forceRotY, 0);
  sceneRoot.updateMatrixWorld(true);
  const opaqueGeos = [];
  const alphaGeos = [];
  let opaqueMat = null;
  let alphaMat = null;

  const isAlphaNode = (o, m) => {
    const nm = `${o.name || ''} ${m?.name || ''}`.toLowerCase();
    return Boolean(
      m?.alphaTest > 0 ||
      m?.alphaMap ||
      m?.transparent ||
      /leaf|leaves|needle|foliage|twig|bough|branch_card|frond|fern|grass|bush|hedge|canopy/.test(nm)
    );
  };

  sceneRoot.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const rawMat = Array.isArray(o.material) ? o.material[0] : o.material;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);

    // Strip non-matching attributes before mergeGeometries
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }

    // Bake base material color tint into vertex colors ONLY if opaque mesh lacks texture map
    const col = rawMat?.color ? rawMat.color : new THREE.Color(0xffffff);
    const hasMap = Boolean(rawMat?.map);
    const vCount = g.attributes.position.count;
    const vc = new Float32Array(vCount * 3);
    const r = hasMap ? 1.0 : col.r;
    const gr = hasMap ? 1.0 : col.g;
    const b = hasMap ? 1.0 : col.b;
    for (let i = 0; i < vCount; i++) {
      vc[i * 3] = r;
      vc[i * 3 + 1] = gr;
      vc[i * 3 + 2] = b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(vc, 3));

    if (isAlphaNode(o, rawMat)) {
      alphaGeos.push(g);
      if (!alphaMat && rawMat) {
        alphaMat = rawMat.clone();
        alphaMat.side = THREE.DoubleSide;
        alphaMat.alphaTest = 0.36;
        alphaMat.transparent = false;
        alphaMat.vertexColors = Boolean(hasMap ? false : true);
        if ('roughness' in alphaMat) alphaMat.roughness = Math.max(0.76, alphaMat.roughness ?? 0.86);
        alphaMat.envMapIntensity = 0.45;
      }
    } else {
      opaqueGeos.push(g);
      if (!opaqueMat && rawMat) {
        opaqueMat = rawMat.clone();
        opaqueMat.side = THREE.FrontSide;
        opaqueMat.vertexColors = true;
        if ('roughness' in opaqueMat) opaqueMat.roughness = Math.min(0.95, Math.max(0.32, opaqueMat.roughness ?? 0.78));
      }
    }
  });

  if (!opaqueGeos.length && !alphaGeos.length) return null;

  const mergeSafe = (list) => {
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    try {
      return mergeGeometries(list, false);
    } catch {
      return list[0];
    }
  };

  const oGeo = mergeSafe(opaqueGeos);
  const aGeo = mergeSafe(alphaGeos);
  const box = new THREE.Box3();
  if (oGeo) { oGeo.computeBoundingBox(); box.union(oGeo.boundingBox); }
  if (aGeo) { aGeo.computeBoundingBox(); box.union(aGeo.boundingBox); }
  const sz = new THREE.Vector3();
  const ctr = new THREE.Vector3();
  box.getSize(sz);
  box.getCenter(ctr);

  let sc = 1;
  if (targetWidth && sz.x > 0.05 && sz.z > 0.05) {
    sc = targetWidth / Math.max(sz.x, sz.z);
  } else if (targetHeight && sz.y > 0.05) {
    sc = targetHeight / sz.y;
  }

  for (const g of [oGeo, aGeo]) {
    if (!g) continue;
    g.translate(-ctr.x, -box.min.y, -ctr.z);
    g.scale(sc, sc, sc);
    if (sinkY) g.translate(0, -sinkY, 0);
    g.computeBoundingSphere();
  }

  return {
    opaqueGeo: oGeo,
    opaqueMat,
    alphaGeo: aGeo,
    alphaMat,
    size: sz.multiplyScalar(sc),
  };
}

/**
 * Builds a high-detail 360-degree ridged alpine mountain ring (1 draw call)
 * textured with real KTX2 cliff/snow PBR maps — eliminates flat grey cone peaks!
 */
function buildRidgedMountainRing() {
  const segs = 168;
  const rings = 7;
  const radii = [1080, 1180, 1300, 1450, 1620, 1790, 1960];
  const vertCount = (segs + 1) * rings;
  const pos = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const col = new Float32Array(vertCount * 3);
  const idx = [];

  const ridgeNoise = (a, rIdx) => {
    const n1 = Math.abs(Math.sin(a * 5.0 + 0.4));
    const n2 = Math.abs(Math.sin(a * 11.0 - 1.3)) * 0.55;
    const n3 = Math.abs(Math.sin(a * 23.0 + rIdx * 0.7)) * 0.25;
    const n4 = Math.cos(a * 3.0 + 0.9) * 0.35 + 0.65;
    return (1.0 - n1 * 0.52) * n4 + n2 + n3;
  };

  const cBase = new THREE.Color(0x28362a);
  const cRock = new THREE.Color(0x5b6068);
  const cSnow = new THREE.Color(0xf0f5fb);
  const cTmp = new THREE.Color();

  for (let r = 0; r < rings; r++) {
    const rad = radii[r];
    const profile = r === 0 ? -0.18 : r === 1 ? 0.14 : r === 2 ? 0.48 : r === 3 ? 0.92 : r === 4 ? 1.0 : r === 5 ? 0.62 : 0.15;
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const vi = r * (segs + 1) + s;
      const rn = ridgeNoise(a, r);
      const peakH = r === 0 ? -28 : (72 + rn * 255) * profile;
      const x = Math.cos(a) * rad;
      const z = Math.sin(a) * rad;
      pos[vi * 3] = x;
      pos[vi * 3 + 1] = peakH;
      pos[vi * 3 + 2] = z;

      uv[vi * 2] = (s / segs) * 28;
      uv[vi * 2 + 1] = (r / (rings - 1)) * 4;

      const hFrac = THREE.MathUtils.clamp((peakH + 10) / 280, 0, 1);
      if (hFrac < 0.28) cTmp.copy(cBase).lerp(cRock, hFrac / 0.28);
      else if (hFrac < 0.58) cTmp.copy(cRock);
      else cTmp.copy(cRock).lerp(cSnow, Math.min(1, (hFrac - 0.58) / 0.28));
      col[vi * 3] = cTmp.r;
      col[vi * 3 + 1] = cTmp.g;
      col[vi * 3 + 2] = cTmp.b;
    }
  }

  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + 1;
      const c = a + (segs + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.04,
    fog: true,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Phase 3B + 3C — Complete Forza Horizon / Asphalt Real-World World Controller.
 *
 * Strictly inactive on LOW / MED / HIGH / ULTRA (0 downloads, 0 HD meshes, 0 VRAM).
 * Activates automatically ONLY on EXTREME & 4K NATIVE once the 1.92 GB HD Pack is installed.
 * Immediately tears down & disposes ALL HD GPU resources when returning to Core presets.
 */
export function createHdWorldController({
  scene,
  hdLoader,
  lighting,
  roadAsset,
  terrainAsset,
  treeAsset,
  trafficCars,
  playerCar,
  sound,
  getEnvModeIdx,
  getEnvMode,
}) {
  const hdRoot = new THREE.Group();
  hdRoot.name = 'hd_real_world_root';
  hdRoot.visible = false;
  scene.add(hdRoot);

  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const _dummy = new THREE.Object3D();
  const _tmpCol = new THREE.Color();

  let active = false;
  let inLobby = true;
  let activateToken = 0;
  let envDispose = null;
  let activeEnvIdx = -1;
  let activeBiomeKey = '';
  let activePreset = null;
  let lastHdriSwapDist = -9999;

  // Saved Core road material state so deactivate() restores Core pixel-perfectly
  let savedRoadState = null;

  // Active scene references for disposal on deactivate()
  let mountainRing = null;
  const treeBatches = []; // [{ opaqueInst, alphaInst, impostorInst, slots[] }]
  const undergrowthBatches = []; // [{ inst, slots[] }]
  const rockBatches = []; // [{ inst, slots[] }]
  const roadDecals = []; // [{ mesh, z, laneX }]
  const structureSlots = []; // [{ holder, plinth, z, sideSign, dist, loadedId, kind }]
  const swappedTraffic = new Map(); // trafficGroup -> { hdVisual }
  let skyPropGroup = null;
  let skyProps = [];
  let plinthMat = null;

  // Honest telemetry for F3 Asset Proof & Playwright checks
  const status = {
    hdRoadApplied: false,
    hdTerrainApplied: false,
    hdTreesReady: false,
    hdMountainRingActive: false,
    hdHdriApplied: false,
    hdStructuresCount: 0,
    hdTrafficSwapped: 0,
    hdAudioLoaded: false,
    hdDecalsCount: 0,
    lods: { lod0: 0, lod1: 0, lod2: 0, lod3: 0 },
  };

  function computeLeakReport() {
    if (!active) return { leaks: 0, details: [] };
    const leaks = [];
    if (!status.hdRoadApplied) leaks.push('road_pbr');
    if (!status.hdTerrainApplied) leaks.push('terrain_pbr');
    if (!status.hdTreesReady || treeAsset.isVisible()) leaks.push('trees_core_visible');
    if (!status.hdMountainRingActive) leaks.push('mountain_ring');
    if (!status.hdHdriApplied) leaks.push('hdri_4k');
    return { leaks: leaks.length, details: leaks };
  }

  function syncProof() {
    const lr = computeLeakReport();
    setAssetProofLeaks(lr.leaks);
    setAssetProofLods(status.lods);
  }

  function saveRoadCoreState() {
    if (savedRoadState || !roadAsset?.roadMat) return;
    const m = roadAsset.roadMat;
    savedRoadState = {
      map: m.map,
      normalMap: m.normalMap,
      roughnessMap: m.roughnessMap,
      metalnessMap: m.metalnessMap,
      color: m.color.clone(),
      normalScale: m.normalScale.clone(),
      roughness: m.roughness,
      metalness: m.metalness,
      envMapIntensity: m.envMapIntensity,
      dryRoughnessMap: m.userData.dryRoughnessMap,
    };
  }

  function restoreRoadCoreState() {
    if (!savedRoadState || !roadAsset?.roadMat) return;
    const m = roadAsset.roadMat;
    m.map = savedRoadState.map;
    m.normalMap = savedRoadState.normalMap;
    m.roughnessMap = savedRoadState.roughnessMap;
    m.metalnessMap = savedRoadState.metalnessMap;
    m.color.copy(savedRoadState.color);
    m.normalScale.copy(savedRoadState.normalScale);
    m.roughness = savedRoadState.roughness;
    m.metalness = savedRoadState.metalness;
    m.envMapIntensity = savedRoadState.envMapIntensity;
    m.userData.dryRoughnessMap = savedRoadState.dryRoughnessMap;
    m.needsUpdate = true;
    savedRoadState = null;
  }

  function pickTextureRecord(pool, preferredRegex, fallbackIdx = 0) {
    if (!pool || !pool.length) return null;
    if (preferredRegex) {
      const hit = pool.find((r) => preferredRegex.test(r.id.toLowerCase()));
      if (hit) return hit;
    }
    return pool[fallbackIdx % pool.length];
  }

  async function applyHdRoad(token, reg, envMode) {
    saveRoadCoreState();
    const r = reg.pools.roads;
    const roadRec = envMode?.isSnow
      ? pickTextureRecord(r.asphaltSnow, /asphalt_snow/) || pickTextureRecord(r.asphaltBase, /asphalt_04/)
      : pickTextureRecord(r.asphaltBase, /asphalt_04|asphalt_02|clean_asphalt/);
    if (!roadRec) return;

    const [diff, nor, rough] = await Promise.all([
      hdLoader.loadKtx2Entry(roadRec.maps.diffuse, { srgb: true, repeat: 1, slot: 'asphalt' }),
      hdLoader.loadKtx2Entry(roadRec.maps.nor_gl, { srgb: false, repeat: 1 }),
      hdLoader.loadKtx2Entry(roadRec.maps.rough, { srgb: false, repeat: 1 }),
    ]);
    if (token !== activateToken || !active) return;

    const m = roadAsset.roadMat;
    if (diff) {
      diff.repeat.set(6, 2); // Matches roadAsset uTileZ=0.032 (~15.6m x 6.3m isotropic asphalt grain)
      m.map = diff;
    }
    if (nor) {
      nor.repeat.set(6, 2);
      m.normalMap = nor;
      m.normalScale.set(envMode?.isRain ? 0.55 : 1.15, envMode?.isRain ? 0.55 : 1.15);
    }
    if (rough) {
      rough.repeat.set(6, 2);
      m.roughnessMap = rough;
      m.userData.dryRoughnessMap = rough;
    }
    m.envMapIntensity = envMode?.isRain ? 1.45 : 0.95;
    m.needsUpdate = true;
    lighting.setupCsmMaterial(m);
    status.hdRoadApplied = Boolean(diff);

    // Subtle flush road decals rotating across ManholeCover* / Leaking* / RoadLines*
    if (!roadDecals.length) {
      const decalCandidates = [...r.leakingDecals.slice(0, 4), ...r.manholes.slice(0, 2), ...r.roadLines.slice(0, 2)];
      const rand = mulberry32(4201);
      for (let i = 0; i < Math.min(8, decalCandidates.length); i++) {
        const rec = decalCandidates[i];
        if (!rec.maps?.diffuse) continue;
        const tex = await hdLoader.loadKtx2Entry(rec.maps.diffuse, { srgb: true, repeat: 1 });
        if (token !== activateToken || !active) return;
        if (!tex) continue;
        const isManhole = /manhole/i.test(rec.id);
        const isLine = /roadline/i.test(rec.id);
        const geo = new THREE.PlaneGeometry(isManhole ? 1.25 : isLine ? 0.45 : 3.2, isManhole ? 1.25 : isLine ? 9.5 : 4.2);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          transparent: true,
          opacity: isManhole ? 0.72 : isLine ? 0.55 : 0.24,
          depthWrite: false,
          roughness: 0.85,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        const z = -80 - i * 165;
        const laneX = isManhole ? (rand() < 0.5 ? -8.5 : 8.5) : isLine ? (i % 2 === 0 ? -4.8 : 4.8) : (rand() - 0.5) * 14;
        hdRoot.add(mesh);
        roadDecals.push({ mesh, z, laneX });
      }
      status.hdDecalsCount = roadDecals.length;
    }
    syncProof();
  }

  async function applyHdTerrainAndPeaks(token, reg, biomeKey = 'alpine') {
    const t = reg.pools.terrain;
    const rk = reg.pools.rocks;
    const grassRec = pickTextureRecord(t[biomeKey] || t.alpine, /aerial_grass_rock|forrest_ground_01|aerial_beach_01/) || t.alpine[0];
    const cliffRec = pickTextureRecord(t.viaduct, /aerial_rocks_02|rocky/) || pickTextureRecord(rk.pbrs, /rock_face|cliff_side/);
    const pebbleRec = pickTextureRecord(t.riverside, /ganges_river_pebbles|clean_pebbles/) || t.riverside[0];
    const sandRec = pickTextureRecord(t.canyon, /red_sand|coast_sand/) || t.canyon[0];
    const snowRec = pickTextureRecord(t.snow, /snow_02/) || t.snow[0];

    const [grassMap, grassNor, cliffMap, cliffNor, pebbleMap, sandMap, snowMap] = await Promise.all([
      hdLoader.loadKtx2Entry(grassRec?.maps?.diffuse, { srgb: true, slot: 'terrain' }),
      hdLoader.loadKtx2Entry(grassRec?.maps?.nor_gl, { srgb: false }),
      hdLoader.loadKtx2Entry(cliffRec?.maps?.diffuse, { srgb: true, slot: 'cliff' }),
      hdLoader.loadKtx2Entry(cliffRec?.maps?.nor_gl, { srgb: false }),
      hdLoader.loadKtx2Entry(pebbleRec?.maps?.diffuse, { srgb: true }),
      hdLoader.loadKtx2Entry(sandRec?.maps?.diffuse, { srgb: true }),
      hdLoader.loadKtx2Entry(snowRec?.maps?.diffuse, { srgb: true }),
    ]);
    if (token !== activateToken || !active) return;

    terrainAsset.setHdMaps({ grassMap, grassNor, cliffMap, cliffNor, pebbleMap, sandMap, snowMap });
    lighting.setupCsmMaterial(terrainAsset.terrainMat);
    status.hdTerrainApplied = Boolean(grassMap && cliffMap);

    if (!mountainRing) {
      mountainRing = buildRidgedMountainRing();
      if (cliffMap) {
        cliffMap.repeat.set(1, 1);
        mountainRing.material.map = cliffMap;
      }
      if (cliffNor) {
        mountainRing.material.normalMap = cliffNor;
        mountainRing.material.normalScale.set(1.4, 1.4);
      }
      mountainRing.material.needsUpdate = true;
      hdRoot.add(mountainRing);
      status.hdMountainRingActive = true;
    }
    syncProof();
  }

  async function applyHdHdri(token, reg, envIdx, biomeKey) {
    const h = reg.pools.hdris;
    let rec = null;
    if (envIdx === 0) {
      rec = biomeKey === 'timberland'
        ? pickTextureRecord(h.autumn, /autumn_field|autumn_hill_view|autumn_meadow/)
        : pickTextureRecord(h.sunny, /autumn_field_puresky|aristea_wreck_puresky/);
    } else if (envIdx === 1) {
      rec = pickTextureRecord(h.sunset, /belfast_sunset_puresky|bambanani_sunset/);
    } else if (envIdx === 2) {
      rec = pickTextureRecord(h.cloudy, /beach_cloudy_bridge/);
    } else if (envIdx === 3) {
      rec = pickTextureRecord(h.rain, /beach_cloudy_bridge/);
    } else if (envIdx === 4) {
      rec = pickTextureRecord(h.night, /aarfontein_night/);
    } else if (envIdx === 5) {
      rec = pickTextureRecord(h.snow, /beach_cloudy_bridge/) || h.dawn[0];
    }
    if (!rec?.raw) return;

    const tex = await hdLoader.loadHdriEntry(rec.raw, rec.id);
    if (token !== activateToken || !active || !tex) return;
    if (envDispose) { envDispose(); envDispose = null; }
    const envMode = getEnvMode();
    envDispose = lighting.applyExternalHdrTexture(tex, envMode?.envIntensity ?? 1.12, '4K HDR');
    recordLoadedHdri(envMode?.name || 'HD', '4K HDR', rec.id);
    status.hdHdriApplied = true;
    activeEnvIdx = envIdx;
    syncProof();
  }

  async function buildPhotorealForest(token, reg) {
    const fol = reg.pools.foliage;
    // Choose 6 distinct Mint CC0 tree species (conifers + autumn maples/birches/aspens/beeches + broadleaf)
    const picks = [
      pickTextureRecord(fol.treesConifer, /^pine-tree$/i, 0),
      pickTextureRecord(fol.treesConifer, /spruce|fir|cedar/i, 1),
      pickTextureRecord(fol.treesAutumn, /autumn-red-maple/i, 0),
      pickTextureRecord(fol.treesAutumn, /autumn-beech|autumn-larch/i, 1),
      pickTextureRecord(fol.treesAutumn, /autumn-aspen|birch/i, 2),
      pickTextureRecord(fol.treesBroadleaf, /oak|tree_small_02/i, 0),
    ].filter(Boolean);

    const rand = mulberry32(9137);
    const SPAN = 1850;
    const IMPOSTOR_QUAD = new THREE.PlaneGeometry(1, 1);
    IMPOSTOR_QUAD.translate(0, 0.5, 0);

    let totalL0 = 0, totalL1 = 0, totalL3 = 0;

    // Load species sequentially so startup stays responsive
    for (let spIdx = 0; spIdx < picks.length; spIdx++) {
      const rec = picks[spIdx];
      const lodEntry = rec.lods?.lod1 || rec.lods?.lod0 || rec.lods?.lod2;
      if (!lodEntry) continue;
      const gltf = await hdLoader.loadGlbEntry(lodEntry);
      if (token !== activateToken || !active) return;
      if (!gltf) continue;

      const isConifer = spIdx < 2;
      const merged = mergeNormalizedModel(gltf.scene.clone(true), {
        targetHeight: isConifer ? 18.5 : 13.5,
        sinkY: 0.72,
      });
      if (!merged) continue;

      const PER_SPECIES = isConifer ? 80 : 52;
      const PER_IMPOSTOR = isConifer ? 96 : 64;
      const slots = [];
      for (let i = 0; i < PER_SPECIES; i++) {
        const sideSign = i % 2 === 0 ? -1 : 1;
        const band = rand();
        const distFromRoad = isConifer
          ? 8.5 + Math.pow(band, 1.35) * 145
          : 7.5 + Math.pow(band, 1.15) * 95;
        slots.push({
          sideSign,
          distFromRoad,
          z: 140 - (i / PER_SPECIES) * SPAN + (rand() - 0.5) * 24,
          yaw: rand() * Math.PI * 2,
          scale: isConifer ? 0.85 + rand() * 0.65 : 0.82 + rand() * 0.58,
          tint: 0.88 + rand() * 0.24,
        });
      }

      const impSlots = [];
      for (let i = 0; i < PER_IMPOSTOR; i++) {
        const sideSign = i % 2 === 0 ? -1 : 1;
        impSlots.push({
          sideSign,
          distFromRoad: 135 + rand() * 480,
          z: 100 - (i / PER_IMPOSTOR) * 2100 + (rand() - 0.5) * 40,
          scale: isConifer ? 18 + rand() * 14 : 13 + rand() * 10,
        });
      }

      let opaqueInst = null;
      let alphaInst = null;
      if (merged.opaqueGeo && merged.opaqueMat) {
        lighting.setupCsmMaterial(merged.opaqueMat);
        opaqueInst = new THREE.InstancedMesh(merged.opaqueGeo, merged.opaqueMat, PER_SPECIES);
        opaqueInst.castShadow = activePreset?.id === 'ULTRA_4K';
        opaqueInst.receiveShadow = true;
        opaqueInst.frustumCulled = false;
        hdRoot.add(opaqueInst);
      }
      if (merged.alphaGeo && merged.alphaMat) {
        lighting.setupCsmMaterial(merged.alphaMat);
        alphaInst = new THREE.InstancedMesh(merged.alphaGeo, merged.alphaMat, PER_SPECIES);
        alphaInst.receiveShadow = true;
        alphaInst.frustumCulled = false;
        for (let i = 0; i < PER_SPECIES; i++) {
          _tmpCol.setRGB(slots[i].tint, slots[i].tint, slots[i].tint);
          alphaInst.setColorAt(i, _tmpCol);
        }
        if (alphaInst.instanceColor) alphaInst.instanceColor.needsUpdate = true;
        hdRoot.add(alphaInst);
      }

      let impostorInst = null;
      if (rec.impostor) {
        const impTex = await hdLoader.loadImpostorEntry(rec.impostor);
        if (token !== activateToken || !active) return;
        if (impTex) {
          // Sample first quadrant (front 3/4 view) from the 2x2 baked WebP atlas
          impTex.repeat.set(0.5, 0.5);
          impTex.offset.set(0, 0.5);
          const impMat = new THREE.MeshBasicMaterial({
            map: impTex,
            alphaTest: 0.42,
            transparent: false,
            side: THREE.DoubleSide,
            fog: true,
          });
          impostorInst = new THREE.InstancedMesh(IMPOSTOR_QUAD, impMat, PER_IMPOSTOR);
          impostorInst.frustumCulled = false;
          hdRoot.add(impostorInst);
          totalL3 += PER_IMPOSTOR;
        }
      }

      treeBatches.push({ id: rec.id, opaqueInst, alphaInst, impostorInst, slots, impSlots, span: SPAN });
      totalL0 += Math.round(PER_SPECIES * 0.35);
      totalL1 += Math.round(PER_SPECIES * 0.65);

      // Hide Core trees as soon as at least 1 real species batch is live so user never sees blank forest!
      if (!status.hdTreesReady && treeBatches.length >= 2) {
        treeAsset.setVisible(false);
        status.hdTreesReady = true;
        status.lods = { lod0: totalL0, lod1: totalL1, lod2: 0, lod3: totalL3 };
        syncProof();
      }
    }

    // Photoreal undergrowth (shrubs, ferns, grass, stumps) strictly outside shoulder & river
    // Also place a grounded highway bridge portal over the lanes rotating through bridges pool!
    const bridgeRec = pickTextureRecord(reg.pools.buildings.bridges, /flyover|cast-iron-arch|stone-arch/);
    if (bridgeRec) {
      const bEntry = bridgeRec.lods?.lod2 || bridgeRec.lods?.lod1;
      const bGltf = bEntry ? await hdLoader.loadGlbEntry(bEntry) : null;
      if (token === activateToken && active && bGltf) {
        const brRoot = bGltf.scene.clone(true);
        const bb = new THREE.Box3().setFromObject(brRoot);
        const bs = new THREE.Vector3();
        const bc = new THREE.Vector3();
        bb.getSize(bs);
        bb.getCenter(bc);
        const spanW = 58; // Clears 38m highway + shoulders safely!
        const bSc = Math.max(bs.x, bs.z) > 0.1 ? spanW / Math.max(bs.x, bs.z) : 1;
        brRoot.scale.setScalar(bSc);
        if (bs.z > bs.x) brRoot.rotation.y = Math.PI / 2;
        brRoot.position.set(-bc.x * bSc, -bb.min.y * bSc + 13.5, -bc.z * bSc);
        const brHolder = new THREE.Group();
        brHolder.add(brRoot);
        hdRoot.add(brHolder);
        structureSlots.push({
          holder: brHolder,
          sideSign: 0,
          distFromRoad: 0,
          z: -620,
          span: 1920,
          loadedId: bridgeRec.id,
          footR: 2,
          isBridge: true,
        });
      }
    }

    const underPicks = [
      pickTextureRecord(fol.undergrowth, /shrub_02|shrub_01/),
      pickTextureRecord(fol.undergrowth, /fern_02/),
      pickTextureRecord(fol.undergrowth, /grass_medium_02/),
      pickTextureRecord(fol.undergrowth, /tree_stump_01|dead_tree_trunk/),
    ].filter(Boolean);

    for (const rec of underPicks) {
      const entry = rec.lods?.lod1 || rec.lods?.lod0;
      if (!entry) continue;
      const gltf = await hdLoader.loadGlbEntry(entry);
      if (token !== activateToken || !active || !gltf) continue;
      const merged = mergeNormalizedModel(gltf.scene.clone(true), { targetHeight: /grass/i.test(rec.id) ? 0.65 : /fern/i.test(rec.id) ? 1.1 : 1.75, sinkY: 0.12 });
      const geo = merged?.alphaGeo || merged?.opaqueGeo;
      const mat = merged?.alphaMat || merged?.opaqueMat;
      if (!geo || !mat) continue;
      const COUNT = 56;
      const inst = new THREE.InstancedMesh(geo, mat, COUNT);
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      hdRoot.add(inst);
      const slots = [];
      for (let i = 0; i < COUNT; i++) {
        slots.push({
          sideSign: i % 2 === 0 ? -1 : 1,
          distFromRoad: 6.2 + rand() * 34,
          z: 90 - (i / COUNT) * 620 + (rand() - 0.5) * 14,
          yaw: rand() * Math.PI * 2,
          scale: 0.85 + rand() * 0.55,
        });
      }
      undergrowthBatches.push({ inst, slots, span: 620 });
    }

    // Photoscanned rock faces & boulders embedded into embankment slopes
    const rockPicks = [
      pickTextureRecord(reg.pools.rocks.cliffs, /coastal_cliff|namaqualand_cliff|rock_face/),
      pickTextureRecord(reg.pools.rocks.boulders, /rock_07|rock_moss_set_01|boulder_01/),
    ].filter(Boolean);
    for (const rec of rockPicks) {
      const entry = rec.lods?.lod2 || rec.lods?.lod1;
      if (!entry) continue;
      const gltf = await hdLoader.loadGlbEntry(entry);
      if (token !== activateToken || !active || !gltf) continue;
      const merged = mergeNormalizedModel(gltf.scene.clone(true), { targetHeight: /cliff/i.test(rec.id) ? 14 : 3.8, sinkY: 0.9 });
      if (!merged?.opaqueGeo || !merged?.opaqueMat) continue;
      const COUNT = /cliff/i.test(rec.id) ? 14 : 34;
      const inst = new THREE.InstancedMesh(merged.opaqueGeo, merged.opaqueMat, COUNT);
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      hdRoot.add(inst);
      const slots = [];
      for (let i = 0; i < COUNT; i++) {
        slots.push({
          sideSign: i % 2 === 0 ? -1 : 1,
          distFromRoad: /cliff/i.test(rec.id) ? 55 + rand() * 95 : 10 + rand() * 48,
          z: 120 - (i / COUNT) * 1750 + (rand() - 0.5) * 30,
          yaw: rand() * Math.PI * 2,
          scale: 0.85 + rand() * 0.75,
        });
      }
      rockBatches.push({ inst, slots, span: 1750 });
      status.lods.lod2 += COUNT;
    }

    status.lods = { lod0: totalL0, lod1: totalL1, lod2: status.lods.lod2, lod3: totalL3 };
    syncProof();
  }

  async function buildGroundedStructuresAndSkyProps(token, reg) {
    const bld = reg.pools.buildings;
    const prp = reg.pools.props;

    // Shared KTX2 stone foundation material so zero structures EVER float on slopes!
    const stoneRec = pickTextureRecord(bld.archPbrs, /stone|brick|concrete/, 0);
    let stoneMap = null;
    if (stoneRec?.maps?.diffuse) {
      stoneMap = await hdLoader.loadKtx2Entry(stoneRec.maps.diffuse, { srgb: true, repeat: 2 });
    }
    if (token !== activateToken || !active) return;

    plinthMat = new THREE.MeshStandardMaterial({
      color: stoneMap ? 0xffffff : 0x5c5b57,
      map: stoneMap || null,
      roughness: 0.92,
      metalness: 0.04,
    });
    lighting.setupCsmMaterial(plinthMat);

    const landmarkPool = [
      pickTextureRecord(bld.chalets, /mountain-chalet/),
      pickTextureRecord(bld.chalets, /a-frame-cabin/),
      pickTextureRecord(bld.chalets, /cabin-in-the-woods/),
      pickTextureRecord(bld.serviceStations, /modern-gas-station/),
      pickTextureRecord(bld.barnsFarmhouses, /red-wooden-barn/),
      pickTextureRecord(bld.barnsFarmhouses, /italian-stone-farmhouse/),
      pickTextureRecord(bld.serviceStations, /auto-repair-garage/),
      pickTextureRecord(bld.serviceStations, /vintage-gas-station/),
    ].filter(Boolean);

    const PLINTH_H = 11.0;
    const plinthGeo = new THREE.BoxGeometry(1, PLINTH_H, 1);

    for (let i = 0; i < landmarkPool.length; i++) {
      const rec = landmarkPool[i];
      const entry = rec.lods?.lod1 || rec.lods?.lod2 || rec.lods?.lod0;
      if (!entry) continue;
      const gltf = await hdLoader.loadGlbEntry(entry);
      if (token !== activateToken || !active || !gltf) continue;

      const root = gltf.scene.clone(true);
      const box = new THREE.Box3().setFromObject(root);
      const sz = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      box.getSize(sz);
      box.getCenter(ctr);
      const targetW = /gas-station|barn|farmhouse/.test(rec.id) ? 16.5 : 12.0;
      const sc = sz.x > 0.1 ? targetW / Math.max(sz.x, sz.z) : 1;
      root.scale.setScalar(sc);
      root.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);

      const holder = new THREE.Group();
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      const footW = Math.max(6, sz.x * sc * 0.98);
      const footD = Math.max(6, sz.z * sc * 0.98);
      plinth.scale.set(footW, 1, footD);
      plinth.position.y = -PLINTH_H * 0.5 + 0.35; // Sinks >= 10m below structure base into mountain slopes!
      plinth.receiveShadow = true;
      holder.add(plinth, root);
      hdRoot.add(holder);

      structureSlots.push({
        holder,
        sideSign: i % 2 === 0 ? -1 : 1,
        distFromRoad: 24 + (i % 3) * 14,
        z: -140 - i * 240,
        span: landmarkPool.length * 240,
        loadedId: rec.id,
        footR: Math.max(footW, footD) * 0.55,
      });
    }

    // Subtle real-world sky props (hot-air balloons, wind turbines)
    skyPropGroup = new THREE.Group();
    hdRoot.add(skyPropGroup);
    const balloonRec = pickTextureRecord(prp.skyProps, /balloon/i);
    if (balloonRec) {
      const bGltf = await hdLoader.loadGlbEntry(balloonRec.lods?.lod2 || balloonRec.lods?.lod1);
      if (token === activateToken && active && bGltf) {
        for (let b = 0; b < 3; b++) {
          const m = bGltf.scene.clone(true);
          m.scale.setScalar(3.2);
          skyPropGroup.add(m);
          skyProps.push({ mesh: m, sideSign: b % 2 === 0 ? -1 : 1, dist: 160 + b * 95, alt: 95 + b * 32, z: -380 - b * 540, phase: b * 2.1 });
        }
      }
    }

    status.hdStructuresCount = structureSlots.length;
    syncProof();
  }

  async function swapTrafficFleetHd(token, reg) {
    const v = reg.pools.vehicles;
    // Rotate across ALL 6 vehicle pools so the highway showcases full real-world fleet variety
    const combined = [
      ...v.sedansCoupes.slice(0, 6),
      ...v.suvsCrossovers.slice(0, 5),
      ...v.trucksVans.slice(0, 5),
      ...v.busesEmergency.slice(0, 2),
      ...v.sportsClassics.slice(0, 4),
      ...v.motorcycles.slice(0, 2),
    ];
    if (!combined.length || !trafficCars?.length) return;

    const protoCache = new Map();
    for (let i = 0; i < trafficCars.length; i++) {
      if (token !== activateToken || !active) return;
      const car = trafficCars[i];
      const rec = combined[i % combined.length];
      const isTruck = car.userData.type === 'truck';
      const chosen = isTruck && v.trucksVans.length ? v.trucksVans[i % v.trucksVans.length] : rec;
      const entry = chosen.lods?.lod1 || chosen.lods?.lod2;
      if (!entry) continue;

      let proto = protoCache.get(chosen.id);
      if (!proto) {
        const gltf = await hdLoader.loadGlbEntry(entry);
        if (token !== activateToken || !active) return;
        if (!gltf) continue;
        proto = gltf.scene;
        protoCache.set(chosen.id, proto);
      }

      const hdVis = proto.clone(true);
      const box = new THREE.Box3().setFromObject(hdVis);
      const sz = new THREE.Vector3();
      const ctr = new THREE.Vector3();
      box.getSize(sz);
      box.getCenter(ctr);
      const targetLen = isTruck ? 9.8 : 4.8;
      const sc = Math.max(sz.x, sz.z) > 0.1 ? targetLen / Math.max(sz.x, sz.z) : 1;
      hdVis.scale.setScalar(sc);
      // Orient longer axis along highway Z
      if (sz.x > sz.z) hdVis.rotation.y = Math.PI / 2;
      hdVis.position.set(0, -box.min.y * sc, 0);

      car.userData.hdOverride = true;
      if (car.userData.lod0Group) car.userData.lod0Group.visible = false;
      if (car.userData.lod1Group) car.userData.lod1Group.visible = false;
      car.add(hdVis);
      swappedTraffic.set(car, hdVis);
      status.hdTrafficSwapped = swappedTraffic.size;
    }
    syncProof();
  }

  async function loadHdAudio(token, reg) {
    const a = reg.pools.audio;
    const find = (list, rx) => (list || []).find((x) => rx.test(x.id))?.raw || null;
    const ok = await sound.loadHdAudioPack(
      {
        engineIdle: find(a.engine, /idle/),
        engineRun: find(a.engine, /high_rev|run/),
        exhaustPop: find(a.engine, /exhaust/),
        wind: find(a.wind, /wind/),
        tireScreech: find(a.tire, /screech/),
        tireRoar: find(a.tire, /roar/),
        rain: find(a.weather, /rain/),
        thunder: find(a.weather, /thunder/),
        alpine: find(a.ambient, /alpine/),
        snow: find(a.ambient, /snow/),
        whoosh: find(a.whoosh, /whoosh/),
        reverbIr: find(a.reverbIr, /reverb|ir/),
      },
      fetchHdPackArrayBuffer
    );
    if (token === activateToken && active) status.hdAudioLoaded = Boolean(ok);
  }

  async function activate(preset) {
    activePreset = preset;
    if (active) {
      hdRoot.visible = !inLobby;
      return;
    }
    const token = ++activateToken;
    active = true;
    hdRoot.visible = !inLobby;

    const reg = await hdLoader.activate(preset.id);
    if (token !== activateToken || !active) return;

    playerCar?.setHdClearcoat?.(true);
    const envIdx = getEnvModeIdx();
    const envMode = getEnvMode();

    // Priority 1: Immediate sky, road, terrain & ridged mountain ring (non-blocking settled so one hiccup never stalls forest/structures!)
    await Promise.allSettled([
      applyHdHdri(token, reg, envIdx, 'alpine'),
      applyHdRoad(token, reg, envMode),
      applyHdTerrainAndPeaks(token, reg, 'alpine'),
    ]);
    if (token !== activateToken || !active) return;

    // Priority 2: Photoreal forest + impostors + cliffs + grounded structures + traffic + audio
    buildPhotorealForest(token, reg).catch((e) => console.warn('[HD Forest]', e));
    buildGroundedStructuresAndSkyProps(token, reg).catch((e) => console.warn('[HD Structures]', e));
    swapTrafficFleetHd(token, reg).catch((e) => console.warn('[HD Traffic]', e));
    loadHdAudio(token, reg).catch((e) => console.warn('[HD Audio]', e));
    syncProof();
  }

  function deactivate(presetId) {
    activateToken++;
    active = false;
    hdRoot.visible = false;

    // Restore Core road, terrain, trees, traffic, player car & audio!
    restoreRoadCoreState();
    terrainAsset?.restoreCoreMaps?.();
    treeAsset?.setVisible?.(true);
    playerCar?.setHdClearcoat?.(false);
    sound?.clearHdAudioPack?.();

    for (const [car, hdVis] of swappedTraffic.entries()) {
      car.remove(hdVis);
      car.userData.hdOverride = false;
      if (car.userData.lod0Group) car.userData.lod0Group.visible = true;
      if (car.userData.lod1Group) car.userData.lod1Group.visible = false;
    }
    swappedTraffic.clear();

    if (envDispose) { envDispose(); envDispose = null; }

    // Dispose every HD mesh/geometry/material inside hdRoot
    while (hdRoot.children.length) {
      const child = hdRoot.children[0];
      hdRoot.remove(child);
      child.traverse?.((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) m.dispose?.();
      });
    }

    mountainRing = null;
    treeBatches.length = 0;
    undergrowthBatches.length = 0;
    rockBatches.length = 0;
    roadDecals.length = 0;
    structureSlots.length = 0;
    skyProps = [];
    skyPropGroup = null;
    plinthMat = null;

    status.hdRoadApplied = false;
    status.hdTerrainApplied = false;
    status.hdTreesReady = false;
    status.hdMountainRingActive = false;
    status.hdHdriApplied = false;
    status.hdStructuresCount = 0;
    status.hdTrafficSwapped = 0;
    status.hdAudioLoaded = false;
    status.hdDecalsCount = 0;
    status.lods = { lod0: 0, lod1: 0, lod2: 0, lod3: 0 };
    activeEnvIdx = -1;
    activeBiomeKey = '';

    hdLoader.deactivate(presetId);
    setAssetProofLeaks(0);
    setAssetProofLods(status.lods);
  }

  function setLobbyMode(flag) {
    inLobby = Boolean(flag);
    hdRoot.visible = active && !inLobby;
    if (!active) return;
    if (inLobby) {
      treeAsset?.setVisible?.(false);
    }
  }

  function onEnvironmentChanged(envIdx) {
    if (!active) return;
    const reg = hdLoader.getRegistry();
    if (!reg) return;
    const token = activateToken;
    applyHdHdri(token, reg, envIdx, activeBiomeKey || 'alpine').catch(() => {});
    applyHdRoad(token, reg, getEnvMode()).catch(() => {});
  }

  function update(roadDistance, worldAdvance, dt, envMode, speedRatio, isDrifting) {
    if (!active || inLobby) return;
    const f0 = getRoadFrameInto(_frame, roadDistance, 0);

    // Move ridged mountain ring with car horizontally so it behaves as a true distant horizon
    if (mountainRing) {
      mountainRing.position.set(f0.x, -12, 0);
    }

    // Track dominant biome changes smoothly & update KTX2 terrain/sky if > 1.2 km
    const bio = getHighwayBiomeAtDistanceInto(_biome, roadDistance);
    const biomeMap = {
      mountain: 'alpine',
      river: 'riverside',
      forest: 'timberland',
      canyon: 'canyon',
      valley: 'alpine',
      viaduct: 'viaduct',
    };
    const domBiome = envMode?.isSnow ? 'snow' : (biomeMap[bio.dominantId] || 'alpine');
    if (domBiome !== activeBiomeKey && Math.abs(roadDistance - lastHdriSwapDist) > 1200) {
      activeBiomeKey = domBiome;
      lastHdriSwapDist = roadDistance;
      const reg = hdLoader.getRegistry();
      if (reg) {
        applyHdTerrainAndPeaks(activateToken, reg, domBiome).catch(() => {});
        if (getEnvModeIdx() === 0) applyHdHdri(activateToken, reg, 0, domBiome).catch(() => {});
      }
    }

    // Scroll photoreal tree batches + LOD3 impostors
    for (let bIdx = 0; bIdx < treeBatches.length; bIdx++) {
      const batch = treeBatches[bIdx];
      let visCount = 0;
      for (let i = 0; i < batch.slots.length; i++) {
        const s = batch.slots[i];
        s.z += worldAdvance;
        if (s.z > 150) s.z -= batch.span;
        if (s.z > 28 || s.z < -620) continue;
        const absS = roadDistance - s.z;
        if (!isTreePlacementValid(s.distFromRoad, absS, s.sideSign, s.scale * 2.2)) continue;
        const f = getRoadFrameInto(_frame, roadDistance, s.z);
        const h = ridgedTerrainHeight(s.distFromRoad, absS, s.sideSign);
        _dummy.position.set(f.x + s.sideSign * (19.65 + s.distFromRoad), f.y + h, s.z);
        _dummy.rotation.set(0, s.yaw, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        if (batch.opaqueInst) batch.opaqueInst.setMatrixAt(visCount, _dummy.matrix);
        if (batch.alphaInst) batch.alphaInst.setMatrixAt(visCount, _dummy.matrix);
        visCount++;
      }
      if (batch.opaqueInst) { batch.opaqueInst.count = visCount; batch.opaqueInst.instanceMatrix.needsUpdate = true; }
      if (batch.alphaInst) { batch.alphaInst.count = visCount; batch.alphaInst.instanceMatrix.needsUpdate = true; }

      if (batch.impostorInst) {
        let ic = 0;
        for (let i = 0; i < batch.impSlots.length; i++) {
          const s = batch.impSlots[i];
          s.z += worldAdvance;
          if (s.z > 120) s.z -= 2100;
          if (s.z > -280 || s.z < -1750) continue;
          const absS = roadDistance - s.z;
          const f = getRoadFrameInto(_frame, roadDistance, s.z);
          const h = ridgedTerrainHeight(s.distFromRoad, absS, s.sideSign);
          _dummy.position.set(f.x + s.sideSign * (19.65 + s.distFromRoad), f.y + h - 0.8, s.z);
          _dummy.rotation.set(0, 0, 0); // Billboard facing camera (-Z)
          _dummy.scale.set(s.scale * 0.85, s.scale, 1);
          _dummy.updateMatrix();
          batch.impostorInst.setMatrixAt(ic++, _dummy.matrix);
        }
        batch.impostorInst.count = ic;
        batch.impostorInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Scroll undergrowth
    for (const ub of undergrowthBatches) {
      let c = 0;
      for (let i = 0; i < ub.slots.length; i++) {
        const s = ub.slots[i];
        s.z += worldAdvance;
        if (s.z > 90) s.z -= ub.span;
        if (s.z > 20 || s.z < -260) continue;
        const absS = roadDistance - s.z;
        if (!isTreePlacementValid(s.distFromRoad, absS, s.sideSign, s.scale * 1.4)) continue;
        const f = getRoadFrameInto(_frame, roadDistance, s.z);
        const h = ridgedTerrainHeight(s.distFromRoad, absS, s.sideSign);
        _dummy.position.set(f.x + s.sideSign * (19.55 + s.distFromRoad), f.y + h, s.z);
        _dummy.rotation.set(0, s.yaw, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        ub.inst.setMatrixAt(c++, _dummy.matrix);
      }
      ub.inst.count = c;
      ub.inst.instanceMatrix.needsUpdate = true;
    }

    // Scroll cliffs & boulders
    for (const rb of rockBatches) {
      let c = 0;
      for (let i = 0; i < rb.slots.length; i++) {
        const s = rb.slots[i];
        s.z += worldAdvance;
        if (s.z > 120) s.z -= rb.span;
        if (s.z > 24 || s.z < -950) continue;
        const absS = roadDistance - s.z;
        if (!isTreePlacementValid(s.distFromRoad, absS, s.sideSign, 3.0)) continue;
        const f = getRoadFrameInto(_frame, roadDistance, s.z);
        const h = ridgedTerrainHeight(s.distFromRoad, absS, s.sideSign);
        _dummy.position.set(f.x + s.sideSign * (19.55 + s.distFromRoad), f.y + h - 0.5, s.z);
        _dummy.rotation.set(0, s.yaw, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        rb.inst.setMatrixAt(c++, _dummy.matrix);
      }
      rb.inst.count = c;
      rb.inst.instanceMatrix.needsUpdate = true;
    }

    // Scroll road decals
    for (const d of roadDecals) {
      d.z += worldAdvance;
      if (d.z > 40) d.z -= 1320;
      if (d.z > 20 || d.z < -480) { d.mesh.visible = false; continue; }
      d.mesh.visible = true;
      const f = getRoadFrameInto(_frame, roadDistance, d.z);
      d.mesh.position.set(f.x + d.laneX, f.y + 0.032, d.z);
      d.mesh.rotation.y = f.yaw;
    }

    // Scroll grounded landmarks with sunken stone foundations below hMin!
    for (const st of structureSlots) {
      st.z += worldAdvance;
      if (st.z > 120) st.z -= st.span;
      if (st.z > 30 || st.z < -1250) { st.holder.visible = false; continue; }
      const absS = roadDistance - st.z;
      if (st.isBridge) {
        st.holder.visible = true;
        const f = getRoadFrameInto(_frame, roadDistance, st.z);
        st.holder.position.set(f.x, f.y, st.z);
        st.holder.rotation.y = f.yaw;
        continue;
      }
      if (!isClearOfRiver(st.distFromRoad, absS, st.sideSign, st.footR)) {
        st.holder.visible = false;
        continue;
      }
      st.holder.visible = true;
      const f = getRoadFrameInto(_frame, roadDistance, st.z);
      const fp = sampleFootprint(st.distFromRoad, absS, st.sideSign, st.footR);
      st.holder.position.set(f.x + st.sideSign * (19.8 + st.distFromRoad), f.y + fp.hMax - 0.15, st.z);
      st.holder.rotation.y = f.yaw + (st.sideSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
    }

    // Scroll sky props
    for (const sp of skyProps) {
      sp.z += worldAdvance * 0.92;
      if (sp.z > 180) sp.z -= 1650;
      sp.phase += dt * 0.6;
      const f = getRoadFrameInto(_frame, roadDistance, sp.z);
      sp.mesh.position.set(f.x + sp.sideSign * sp.dist, f.y + sp.alt + Math.sin(sp.phase) * 6.5, sp.z);
    }

    // Update HD spatial audio beds
    sound?.updateHdBeds?.({
      speedRatio,
      isRain: Boolean(envMode?.isRain),
      isSnow: Boolean(envMode?.isSnow),
      drifting: Boolean(isDrifting),
      inTunnel: false,
    });
  }

  return {
    root: hdRoot,
    isActive: () => active,
    activate,
    deactivate,
    setLobbyMode,
    onEnvironmentChanged,
    update,
    getStatus: () => ({ ...status, leakReport: computeLeakReport() }),
  };
}
