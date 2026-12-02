import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';
import { ridgedTerrainHeight } from './terrainAsset.js';

/**
 * Advanced Mountain Valley Environment:
 * - Instanced Mountain Village & Chalet Night Lights along foothills & ridges
 * - Blinking Peak Radio/Aviation Beacon Towers
 * - Shimmering Alpine Cliff Waterfalls
 * - Live Random Landslides & Rockslides (tumbling boulders + rising dust plumes)
 */
export function createMountainDecorAsset(scene, glowTexture) {
  const dummy = new THREE.Object3D();

  // 1. Mountain Village & Chalet Window Lights (160 instanced warm lights)
  const VILLAGE_COUNT = 160;
  const chaletGeo = new THREE.BoxGeometry(2.4, 1.5, 2.4);
  const chaletMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0xffb347,
    emissiveIntensity: 0.1,
    roughness: 0.65,
  });
  const chaletInst = new THREE.InstancedMesh(chaletGeo, chaletMat, VILLAGE_COUNT);
  chaletInst.frustumCulled = false;
  scene.add(chaletInst);

  const WINDOW_COUNT = 160;
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const winInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.7, 2.55), winMat, WINDOW_COUNT);
  winInst.frustumCulled = false;
  scene.add(winInst);

  const villages = [];
  const VILLAGE_SPAN = 2800;
  for (let i = 0; i < VILLAGE_COUNT; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const distFromRoad = 38 + Math.random() * 145;
    const z = 180 - (i / VILLAGE_COUNT) * VILLAGE_SPAN;
    villages.push({
      sideSign,
      distFromRoad,
      z,
      yaw: Math.random() * Math.PI,
      scale: 0.9 + Math.random() * 1.1,
    });
  }

  // 2. High-Peak Radio Towers with Blinking Red Aviation Beacons (14 towers)
  const TOWER_COUNT = 14;
  const TOWER_SPAN = 2800;
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.35 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const towers = [];
  for (let i = 0; i < TOWER_COUNT; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const tg = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.75, 28, 8), towerMat);
    mast.position.y = 14;
    tg.add(mast);

    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), beaconMat);
    strobe.position.y = 28.5;
    tg.add(strobe);

    tg.userData = {
      sideSign,
      distFromRoad: 175 + Math.random() * 160,
      z: -120 - i * (TOWER_SPAN / TOWER_COUNT),
      strobe,
    };
    scene.add(tg);
    towers.push(tg);
  }

  // 3. Alpine Cliff Waterfalls (8 cascades)
  const FALL_COUNT = 8;
  const FALL_SPAN = 2800;
  const fallMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  });
  const waterfalls = [];
  for (let i = 0; i < FALL_COUNT; i++) {
    const sideSign = i % 2 === 0 ? 1 : -1;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 68), fallMat);
    fall.userData = {
      sideSign,
      distFromRoad: 72 + Math.random() * 45,
      z: -240 - i * (FALL_SPAN / FALL_COUNT),
    };
    scene.add(fall);
    waterfalls.push(fall);
  }

  // 4. Random Active Landslides & Rockslides (tumbling mountain boulders + dust sprites)
  const BOULDER_COUNT = 22;
  const boulderGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x6b645c,
    roughness: 0.92,
    flatShading: true,
  });
  const boulders = [];
  const slideDustSprites = [];

  for (let i = 0; i < BOULDER_COUNT; i++) {
    const mesh = new THREE.Mesh(boulderGeo, boulderMat);
    const scale = 1.0 + Math.random() * 1.45;
    mesh.scale.set(scale * 1.15, scale * 0.9, scale);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);

    let dust = null;
    if (glowTexture) {
      dust = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xa89f91,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      dust.visible = false;
      scene.add(dust);
      slideDustSprites.push(dust);
    }

    boulders.push({
      mesh,
      dust,
      active: false,
      sideSign: i % 2 === 0 ? -1 : 1,
      distFromRoad: 65,
      z: -600,
      yOffset: 0,
      velDown: 0,
      velIn: 0,
      rotSpeedX: (Math.random() - 0.5) * 6,
      rotSpeedZ: (Math.random() - 0.5) * 6,
      scale,
      settledTimer: 0,
    });
  }

  let landslideCooldown = 2.5;
  let timeAcc = 0;

  function triggerLandslide(roadDistance) {
    const sideSign = Math.random() < 0.5 ? -1 : 1;
    const baseZ = -320 - Math.random() * 380;
    let spawned = 0;

    for (const b of boulders) {
      if (b.active) continue;
      b.active = true;
      b.sideSign = sideSign;
      b.distFromRoad = 55 + Math.random() * 55;
      b.z = baseZ + (Math.random() - 0.5) * 28;
      b.yOffset = 8 + Math.random() * 12;
      b.velDown = 0;
      b.velIn = 14 + Math.random() * 16;
      b.settledTimer = 0;
      b.mesh.visible = true;
      if (b.dust) {
        b.dust.visible = true;
        b.dust.material.opacity = 0.55;
      }

      spawned++;
      if (spawned >= 6) break;
    }

    return spawned > 0;
  }

  function update(roadDistance, worldAdvance, dt, isNightLight, isSnow) {
    timeAcc += dt;
    const beaconBlink = Math.sin(timeAcc * 5.2) > 0;

    // Illuminate mountain chalets & village lights warmly at sunset, midnight, rain & snow
    const nightBoost = isNightLight ? 1.0 : 0.08;
    chaletMat.emissiveIntensity = isNightLight ? 0.55 : 0.04;
    winInst.visible = isNightLight;
    beaconMat.color.setHex(beaconBlink ? 0xff2222 : 0x550000);
    boulderMat.color.setHex(isSnow ? 0x94a3b8 : 0x6b645c);

    // 1. Update Village Chalets & Glowing Windows
    for (let i = 0; i < VILLAGE_COUNT; i++) {
      const v = villages[i];
      v.z += worldAdvance;
      if (v.z > 280) v.z -= VILLAGE_SPAN;

      const s = roadDistance - v.z;
      const f = getRoadFrame(roadDistance, v.z);
      const lx = v.sideSign * (19.4 + v.distFromRoad);
      const terrainH = ridgedTerrainHeight(v.distFromRoad, s, v.sideSign);

      dummy.position.set(f.x + lx, f.y + terrainH + 0.6 * v.scale, v.z);
      dummy.rotation.set(0, v.yaw + f.yaw, 0);
      dummy.scale.setScalar(v.scale);
      dummy.updateMatrix();
      chaletInst.setMatrixAt(i, dummy.matrix);

      if (isNightLight) {
        dummy.position.y += 0.25 * v.scale;
        winInst.setMatrixAt(i, dummy.matrix);
      }
    }
    chaletInst.instanceMatrix.needsUpdate = true;
    if (isNightLight) winInst.instanceMatrix.needsUpdate = true;

    // 2. Peak Aviation Towers
    for (const t of towers) {
      t.userData.z += worldAdvance;
      if (t.userData.z > 280) t.userData.z -= TOWER_SPAN;
      const z = t.userData.z;
      const s = roadDistance - z;
      const f = getRoadFrame(roadDistance, z);
      const terrainH = ridgedTerrainHeight(t.userData.distFromRoad, s, t.userData.sideSign);
      t.position.set(f.x + t.userData.sideSign * (19.4 + t.userData.distFromRoad), f.y + terrainH - 1.5, z);
      t.userData.strobe.visible = beaconBlink || nightBoost > 0.5;
    }

    // 3. Waterfalls
    fallMat.opacity = isSnow ? 0.35 : 0.52 + Math.sin(timeAcc * 4) * 0.08;
    for (const wf of waterfalls) {
      wf.userData.z += worldAdvance;
      if (wf.userData.z > 280) wf.userData.z -= FALL_SPAN;
      const z = wf.userData.z;
      const s = roadDistance - z;
      const f = getRoadFrame(roadDistance, z);
      const terrainH = ridgedTerrainHeight(wf.userData.distFromRoad * 0.55, s, wf.userData.sideSign);
      wf.position.set(
        f.x + wf.userData.sideSign * (19.4 + wf.userData.distFromRoad),
        f.y + terrainH + 22,
        z
      );
      wf.rotation.y = f.yaw - wf.userData.sideSign * 0.7;
      wf.rotation.z = wf.userData.sideSign * 0.35;
    }

    // 4. Periodic Landslides & Rockslides
    landslideCooldown -= dt;
    let rockslideTriggered = false;
    if (landslideCooldown <= 0) {
      landslideCooldown = 5.5 + Math.random() * 5.0;
      rockslideTriggered = triggerLandslide(roadDistance);
    }

    for (const b of boulders) {
      if (!b.active) continue;
      b.z += worldAdvance;
      if (b.z > 160) {
        b.active = false;
        b.mesh.visible = false;
        if (b.dust) b.dust.visible = false;
        continue;
      }

      const s = roadDistance - b.z;
      const f = getRoadFrame(roadDistance, b.z);

      if (b.distFromRoad > 1.8) {
        b.distFromRoad = Math.max(1.8, b.distFromRoad - b.velIn * dt);
        b.velDown += 24 * dt;
        b.yOffset -= b.velDown * dt;
        if (b.yOffset < 0) {
          b.yOffset = 0;
          b.velDown = -b.velDown * 0.42; // rocky bounce down slope
        }
        b.mesh.rotation.x += b.rotSpeedX * dt;
        b.mesh.rotation.z += b.rotSpeedZ * dt;
      } else {
        b.settledTimer += dt;
        b.yOffset = 0;
      }

      const terrainH = ridgedTerrainHeight(b.distFromRoad, s, b.sideSign);
      const bx = f.x + b.sideSign * (19.4 + b.distFromRoad);
      const by = f.y + Math.max(0.2, terrainH) + b.yOffset + b.scale * 0.45;
      b.mesh.position.set(bx, by, b.z);

      if (b.dust) {
        const dustAlpha = b.distFromRoad > 2.0 ? 0.45 : Math.max(0, 0.45 - b.settledTimer * 0.28);
        b.dust.position.set(bx, by + 1.8, b.z);
        const dScale = 5.5 + (65 - b.distFromRoad) * 0.08;
        b.dust.scale.set(dScale, dScale, 1);
        b.dust.material.opacity = dustAlpha;
      }
    }

    return { rockslideTriggered };
  }

  return { update };
}
