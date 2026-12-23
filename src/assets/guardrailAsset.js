import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { getHd4kBaseUrl } from '../core/assetLoader.js';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');
const envLoader = new GLTFLoader();
envLoader.setDRACOLoader(dracoLoader);

/**
 * Brushed Galvanized W-Beam Highway Guardrail & Reflective Delineator System.
 * Uses PBR metalness & dynamic environment reflections for crisp metallic highlights.
 */
export function createGuardrailAsset(scene) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xaeb7c2,
    metalness: 0.88,
    roughness: 0.36,
    envMapIntensity: 1.15,
    side: THREE.DoubleSide,
  });

  const postMat = new THREE.MeshStandardMaterial({
    color: 0x525c68,
    metalness: 0.78,
    roughness: 0.44,
  });

  const reflMat = new THREE.MeshStandardMaterial({
    color: 0xffb703,
    emissive: 0xff8800,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  const SLICE_COUNT = 160;
  const SLICE_STEP = 18;
  const START_Z = 270;
  const RAIL_X = 19.62;
  const POST_X = 19.82;

  // True 6-point corrugated W-beam galvanized steel highway guardrail profile!
  const W_PROFILE = [
    [0.02, 0.42, 0.85, -0.45],
    [-0.10, 0.54, 0.92, 0.38],
    [0.04, 0.66, 0.96, 0.0],
    [-0.10, 0.78, 0.92, -0.38],
    [0.02, 0.90, 0.85, 0.45],
  ];
  const PROF_LEN = W_PROFILE.length;

  function buildRailRibbon(xOffset) {
    const vertCount = SLICE_COUNT * PROF_LEN;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices = [];
    for (let i = 0; i < SLICE_COUNT - 1; i++) {
      for (let p = 0; p < PROF_LEN - 1; p++) {
        const a = i * PROF_LEN + p;
        const b = a + 1;
        const c = (i + 1) * PROF_LEN + p;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(normals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('normal', normAttr);
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, railMat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);

    return { geo, posAttr, normAttr, xOffset };
  }

  const leftRail = buildRailRibbon(-RAIL_X);
  const rightRail = buildRailRibbon(RAIL_X);

  function updateRailRibbon(ribbon, roadDistance) {
    const pos = ribbon.posAttr.array;
    const norm = ribbon.normAttr.array;
    const sideInward = ribbon.xOffset > 0 ? -1 : 1;
    for (let i = 0; i < SLICE_COUNT; i++) {
      const z = START_Z - i * SLICE_STEP;
      const f = getRoadFrameInto(_frame, roadDistance, z);
      const cosY = Math.cos(f.yaw);
      const sinY = Math.sin(f.yaw);
      for (let p = 0; p < PROF_LEN; p++) {
        const [dxProf, dyProf, nxProf, nyProf] = W_PROFILE[p];
        const idx3 = (i * PROF_LEN + p) * 3;
        pos[idx3] = f.x + ribbon.xOffset + sideInward * (-dxProf);
        pos[idx3 + 1] = f.y + dyProf;
        pos[idx3 + 2] = z;

        norm[idx3] = sideInward * nxProf * cosY;
        norm[idx3 + 1] = nyProf;
        norm[idx3 + 2] = sideInward * nxProf * sinY;
      }
    }
    ribbon.posAttr.needsUpdate = true;
    ribbon.normAttr.needsUpdate = true;
  }

  const POST_PAIRS = 140;
  const POST_SPACING = 20;
  const postInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 1.16, 0.24),
    postMat,
    POST_PAIRS * 2
  );
  postInst.castShadow = false;
  postInst.frustumCulled = false;
  scene.add(postInst);

  const reflInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.14, 0.28),
    reflMat,
    POST_PAIRS * 2
  );
  reflInst.frustumCulled = false;
  scene.add(reflInst);

  // Photogrammetry Concrete Jersey Barriers (flushed strictly outside guardrail edge in viaduct/canyon — zero overlap!)
  const BARRIER_PAIRS = 20;
  let barrierInst = null;
  const hdBaseG = getHd4kBaseUrl();
  const barrierUrl = hdBaseG ? `${hdBaseG}/lods/concrete_road_barrier_lod0.glb` : './assets/models/env/concrete_road_barrier_02.glb';
  envLoader.load(barrierUrl, (gltf) => {
    let bGeo = null;
    let bMat = null;
    gltf.scene.traverse((o) => {
      if (o.isMesh && !bGeo) {
        bGeo = o.geometry.clone();
        bGeo.rotateY(Math.PI / 2); // Align barrier length along Z
        bMat = o.material;
      }
    });
    if (bGeo && bMat) {
      barrierInst = new THREE.InstancedMesh(bGeo, bMat, BARRIER_PAIRS * 2);
      barrierInst.castShadow = false;
      barrierInst.receiveShadow = true;
      barrierInst.frustumCulled = false;
      scene.add(barrierInst);
    }
  });

  const dummy = new THREE.Object3D();

  function update(roadDistance) {
    updateRailRibbon(leftRail, roadDistance);
    updateRailRibbon(rightRail, roadDistance);

    const basePostS = Math.floor(roadDistance / POST_SPACING) * POST_SPACING;
    let idx = 0;

    for (let i = -8; i < POST_PAIRS - 8; i++) {
      const s = basePostS + i * POST_SPACING;
      const z = roadDistance - s;
      if (z < -2600 || z > 260) continue;

      const f = getRoadFrameInto(_frame, roadDistance, z);
      for (const side of [-1, 1]) {
        if (idx >= POST_PAIRS * 2) break;
        dummy.position.set(f.x + side * POST_X, f.y + 0.56, z);
        dummy.rotation.set(0, f.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(f.x + side * (RAIL_X - 0.06), f.y + 0.94, z);
        dummy.updateMatrix();
        reflInst.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }

    postInst.count = idx;
    reflInst.count = idx;
    postInst.instanceMatrix.needsUpdate = true;
    reflInst.instanceMatrix.needsUpdate = true;

    if (barrierInst) {
      const bSpacing = 12;
      const baseB = Math.floor(roadDistance / bSpacing) * bSpacing;
      let bIdx = 0;
      for (let i = -4; i < BARRIER_PAIRS + 20 && bIdx < BARRIER_PAIRS * 2 - 1; i++) {
        const s = baseB + i * bSpacing;
        const z = roadDistance - s;
        if (z < -420 || z > 120) continue;
        const bio = getHighwayBiomeAtDistanceInto(_biome, s);
        if (bio.viaductWeight < 0.35 && bio.canyonWeight < 0.45) continue;
        const f = getRoadFrameInto(_frame, roadDistance, z);
        for (const side of [-1, 1]) {
          // Place outside guardrail line (19.62) so concrete Jersey barriers never clip W-beam!
          dummy.position.set(f.x + side * 20.55, f.y - 0.04, z);
          dummy.rotation.set(0, f.yaw, 0);
          dummy.scale.set(1.0, 1.0, 1.35);
          dummy.updateMatrix();
          barrierInst.setMatrixAt(bIdx++, dummy.matrix);
        }
      }
      barrierInst.count = bIdx;
      barrierInst.instanceMatrix.needsUpdate = true;
    }
  }

  return { update };
}
