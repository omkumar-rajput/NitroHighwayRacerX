import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';
import { ROAD_HALF_WIDTH } from '../config/cars.js';

const SLICE_COUNT = 162;
const SLICE_STEP = 20; // covers +280 to -2960m (no empty horizon behind garage camera)
const START_Z = 280;
const RAIL_X = ROAD_HALF_WIDTH + 0.55;
const POST_X = ROAD_HALF_WIDTH + 0.7;

/**
 * 120Hz-optimized curved W-beam highway guardrails using continuous 3D ribbon geometry
 * + InstancedMesh I-beam posts and retroreflectors (4 draw calls total).
 */
export function createGuardrailAsset(scene) {
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xa1aab5,
    metalness: 0.82,
    roughness: 0.28,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.36,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const rows = SLICE_COUNT + 1;

  function createBeamRibbon(sideSign) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(rows * 2 * 3);
    const norm = new Float32Array(rows * 2 * 3);
    const nx = sideSign < 0 ? 0.92 : -0.92;
    const ny = 0.38;
    for (let i = 0; i < rows * 2; i++) {
      norm[i * 3] = nx;
      norm[i * 3 + 1] = ny;
      norm[i * 3 + 2] = 0;
    }
    const idx = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
    geo.setIndex(idx);
    const mat = steelMat.clone();
    mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return geo;
  }

  const leftBeamGeo = createBeamRibbon(-1);
  const rightBeamGeo = createBeamRibbon(1);

  // Instanced I-beam posts & orange retroreflectors (150 pairs = 300 instances in 2 draw calls!)
  const POST_COUNT = 162;
  const POST_SPACING = 20;
  const TOTAL_SPAN = POST_COUNT * POST_SPACING;

  const postInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 1.0, 0.18),
    postMat,
    POST_COUNT * 2
  );
  postInstanced.frustumCulled = false;
  scene.add(postInstanced);

  const reflInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.08, 0.12, 0.24),
    reflectorMat,
    POST_COUNT * 2
  );
  reflInstanced.frustumCulled = false;
  scene.add(reflInstanced);

  const postZs = [];
  for (let i = 0; i < POST_COUNT; i++) {
    postZs.push(START_Z - 12 - i * POST_SPACING);
  }

  const dummy = new THREE.Object3D();

  function updateBeam(geo, sideSign, i, z, f) {
    const pos = geo.attributes.position.array;
    const base = i * 6;
    const x = f.x + sideSign * RAIL_X;
    const yBase = f.y - sideSign * RAIL_X * f.bank;
    pos[base] = x;
    pos[base + 1] = yBase + 0.52;
    pos[base + 2] = z;
    pos[base + 3] = x;
    pos[base + 4] = yBase + 0.92;
    pos[base + 5] = z;
  }

  function update(roadDistance, worldAdvance) {
    const snapZ = roadDistance % SLICE_STEP;

    for (let i = 0; i <= SLICE_COUNT; i++) {
      const z = START_Z + snapZ - i * SLICE_STEP;
      const f = getRoadFrame(roadDistance, z);
      updateBeam(leftBeamGeo, -1, i, z, f);
      updateBeam(rightBeamGeo, 1, i, z, f);
    }

    leftBeamGeo.attributes.position.needsUpdate = true;
    rightBeamGeo.attributes.position.needsUpdate = true;

    let idx = 0;
    for (let i = 0; i < POST_COUNT; i++) {
      postZs[i] += worldAdvance;
      if (postZs[i] > START_Z) postZs[i] -= TOTAL_SPAN;

      const z = postZs[i];
      const f = getRoadFrame(roadDistance, z);

      for (const side of [-POST_X, POST_X]) {
        const inward = side < 0 ? 1 : -1;
        const yBase = f.y - side * f.bank;

        dummy.position.set(f.x + side, yBase + 0.5, z);
        dummy.rotation.set(f.pitch, f.yaw, -f.bank);
        dummy.updateMatrix();
        postInstanced.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(f.x + side + inward * 0.22, yBase + 0.88, z);
        dummy.updateMatrix();
        reflInstanced.setMatrixAt(idx, dummy.matrix);

        idx++;
      }
    }

    postInstanced.instanceMatrix.needsUpdate = true;
    reflInstanced.instanceMatrix.needsUpdate = true;
  }

  return { update };
}
