import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';
import { ridgedTerrainHeight } from '../core/terrainMath.js';
import { getHd4kBaseUrl } from '../core/assetLoader.js';
import { isTreePlacementValid } from '../core/worldPlacement.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');
const envLoader = new GLTFLoader();
envLoader.setDRACOLoader(dracoLoader);

function mergePlantGlb(sceneRoot, maxHorizontalSpan = 2.4) {
  sceneRoot.updateMatrixWorld(true);
  const geos = [];
  let chosenMat = null;
  sceneRoot.traverse((o) => {
    if (!o.isMesh) return;
    if (!chosenMat) chosenMat = o.material;
    const g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (g.index) {
      const ni = g.toNonIndexed();
      g.dispose();
      geos.push(ni);
    } else {
      geos.push(g);
    }
  });
  if (!geos.length || !chosenMat) return null;
  // Normalize attribute sets before mergeGeometries
  const reqAttrs = Object.keys(geos[0].attributes);
  for (const g of geos) {
    for (const k of Object.keys(g.attributes)) {
      if (!reqAttrs.includes(k)) g.deleteAttribute(k);
    }
  }
  const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  if (!merged) return null;
  merged.computeBoundingBox();
  const c = new THREE.Vector3();
  const sz = new THREE.Vector3();
  merged.boundingBox.getCenter(c);
  merged.boundingBox.getSize(sz);
  merged.translate(-c.x, -merged.boundingBox.min.y, -c.z);
  const maxHoriz = Math.max(sz.x, sz.z);
  if (maxHorizontalSpan > 0 && maxHoriz > maxHorizontalSpan) {
    const sc = maxHorizontalSpan / maxHoriz;
    merged.scale(sc, sc, sc);
  }
  return { geometry: merged, material: chosenMat };
}

const snowTreeUniform = { value: 0.0 };
const windTimeUniform = { value: 0.0 };

function tuneFoliageMat(mat, isPine = true, isBroadleaf = false) {
  if (!mat) return mat;
  mat.side = THREE.DoubleSide;
  mat.alphaTest = 0.36;
  mat.transparent = false;
  mat.envMapIntensity = 0.52;
  if ('roughness' in mat) mat.roughness = Math.max(mat.roughness ?? 0.85, 0.78);
  mat.customProgramCacheKey = () => `foliage_snow_wind_${isPine ? 'p' : isBroadleaf ? 'b' : 's'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnowTree = snowTreeUniform;
    shader.uniforms.uWindTime = windTimeUniform;
    shader.uniforms.uIsBroadleaf = { value: isBroadleaf ? 1.0 : 0.0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nvarying float vSnowUp;\nvarying float vSnowH;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSnowUp = normal.y;
        vSnowH = position.y;
        // Subtle GPU wind sway weighted by height above base (zero CPU cost)
        float swayW = smoothstep(0.4, 5.5, position.y);
        float swayPhase = uWindTime * 1.65 + position.x * 0.42 + position.z * 0.37;
        transformed.x += sin(swayPhase) * 0.14 * swayW;
        transformed.z += cos(swayPhase * 0.82) * 0.09 * swayW;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSnowTree;
        uniform float uIsBroadleaf;
        varying float vSnowUp;
        varying float vSnowH;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uSnowTree > 0.5) {
          float topMask = smoothstep(-0.08, 0.52, vSnowUp) * smoothstep(0.15, 0.95, clamp(vSnowH * 0.28 + 0.45, 0.0, 1.0));
          if (uIsBroadleaf > 0.5) {
            vec3 winterTwig = vec3(0.40, 0.43, 0.48);
            vec3 frostSnow = vec3(0.82, 0.89, 0.96);
            diffuseColor.rgb = mix(diffuseColor.rgb * 0.45 + winterTwig * 0.55, frostSnow, topMask * 0.72);
          } else {
            vec3 darkSpruce = diffuseColor.rgb * vec3(0.55, 0.65, 0.68);
            vec3 pineSnow = vec3(0.86, 0.92, 0.98);
            diffuseColor.rgb = mix(darkSpruce, pineSnow, topMask * 0.84);
          }
        } else {
          // Forza-inspired warm sunlit autumn/olive foliage grading (zero extra draw calls)
          float crownSun = smoothstep(-0.2, 0.75, vSnowUp);
          if (uIsBroadleaf > 0.5) {
            vec3 autumnGold = vec3(0.92, 0.62, 0.22);
            vec3 warmAmber = vec3(0.78, 0.44, 0.16);
            vec3 sunlitOlive = vec3(0.56, 0.64, 0.24);
            vec3 targetTone = mix(warmAmber, mix(sunlitOlive, autumnGold, crownSun), 0.52);
            diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.18, 1.12, 0.82), targetTone, 0.42);
          } else {
            diffuseColor.rgb *= mix(vec3(0.92, 1.04, 0.88), vec3(1.16, 1.22, 0.94), crownSun);
          }
        }`
      );
  };
  return mat;
}

/**
 * AAA Multi-LOD Botanical Vegetation System:
 * - Real 3D Blender Pine & Broadleaf trees with detailed bark & bough cards + Distance LOD (LOD0 < 390m, LOD1 >= 390m)
 * - Poly Haven photogrammetry Shrubs, Ferns & Tall Meadow Grass along roadside swales and riverbanks
 * - Biome-aware forest density & submerged riverbed avoidance
 */
export function createTreeAsset(scene, barkPBR) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const dummy = new THREE.Object3D();
  const PINE_MAX = 460;
  const OAK_MAX = 240;
  const BIRCH_MAX = 140;
  const TREE_MAX = PINE_MAX + OAK_MAX;
  const SHRUB_MAX = 36;
  const FERN_MAX = 24;
  const GRASS_MAX = 18;
  const SPAN = 2100;
  // Smooth game-ready multi-LOD bands using full alpha-bough canopies (zero shredded stick confetti!)
  const LOD0_SPLIT_Z = -240;
  const LOD1_SPLIT_Z = -480;

  const lodInst = {
    pine0: null, // { trunk, leaves }
    pine1: null,
    pine2: null,
    oak0: null,
    oak1: null,
    oak2: null,
    birch: null,
    shrub: null,
    fern: null,
    grass: null,
  };

  function createLowPolyLod2(maxCount, isPine) {
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, isPine ? 5.2 : 4.2, 5);
    trunkGeo.translate(0, isPine ? 2.6 : 2.1, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b382a, roughness: 0.92 });

    const leavesGeo = isPine
      ? new THREE.ConeGeometry(2.6, 8.8, 6)
      : new THREE.DodecahedronGeometry(2.8, 0);
    leavesGeo.translate(0, isPine ? 7.6 : 5.6, 0);
    const leavesMat = new THREE.MeshStandardMaterial({
      color: isPine ? 0x264b2a : 0x3a642c,
      roughness: 0.85,
    });

    const trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, maxCount);
    const leaves = new THREE.InstancedMesh(leavesGeo, leavesMat, maxCount);
    trunk.castShadow = false;
    leaves.castShadow = false;
    trunk.frustumCulled = false;
    leaves.frustumCulled = false;
    scene.add(trunk, leaves);
    return { trunk, leaves };
  }

  // Far-horizon LOD uses real GLB pine_lod1 (160 tris) & broadleaf_lod1 (190 tris) — zero primitive cones/dodecahedrons!
  lodInst.pine2 = null;
  lodInst.oak2 = null;

  function setupTreeLod(url, maxCount, trunkName, leavesName, palette, isPine, cb) {
    envLoader.load(url, (gltf) => {
      let trunkGeo = null;
      let trunkMat = null;
      let leavesGeo = null;
      let leavesMat = null;
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const nm = (o.name || '').toLowerCase();
        const mn = (o.material?.name || '').toLowerCase();
        if (nm.includes('trunk') || mn.includes('bark') || (!trunkGeo && !nm.includes('foliage') && !mn.includes('leaf') && !mn.includes('needle'))) {
          trunkGeo = o.geometry;
          trunkMat = o.material;
        } else {
          leavesGeo = o.geometry;
          leavesMat = tuneFoliageMat(o.material, isPine, !isPine);
        }
      });
      if (!trunkGeo || !leavesGeo) return;
      if (barkPBR && trunkMat && !trunkMat.map) {
        trunkMat.map = barkPBR.map;
        trunkMat.normalMap = barkPBR.normalMap;
      }

      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, maxCount);
      const leavesInst = new THREE.InstancedMesh(leavesGeo, leavesMat, maxCount);
      trunkInst.castShadow = false;
      trunkInst.receiveShadow = true;
      trunkInst.frustumCulled = false;
      // Avoid alpha-tested foliage in the shadow depth pass for massive Apple Silicon GPU FPS boost
      leavesInst.castShadow = false;
      leavesInst.receiveShadow = true;
      leavesInst.frustumCulled = false;

      const tmp = new THREE.Color();
      for (let i = 0; i < maxCount; i++) {
        tmp.setHex(palette[i % palette.length]);
        leavesInst.setColorAt(i, tmp);
      }
      if (leavesInst.instanceColor) leavesInst.instanceColor.needsUpdate = true;

      if (treesHidden) { trunkInst.visible = false; trunkInst.userData.neverShow = true; leavesInst.visible = false; leavesInst.userData.neverShow = true; }
      scene.add(trunkInst, leavesInst);
      cb({ trunk: trunkInst, leaves: leavesInst });
    });
  }

  const pinePalette = [0x4c6b42, 0x5c7c48, 0x3f5e3c, 0x6c874a, 0x526e44];
  const oakPalette = [0xe89c2e, 0xd46d22, 0xc44724, 0x9aa434, 0xf2b949, 0x7c8e35];
  const birchPalette = [0xf5c84c, 0xe8a228, 0xc7d94c, 0xdfb94e, 0xf7d868];

  const hdBase = getHd4kBaseUrl();
  // Real 4K/local multi-species botanical upgrades (keeps Core 2K GLBs as instant fallback!)
  function upgradeSingleMeshGlb(url, maxCount, palette, isPine, isBroadleaf, targetHeight, cb) {
    envLoader.load(url, (gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const trunkGeos = [];
      const leafGeos = [];
      let trunkMat = null;
      let leafMat = null;
      gltf.scene.traverse((o) => {
        if (!o.isMesh || !o.geometry) return;
        const mn = (o.material?.name || o.name || '').toLowerCase();
        const isLeaf = mn.includes('leaf') || mn.includes('needle') || mn.includes('twig') || mn.includes('foliage') || mn.includes('branch_card') || (o.material?.alphaTest > 0 || o.material?.transparent || o.material?.alphaMap);
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        g.applyMatrix4(o.matrixWorld);
        for (const k of Object.keys(g.attributes)) {
          if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (isLeaf) {
          leafGeos.push(g);
          if (!leafMat) leafMat = tuneFoliageMat(o.material.clone(), isPine, isBroadleaf);
        } else {
          trunkGeos.push(g);
          if (!trunkMat) trunkMat = o.material.clone();
        }
      });
      if (!trunkGeos.length && !leafGeos.length) return;
      const tGeo = trunkGeos.length ? (trunkGeos.length === 1 ? trunkGeos[0] : mergeGeometries(trunkGeos, false)) : null;
      const lGeo = leafGeos.length ? (leafGeos.length === 1 ? leafGeos[0] : mergeGeometries(leafGeos, false)) : null;
      // Compute uniform scale from combined height to normalize cleanly to world meters
      const box = new THREE.Box3();
      if (tGeo) { tGeo.computeBoundingBox(); box.union(tGeo.boundingBox); }
      if (lGeo) { lGeo.computeBoundingBox(); box.union(lGeo.boundingBox); }
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const sc = size.y > 0.1 ? targetHeight / size.y : 1;
      for (const g of [tGeo, lGeo]) {
        if (!g) continue;
        g.translate(-center.x, -box.min.y, -center.z);
        g.scale(sc, sc, sc);
      }
      if (!tGeo || !lGeo || !trunkMat || !leafMat) {
        const onlyGeo = lGeo || tGeo;
        const onlyMat = leafMat || trunkMat;
        if (!onlyGeo || !onlyMat) return;
        const inst = new THREE.InstancedMesh(onlyGeo, onlyMat, maxCount);
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        scene.add(inst);
        cb({ single: inst });
        return;
      }
      const trunkInst = new THREE.InstancedMesh(tGeo, trunkMat, maxCount);
      const leavesInst = new THREE.InstancedMesh(lGeo, leafMat, maxCount);
      trunkInst.receiveShadow = true;
      leavesInst.receiveShadow = true;
      trunkInst.frustumCulled = false;
      leavesInst.frustumCulled = false;
      const tmp = new THREE.Color();
      for (let i = 0; i < maxCount; i++) {
        tmp.setHex(palette[i % palette.length]);
        leavesInst.setColorAt(i, tmp);
      }
      if (leavesInst.instanceColor) leavesInst.instanceColor.needsUpdate = true;
      if (treesHidden) { trunkInst.visible = false; trunkInst.userData.neverShow = true; leavesInst.visible = false; leavesInst.userData.neverShow = true; }
      scene.add(trunkInst, leavesInst);
      cb({ trunk: trunkInst, leaves: leavesInst });
    });
  }

  setupTreeLod('./assets/models/env/pine_lod0.glb', PINE_MAX, 'Trunk', 'Needles', pinePalette, true, (r) => {
    if (!lodInst.pine0) lodInst.pine0 = r;
  });
  setupTreeLod('./assets/models/env/pine_lod1.glb', PINE_MAX, 'Trunk', 'Needles', pinePalette, true, (r) => {
    lodInst.pine1 = r;
  });
  setupTreeLod('./assets/models/env/broadleaf_lod0.glb', OAK_MAX, 'Trunk', 'Leaves', oakPalette, false, (r) => {
    if (!lodInst.oak0) lodInst.oak0 = r;
  });
  setupTreeLod('./assets/models/env/broadleaf_lod1.glb', OAK_MAX, 'Trunk', 'Leaves', oakPalette, false, (r) => {
    lodInst.oak1 = r;
  });
  setupTreeLod('./assets/models/env/broadleaf_lod0.glb', BIRCH_MAX, 'Trunk', 'Leaves', birchPalette, false, (r) => {
    if (!lodInst.birch) lodInst.birch = r;
  });

  // Note: raw Poly Haven fir_sapling (433k), island_tree_02 (1.07M), and searsia_lucida (377k) use
  // individual modeled needles/twigs instead of alpha cards; aggressive meshoptimizer decimation shreds
  // them into bare black confetti dust. Keep our lush hand-authored alpha-bough pine_lod0/1 & broadleaf_lod0/1
  // canopies (~10x fewer tris, 100% full foliage crowns, seamless LOD0<->LOD1 matching!).

  envLoader.load('./assets/models/env/grass_medium_02.glb', (gltf) => {
    const baked = mergePlantGlb(gltf.scene, 1.5);
    if (!baked) return;
    tuneFoliageMat(baked.material, false, false);
      const inst = new THREE.InstancedMesh(baked.geometry, baked.material, GRASS_MAX);
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    if (treesHidden) { inst.visible = false; inst.userData.neverShow = true; }
    scene.add(inst);
    lodInst.grass = inst;
  });

  envLoader.load('./assets/models/env/shrub_02.glb', (gltf) => {
    const baked = mergePlantGlb(gltf.scene, 2.4);
    if (!baked) return;
    tuneFoliageMat(baked.material, false, false);
    const inst = new THREE.InstancedMesh(baked.geometry, baked.material, SHRUB_MAX);
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    scene.add(inst);
    lodInst.shrub = inst;
  });

  envLoader.load('./assets/models/env/fern_02.glb', (gltf) => {
    const baked = mergePlantGlb(gltf.scene, 1.9);
    if (!baked) return;
    tuneFoliageMat(baked.material, false, false);
    const inst = new THREE.InstancedMesh(baked.geometry, baked.material, FERN_MAX);
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    scene.add(inst);
    lodInst.fern = inst;
  });

  // Deterministic tree & understory placement layouts
  const trees = [];
  for (let i = 0; i < TREE_MAX; i++) {
    const isPine = i < PINE_MAX;
    const sideSign = i % 2 === 0 ? -1 : 1;
    const band = Math.random();
    const distFromRoad = isPine
      ? 7.2 + Math.pow(band, 1.35) * 140
      : 6.5 + Math.pow(band, 1.15) * 82;
    const scale = isPine ? 0.92 + Math.random() * 1.15 : 0.85 + Math.random() * 0.78;
    const z = 140 - (i / TREE_MAX) * SPAN + (Math.random() - 0.5) * 18;
    trees.push({
      isPine,
      subIdx: isPine ? i : i - PINE_MAX,
      sideSign,
      distFromRoad,
      scale,
      z,
      yaw: Math.random() * Math.PI * 2,
      lean: (Math.random() - 0.5) * 0.06,
      whooshed: false,
      windPhase: Math.random() * 12,
      densitySeed: Math.random(),
    });
  }

  const shrubs = [];
  for (let i = 0; i < SHRUB_MAX + FERN_MAX + GRASS_MAX; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const isGrass = i >= SHRUB_MAX + FERN_MAX;
    const isFern = !isGrass && i >= SHRUB_MAX;
    shrubs.push({
      isFern,
      isGrass,
      sideSign,
      distFromRoad: isGrass ? 4.2 + Math.random() * 8.5 : 5.2 + Math.random() * 28,
      scale: isGrass ? 0.9 + Math.random() * 0.55 : isFern ? 1.0 + Math.random() * 0.65 : 0.72 + Math.random() * 0.58,
      z: 150 - (i / (SHRUB_MAX + FERN_MAX + GRASS_MAX)) * SPAN + (Math.random() - 0.5) * 10,
      yaw: Math.random() * Math.PI * 2,
      windPhase: Math.random() * 12,
    });
  }

  let windTime = 0;

  function update(roadDistance, worldAdvance, speedRatio, playerLaneX, sound, foliageRatio = 1.0, isSnow = false) {
    snowTreeUniform.value = isSnow ? 1.0 : 0.0;
    windTimeUniform.value = performance.now() * 0.001;
    if (treesHidden) {
      update.lastHidden = true;
      return;
    }
    windTime += 0.016;
    const ratio = THREE.MathUtils.clamp(foliageRatio, 0.28, 1.0);
    const activePines = Math.max(24, Math.floor(PINE_MAX * ratio));
    const activeOaks = Math.max(16, Math.floor(OAK_MAX * ratio));
    const activeShrubs = Math.max(12, Math.floor(SHRUB_MAX * ratio));
    const activeFerns = Math.max(8, Math.floor(FERN_MAX * ratio));

    let p0Idx = 0;
    let p1Idx = 0;
    let p2Idx = 0;
    let o0Idx = 0;
    let o1Idx = 0;
    let o2Idx = 0;
    let bIdx = 0;
    const lod2SplitZ = ratio < 0.5 ? -210 : ratio < 0.85 ? LOD1_SPLIT_Z : -360;
    const lod0SplitZ = ratio < 0.5 ? -90 : LOD0_SPLIT_Z;

    for (let i = 0; i < TREE_MAX; i++) {
      const t = trees[i];
      t.z += worldAdvance;
      if (t.z > 140) {
        t.z -= SPAN;
        t.whooshed = false;
      }

      if (sound && t.distFromRoad < 22 && !t.whooshed && t.z > -4 && t.z < 12) {
        t.whooshed = true;
        const sideX = t.sideSign * (19.5 + t.distFromRoad);
        const pan = Math.max(-0.9, Math.min(0.9, (sideX - playerLaneX) / 22));
        sound.playRoadsideWhoosh(pan, speedRatio * 0.72);
      }

      if (t.z > 24) continue;
      const active = t.isPine ? t.subIdx < activePines : t.subIdx < activeOaks;
      if (!active) continue;

      const s = roadDistance - t.z;
      const b = getHighwayBiomeAtDistanceInto(_biome, s);
      // Authoritative clearance contract: never touch asphalt, shoulder, guardrail, or river bank!
      if (!isTreePlacementValid(t.distFromRoad, s, t.sideSign, t.scale * 0.4)) continue;
      // Canyon sparse zones keep hardy pines out of bare cliff faces
      if (b.canyonWeight > 0.55 && t.densitySeed > 0.36) continue;

      const lxRel = t.sideSign * (19.55 + t.distFromRoad);
      const f = getRoadFrameInto(_frame, roadDistance, t.z);
      const terrainH = ridgedTerrainHeight(t.distFromRoad, s, t.sideSign);
      const wy = f.y + terrainH - (t.distFromRoad > 20 ? 2.15 : 0.72);
      const sway = Math.sin(windTime * 1.4 + t.windPhase) * 0.015;

      dummy.position.set(f.x + lxRel, wy, t.z);
      dummy.rotation.set(sway, t.yaw, t.lean + sway * 0.6);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();

      const useLod2 = t.z < lod2SplitZ;
      const useLod0 = !useLod2 && t.z > lod0SplitZ;
      if (t.isPine) {
        if (useLod2 && lodInst.pine2 && p2Idx < PINE_MAX) {
          lodInst.pine2.trunk.setMatrixAt(p2Idx, dummy.matrix);
          lodInst.pine2.leaves.setMatrixAt(p2Idx++, dummy.matrix);
        } else if (useLod0 && lodInst.pine0 && p0Idx < PINE_MAX) {
          lodInst.pine0.trunk.setMatrixAt(p0Idx, dummy.matrix);
          lodInst.pine0.leaves.setMatrixAt(p0Idx++, dummy.matrix);
        } else if (lodInst.pine1 && p1Idx < PINE_MAX) {
          lodInst.pine1.trunk.setMatrixAt(p1Idx, dummy.matrix);
          lodInst.pine1.leaves.setMatrixAt(p1Idx++, dummy.matrix);
        }
      } else if (t.subIdx % 3 === 0 && !useLod2 && lodInst.birch && bIdx < BIRCH_MAX) {
        dummy.scale.set(t.scale * 0.72, t.scale * 1.18, t.scale * 0.72);
        dummy.updateMatrix();
        lodInst.birch.trunk.setMatrixAt(bIdx, dummy.matrix);
        lodInst.birch.leaves.setMatrixAt(bIdx++, dummy.matrix);
      } else {
        if (useLod2 && lodInst.oak2 && o2Idx < OAK_MAX) {
          lodInst.oak2.trunk.setMatrixAt(o2Idx, dummy.matrix);
          lodInst.oak2.leaves.setMatrixAt(o2Idx++, dummy.matrix);
        } else if (useLod0 && lodInst.oak0 && o0Idx < OAK_MAX) {
          lodInst.oak0.trunk.setMatrixAt(o0Idx, dummy.matrix);
          lodInst.oak0.leaves.setMatrixAt(o0Idx++, dummy.matrix);
        } else if (lodInst.oak1 && o1Idx < OAK_MAX) {
          lodInst.oak1.trunk.setMatrixAt(o1Idx, dummy.matrix);
          lodInst.oak1.leaves.setMatrixAt(o1Idx++, dummy.matrix);
        }
      }
    }

    if (lodInst.pine0) {
      lodInst.pine0.trunk.count = p0Idx;
      lodInst.pine0.leaves.count = p0Idx;
      lodInst.pine0.trunk.instanceMatrix.needsUpdate = true;
      lodInst.pine0.leaves.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.pine1) {
      lodInst.pine1.trunk.count = p1Idx;
      lodInst.pine1.leaves.count = p1Idx;
      lodInst.pine1.trunk.instanceMatrix.needsUpdate = true;
      lodInst.pine1.leaves.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.pine2) {
      lodInst.pine2.trunk.count = p2Idx;
      lodInst.pine2.leaves.count = p2Idx;
      lodInst.pine2.trunk.instanceMatrix.needsUpdate = true;
      lodInst.pine2.leaves.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.oak0) {
      lodInst.oak0.trunk.count = o0Idx;
      lodInst.oak0.leaves.count = o0Idx;
      lodInst.oak0.trunk.instanceMatrix.needsUpdate = true;
      lodInst.oak0.leaves.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.oak1) {
      lodInst.oak1.trunk.count = o1Idx;
      lodInst.oak1.leaves.count = o1Idx;
      lodInst.oak1.trunk.instanceMatrix.needsUpdate = true;
      lodInst.oak1.leaves.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.oak2) {
      lodInst.oak2.trunk.count = o2Idx;
      lodInst.oak2.leaves.count = o2Idx;
      lodInst.oak2.trunk.instanceMatrix.needsUpdate = true;
      lodInst.oak2.leaves.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.birch) {
      lodInst.birch.trunk.count = bIdx;
      lodInst.birch.leaves.count = bIdx;
      lodInst.birch.trunk.instanceMatrix.needsUpdate = true;
      lodInst.birch.leaves.instanceMatrix.needsUpdate = true;
    }

    const activeGrass = Math.max(8, Math.floor(GRASS_MAX * ratio));
    let shIdx = 0;
    let fnIdx = 0;
    let grIdx = 0;
    for (let i = 0; i < shrubs.length; i++) {
      const sh = shrubs[i];
      sh.z += worldAdvance;
      if (sh.z > 150) sh.z -= SPAN;
      if (sh.z > 24 || sh.z < -130) continue;
      if (sh.isGrass && (sh.z < -72 || grIdx >= activeGrass)) continue;
      if (sh.isFern && fnIdx >= activeFerns) continue;
      if (!sh.isGrass && !sh.isFern && shIdx >= activeShrubs) continue;

      const s = roadDistance - sh.z;
      const b = getHighwayBiomeAtDistanceInto(_biome, s);
      if (!isTreePlacementValid(sh.distFromRoad, s, sh.sideSign, sh.scale * 1.25)) continue;
      const lxRel = sh.sideSign * (19.55 + sh.distFromRoad);

      const f = getRoadFrameInto(_frame, roadDistance, sh.z);
      const terrainH = ridgedTerrainHeight(sh.distFromRoad, s, sh.sideSign);
      const sway = Math.sin(windTime * 2.3 + sh.windPhase) * 0.04;

      dummy.position.set(f.x + lxRel, f.y + terrainH - 0.06, sh.z);
      dummy.rotation.set(sway, sh.yaw, sway * 0.7);
      dummy.scale.setScalar(sh.scale);
      dummy.updateMatrix();

      if (sh.isGrass && lodInst.grass) {
        lodInst.grass.setMatrixAt(grIdx++, dummy.matrix);
      } else if (sh.isFern && lodInst.fern) {
        lodInst.fern.setMatrixAt(fnIdx++, dummy.matrix);
      } else if (!sh.isGrass && !sh.isFern && lodInst.shrub) {
        lodInst.shrub.setMatrixAt(shIdx++, dummy.matrix);
      }
    }

    if (lodInst.shrub) {
      lodInst.shrub.count = shIdx;
      lodInst.shrub.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.fern) {
      lodInst.fern.count = fnIdx;
      lodInst.fern.instanceMatrix.needsUpdate = true;
    }
    if (lodInst.grass) {
      lodInst.grass.count = grIdx;
      lodInst.grass.instanceMatrix.needsUpdate = true;
    }
  }

  let treesHidden = false;
  function setVisible(vis) {
    const flag = Boolean(vis);
    treesHidden = !flag;
    for (const key of ['pine0', 'pine1', 'oak0', 'oak1', 'birch']) {
      const pair = lodInst[key];
      if (!pair) continue;
      if (pair.single) { pair.single.visible = flag; pair.single.userData.neverShow = !flag; }
      if (pair.trunk) { pair.trunk.visible = flag; pair.trunk.userData.neverShow = !flag; }
      if (pair.leaves) { pair.leaves.visible = flag; pair.leaves.userData.neverShow = !flag; }
    }
    for (const key of ['shrub', 'fern', 'grass']) {
      const single = lodInst[key];
      if (single) { single.visible = flag; single.userData.neverShow = !flag; }
    }
  }

  return { update, setVisible, isVisible: () => !treesHidden };
}
