import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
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
    color: 0xc2cad4,
    metalness: 0.86,
    roughness: 0.34,
    envMapIntensity: 1.25,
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

  function buildRailRibbon(xOffset) {
    const vertCount = SLICE_COUNT * 2;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const indices = [];
    for (let i = 0; i < SLICE_COUNT - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, c, b, b, c, d);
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
      const pIdx = i * 6;
      pos[pIdx] = f.x + ribbon.xOffset;
      pos[pIdx + 1] = f.y + 0.42;
      pos[pIdx + 2] = z;
      pos[pIdx + 3] = f.x + ribbon.xOffset;
      pos[pIdx + 4] = f.y + 1.02;
      pos[pIdx + 5] = z;

      // Analytical inward normal (zero computeVertexNormals per frame!)
      const nx = sideInward * Math.cos(f.yaw);
      const nz = sideInward * Math.sin(f.yaw);
      norm[pIdx] = nx;
      norm[pIdx + 1] = 0.2;
      norm[pIdx + 2] = nz;
      norm[pIdx + 3] = nx;
      norm[pIdx + 4] = 0.2;
      norm[pIdx + 5] = nz;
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

  // Photogrammetry Concrete Jersey Barriers along viaduct & canyon zones (near budget: 24 pairs <= 420m)
  const BARRIER_PAIRS = 24;
  let barrierInst = null;
  envLoader.load('./assets/models/env/concrete_road_barrier_02.glb', (gltf) => {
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
          dummy.position.set(f.x + side * 19.15, f.y + 0.02, z);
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
