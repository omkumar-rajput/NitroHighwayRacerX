import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

/**
 * Curve-aligned highway cobra-head LED streetlights with dynamic road light pools.
 */
export function createStreetlightAsset(scene, concretePBR) {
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
  const TOTAL_SPAN = POLE_SPACING * PAIR_COUNT;
  const poles = [];

  for (let i = 0; i < PAIR_COUNT; i++) {
    const z = -i * POLE_SPACING;
    for (const side of [-21.2, 21.2]) {
      const inward = side < 0 ? 1 : -1;
      const group = new THREE.Group();

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.9, 10), baseMat);
      plinth.position.y = 0.25;
      plinth.castShadow = true;
      group.add(plinth);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 10.2, 12), poleMat);
      shaft.position.y = 5.4;
      shaft.castShadow = true;
      group.add(shaft);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.16, 0.16), poleMat);
      arm.position.set(inward * 2.15, 10.55, 0);
      arm.rotation.z = inward * 0.08;
      group.add(arm);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.62), fixtureMat);
      housing.position.set(inward * 4.2, 10.68, 0);
      group.add(housing);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.46), lampBulbMat);
      bulb.position.set(inward * 4.2, 10.54, 0);
      group.add(bulb);

      group.userData = { side, z, whooshed: false };
      scene.add(group);
      poles.push(group);
    }
  }

  const poolLights = [];
  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xffcf87, 0, 55, 1.8);
    scene.add(pl);
    poolLights.push(pl);
  }

  function update(roadDistance, worldAdvance, speedRatio, sound, isDarkOrRain) {
    for (const pole of poles) {
      pole.userData.z += worldAdvance;
      if (!pole.userData.whooshed && pole.userData.z > 0) {
        pole.userData.whooshed = true;
        sound.playRoadsideWhoosh(pole.userData.side < 0 ? -0.75 : 0.75, speedRatio * 0.8);
      }
      if (pole.userData.z > 280) {
        pole.userData.z -= TOTAL_SPAN;
        pole.userData.whooshed = false;
      }
      const f = getRoadFrame(roadDistance, pole.userData.z);
      pole.position.set(f.x + pole.userData.side, f.y, pole.userData.z);
      pole.rotation.set(0, f.yaw, 0);
    }

    const intensity = isDarkOrRain ? 24 : 0;
    let assigned = 0;
    for (const pole of poles) {
      if (assigned >= poolLights.length) break;
      if (pole.userData.z <= 20 && pole.userData.z > -380) {
        const inward = pole.userData.side < 0 ? 1 : -1;
        poolLights[assigned].position.set(pole.position.x + inward * 3.6, pole.position.y + 9.8, pole.userData.z);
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
