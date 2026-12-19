import * as THREE from 'three';
import { getRoadFrameInto, createRoadFrame } from '../core/roadSpline.js';

/**
 * Curve-aligned highway cobra-head LED streetlights with dynamic road light pools.
 */
export function createStreetlightAsset(scene, concretePBR) {
  // Per-frame scratch result for the road helper (zero-alloc hot loop).
  const _frame = createRoadFrame();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.78,
    roughness: 0.32,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    roughness: 0.85,
  });
  const fixtureMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.7,
    roughness: 0.35,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7ed,
    emissive: 0xffdca8,
    emissiveIntensity: 0.15,
    roughness: 0.15,
  });

  const POLE_SPACING = 110;
  const PAIR_COUNT = 28;
  const TOTAL_POLE_COUNT = PAIR_COUNT * 2;
  const TOTAL_SPAN = POLE_SPACING * PAIR_COUNT;
  const poles = [];

  const plinthInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 10), baseMat, TOTAL_POLE_COUNT);
  const shaftInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 10.2, 12), poleMat, TOTAL_POLE_COUNT);
  const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), poleMat, TOTAL_POLE_COUNT);
  const housingInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.22, 0.62), fixtureMat, TOTAL_POLE_COUNT);
  const bulbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.08, 0.46), lampBulbMat, TOTAL_POLE_COUNT);

  shaftInst.castShadow = true;
  for (const inst of [plinthInst, shaftInst, armInst, housingInst, bulbInst]) {
    inst.frustumCulled = false;
    scene.add(inst);
  }

  // Precompute local matrices for left (inward = +1) and right (inward = -1) poles
  const localPlinthMat = new THREE.Matrix4().makeTranslation(0, 0.25, 0);
  const localShaftMat = new THREE.Matrix4().makeTranslation(0, 5.4, 0);
  const localArmMats = {
    1: new THREE.Matrix4().compose(new THREE.Vector3(2.15, 10.55, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.08)), new THREE.Vector3(1, 1, 1)),
    [-1]: new THREE.Matrix4().compose(new THREE.Vector3(-2.15, 10.55, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.08)), new THREE.Vector3(1, 1, 1)),
  };
  const localHousingMats = {
    1: new THREE.Matrix4().makeTranslation(4.2, 10.68, 0),
    [-1]: new THREE.Matrix4().makeTranslation(-4.2, 10.68, 0),
  };
  const localBulbMats = {
    1: new THREE.Matrix4().makeTranslation(4.2, 10.54, 0),
    [-1]: new THREE.Matrix4().makeTranslation(-4.2, 10.54, 0),
  };

  for (let i = 0; i < PAIR_COUNT; i++) {
    const z = -i * POLE_SPACING;
    for (const side of [-21.2, 21.2]) {
      poles.push({
        side,
        inward: side < 0 ? 1 : -1,
        z,
        whooshed: false,
        x: side,
        y: 0,
      });
    }
  }

  const dummy = new THREE.Object3D();
  const tmpMat = new THREE.Matrix4();

  const poolLights = [];
  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xffcf87, 0, 72, 1.45);
    scene.add(pl);
    poolLights.push(pl);
  }

  function update(roadDistance, worldAdvance, speedRatio, sound, isDarkOrRain) {
    for (let idx = 0; idx < poles.length; idx++) {
      const pole = poles[idx];
      pole.z += worldAdvance;
      if (!pole.whooshed && pole.z > 0) {
        pole.whooshed = true;
        sound.playRoadsideWhoosh(pole.side < 0 ? -0.75 : 0.75, speedRatio * 0.8);
      }
      if (pole.z > 280) {
        pole.z -= TOTAL_SPAN;
        pole.whooshed = false;
      }
      const f = getRoadFrameInto(_frame, roadDistance, pole.z);
      pole.x = f.x + pole.side;
      pole.y = f.y;

      dummy.position.set(pole.x, pole.y, pole.z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.updateMatrix();

      tmpMat.multiplyMatrices(dummy.matrix, localPlinthMat);
      plinthInst.setMatrixAt(idx, tmpMat);

      tmpMat.multiplyMatrices(dummy.matrix, localShaftMat);
      shaftInst.setMatrixAt(idx, tmpMat);

      tmpMat.multiplyMatrices(dummy.matrix, localArmMats[pole.inward]);
      armInst.setMatrixAt(idx, tmpMat);

      tmpMat.multiplyMatrices(dummy.matrix, localHousingMats[pole.inward]);
      housingInst.setMatrixAt(idx, tmpMat);

      tmpMat.multiplyMatrices(dummy.matrix, localBulbMats[pole.inward]);
      bulbInst.setMatrixAt(idx, tmpMat);
    }

    plinthInst.instanceMatrix.needsUpdate = true;
    shaftInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    housingInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;

    const intensity = isDarkOrRain ? 210 : 0;
    let assigned = 0;
    for (const pole of poles) {
      if (assigned >= poolLights.length) break;
      if (pole.z <= 20 && pole.z > -380) {
        poolLights[assigned].position.set(pole.x + pole.inward * 3.6, pole.y + 9.8, pole.z);
        poolLights[assigned].intensity = intensity;
        assigned++;
      }
    }
    for (let i = assigned; i < poolLights.length; i++) {
      poolLights[i].intensity = 0;
    }
  }

  return { lampBulbMat, update };
}
