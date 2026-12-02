import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

/**
 * Brushed Galvanized W-Beam Highway Guardrail & Reflective Delineator System.
 * Uses PBR metalness & dynamic environment reflections for crisp metallic highlights.
 */
export function createGuardrailAsset(scene) {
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
    geo.setAttribute('position', posAttr);
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, railMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);

    return { geo, posAttr, xOffset };
  }

  const leftRail = buildRailRibbon(-RAIL_X);
  const rightRail = buildRailRibbon(RAIL_X);

  function updateRailRibbon(ribbon, roadDistance) {
    const pos = ribbon.posAttr.array;
    for (let i = 0; i < SLICE_COUNT; i++) {
      const z = START_Z - i * SLICE_STEP;
      const f = getRoadFrame(roadDistance, z);
      const pIdx = i * 6;
      pos[pIdx] = f.x + ribbon.xOffset;
      pos[pIdx + 1] = f.y + 0.42;
      pos[pIdx + 2] = z;
      pos[pIdx + 3] = f.x + ribbon.xOffset;
      pos[pIdx + 4] = f.y + 1.02;
      pos[pIdx + 5] = z;
    }
    ribbon.posAttr.needsUpdate = true;
    ribbon.geo.computeVertexNormals();
  }

  const POST_PAIRS = 140;
  const POST_SPACING = 20;
  const postInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.18, 1.16, 0.24),
    postMat,
    POST_PAIRS * 2
  );
  postInst.castShadow = true;
  postInst.frustumCulled = false;
  scene.add(postInst);

  const reflInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.14, 0.28),
    reflMat,
    POST_PAIRS * 2
  );
  reflInst.frustumCulled = false;
  scene.add(reflInst);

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

      const f = getRoadFrame(roadDistance, z);
      for (const side of [-1, 1]) {
        if (idx >= POST_PAIRS * 2) break;
        dummy.position.set(f.x + side * POST_X, f.y + 0.56, z);
        dummy.rotation.set(0, f.yaw, 0);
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
  }

  return { update };
}
