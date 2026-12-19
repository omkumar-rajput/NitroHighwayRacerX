import * as THREE from 'three';
import { getRoadFrameInto, createRoadFrame } from '../core/roadSpline.js';

/**
 * Low-flying Police / News Helicopter patrolling the highway valley
 * with spinning main & tail rotors, blinking nav beacons, and night searchlight.
 */
export function createHelicopterAsset(scene, envMap) {
  // Per-frame scratch result for the road helper (zero-alloc hot loop).
  const _frame = createRoadFrame();
  const heli = new THREE.Group();

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.7,
    roughness: 0.25,
    clearcoat: 0.85,
    envMap,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    metalness: 0.9,
    roughness: 0.06,
    envMap,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 });

  // Fuselage & nose canopy
  const fuselage = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 4.4), bodyMat);
  fuselage.castShadow = true;
  heli.add(fuselage);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.32, 3.8), stripeMat);
  stripe.position.y = -0.15;
  heli.add(stripe);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 12), glassMat);
  nose.scale.set(0.96, 0.85, 1.35);
  nose.position.set(0, 0.05, -2.0);
  heli.add(nose);

  // Tail boom & stabilizer
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, 4.8, 10), bodyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 0.35, 4.3);
  heli.add(tailBoom);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.9), bodyMat);
  fin.position.set(0, 0.85, 6.4);
  fin.rotation.x = 0.25;
  heli.add(fin);

  // Landing skids
  for (const sx of [-0.95, 0.95]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.0, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.25, -0.2);
    heli.add(skid);

    for (const sz of [-1.0, 1.0]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), metalMat);
      strut.position.set(sx * 0.82, -0.9, sz);
      strut.rotation.z = sx > 0 ? -0.35 : 0.35;
      heli.add(strut);
    }
  }

  // Spinning Main Rotor
  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.12, -0.2);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 10), metalMat);
  mainRotor.add(mast);

  const bladeGeo = new THREE.BoxGeometry(9.6, 0.05, 0.34);
  const blade1 = new THREE.Mesh(bladeGeo, metalMat);
  blade1.position.y = 0.25;
  mainRotor.add(blade1);
  const blade2 = new THREE.Mesh(bladeGeo, metalMat);
  blade2.position.y = 0.25;
  blade2.rotation.y = Math.PI / 2;
  mainRotor.add(blade2);
  heli.add(mainRotor);

  // Spinning Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.22, 0.95, 6.55);
  const tailBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.6, 0.14), metalMat);
  tailRotor.add(tailBlade1);
  const tailBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 1.6), metalMat);
  tailRotor.add(tailBlade2);
  heli.add(tailRotor);

  // Blinking navigation strobe
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), strobeMat);
  strobe.position.set(0, 1.55, 6.4);
  heli.add(strobe);

  // Night searchlight SpotLight
  const searchLight = new THREE.SpotLight(0xe0f2fe, 0, 180, Math.PI / 7, 0.55, 1.2);
  searchLight.position.set(0, -0.8, -1.8);
  searchLight.target.position.set(0, -34, -22);
  heli.add(searchLight);
  heli.add(searchLight.target);

  heli.position.set(-22, 34, -1450);
  scene.add(heli);

  let timeAcc = 0;
  let passedSoundPlayed = false;

  function update(roadDistance, worldAdvance, dt, step, isDarkOrRain, playerLaneX, sound) {
    timeAcc += dt;

    mainRotor.rotation.y += 22 * dt;
    tailRotor.rotation.x += 34 * dt;
    strobe.visible = Math.sin(timeAcc * 9.0) > 0.2;

    heli.position.z += worldAdvance - 0.65 * step;
    const f = getRoadFrameInto(_frame, roadDistance, heli.position.z);
    const localX = Math.sin(timeAcc * 0.45) * 26;

    heli.position.x = f.x + localX;
    heli.position.y = f.y + 32 + Math.sin(timeAcc * 0.9) * 2.5;
    heli.rotation.z = -Math.cos(timeAcc * 0.45) * 0.14;
    heli.rotation.y = f.yaw;
    heli.rotation.x = -0.08;

    searchLight.intensity = isDarkOrRain ? 18.0 : 0;
    searchLight.target.position.set(Math.sin(timeAcc * 1.4) * 14, -34, -24);

    if (!passedSoundPlayed && heli.position.z > -40 && heli.position.z < 15) {
      passedSoundPlayed = true;
      const pan = Math.max(-1, Math.min(1, (localX - playerLaneX) / 30));
      sound.playHeliPass(pan);
    }

    if (heli.position.z > 120) {
      heli.position.z = -2400 - Math.random() * 600;
      passedSoundPlayed = false;
    }
  }

  return { update };
}
