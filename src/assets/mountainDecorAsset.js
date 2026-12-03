import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';
import { ridgedTerrainHeight } from './terrainAsset.js';

/**
 * Generates a realistic 4-legged tapered high-voltage steel lattice transmission tower
 * using merged BoxGeometry struts & cross-arms cleanly in a single InstancedMesh draw call.
 */
function buildLatticePylonGeometry() {
  const parts = [];
  const H = 28;
  const baseSpread = 2.6;
  const topSpread = 0.72;

  const pushBox = (w, h, d, x, y, z, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    parts.push(g);
  };

  // 4 slanted corner legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const dx = sx * (baseSpread - topSpread);
      const dz = sz * (baseSpread - topSpread);
      const len = Math.sqrt(H * H + dx * dx + dz * dz);
      const rx = -sz * 0.068;
      const rz = sx * 0.068;
      pushBox(0.24, len, 0.24, sx * (baseSpread + topSpread) * 0.5, H * 0.5, sz * (baseSpread + topSpread) * 0.5, rx, rz);
    }
  }

  // Horizontal structural ring girts & diagonal X-braces up the tower
  for (let tier = 0; tier < 5; tier++) {
    const t = (tier + 0.5) / 5;
    const y = t * 23;
    const sp = baseSpread + (topSpread - baseSpread) * t;
    pushBox(sp * 2, 0.16, 0.16, 0, y, -sp);
    pushBox(sp * 2, 0.16, 0.16, 0, y, sp);
    pushBox(0.16, 0.16, sp * 2, -sp, y, 0);
    pushBox(0.16, 0.16, sp * 2, sp, y, 0);
  }

  // Upper spire cone & twin cross-arm assemblies
  pushBox(12.4, 0.26, 0.36, 0, 21.5, 0);
  pushBox(9.6, 0.24, 0.32, 0, 25.4, 0);
  pushBox(0.26, 4.2, 0.26, 0, 27.2, 0);

  // Merge non-indexed geometries cleanly
  let totalVerts = 0;
  const nonIndexed = parts.map((p) => {
    const ni = p.index ? p.toNonIndexed() : p;
    totalVerts += ni.attributes.position.count;
    return ni;
  });

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    const pArr = g.attributes.position.array;
    const nArr = g.attributes.normal.array;
    pos.set(pArr, offset * 3);
    norm.set(nArr, offset * 3);
    offset += g.attributes.position.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return merged;
}

/**
 * Sculpted multi-octave craggy granite boulder geometry replacing low-poly dodecahedrons.
 */
function buildCraggyBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const strata = Math.sin(x * 3.1 + y * 2.4) * Math.cos(z * 2.9 - x * 1.7) * 0.24;
    const chip = Math.sin(y * 7.2 + z * 5.8) * 0.1;
    const flatten = y < 0 ? 0.72 : 1.0;
    const r = 1.0 + strata + chip;
    pos.setXYZ(i, x * r, y * r * flatten, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Advanced AAA Valley & Mountain World Dressing:
 * - Pitched-roof Alpine Mountain Chalets & Warm Night Windows
 * - Steel 4-Legged Lattice High-Voltage Transmission Towers
 * - Peak Aviation Beacon Towers
 * - Craggy Sculpted Granite Cliff Boulders & Scree
 * - Frothy Cliff Waterfalls, Distant Skyline & Active Mountain Landslides
 */
export function createMountainDecorAsset(scene, glowTexture) {
  const dummy = new THREE.Object3D();

  // 1. Pitched-Roof Mountain Chalets & Glowing Windows
  const VILLAGE_COUNT = 160;
  const chaletGeo = new THREE.BoxGeometry(2.6, 1.5, 2.8);
  const chaletMat = new THREE.MeshStandardMaterial({
    color: 0x3f4752,
    emissive: 0xffb347,
    emissiveIntensity: 0.08,
    roughness: 0.72,
  });
  const chaletInst = new THREE.InstancedMesh(chaletGeo, chaletMat, VILLAGE_COUNT);
  chaletInst.castShadow = true;
  chaletInst.frustumCulled = false;
  scene.add(chaletInst);

  const roofGeo = new THREE.ConeGeometry(2.3, 1.25, 4);
  roofGeo.rotateY(Math.PI / 4);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x452b1f, roughness: 0.85 });
  const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, VILLAGE_COUNT);
  roofInst.frustumCulled = false;
  scene.add(roofInst);

  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const winInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.72, 2.9), winMat, VILLAGE_COUNT);
  winInst.frustumCulled = false;
  scene.add(winInst);

  const villages = [];
  const VILLAGE_SPAN = 2800;
  for (let i = 0; i < VILLAGE_COUNT; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const distFromRoad = 44 + Math.random() * 145;
    const z = 180 - (i / VILLAGE_COUNT) * VILLAGE_SPAN;
    villages.push({
      sideSign,
      distFromRoad,
      z,
      yaw: Math.random() * Math.PI,
      scale: 0.9 + Math.random() * 1.05,
    });
  }

  // 2. Peak Aviation Towers with Blinking Red Beacons
  const TOWER_COUNT = 14;
  const TOWER_SPAN = 2800;
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.82, roughness: 0.34 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const towers = [];
  for (let i = 0; i < TOWER_COUNT; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const tg = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.72, 28, 8), towerMat);
    mast.position.y = 14;
    tg.add(mast);

    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), beaconMat);
    strobe.position.y = 28.5;
    tg.add(strobe);

    tg.userData = {
      sideSign,
      distFromRoad: 175 + Math.random() * 165,
      z: -120 - i * (TOWER_SPAN / TOWER_COUNT),
      strobe,
    };
    scene.add(tg);
    towers.push(tg);
  }

  // 3. Detailed 4-Legged Steel Lattice Transmission Towers (18 towers)
  const PYLON_COUNT = 18;
  const PYLON_SPAN = 3200;
  const pylonGeo = buildLatticePylonGeometry();
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x5f6b7a,
    metalness: 0.85,
    roughness: 0.36,
  });
  const pylonInst = new THREE.InstancedMesh(pylonGeo, pylonMat, PYLON_COUNT);
  pylonInst.castShadow = true;
  pylonInst.frustumCulled = false;
  scene.add(pylonInst);

  const pylons = [];
  for (let i = 0; i < PYLON_COUNT; i++) {
    pylons.push({
      sideSign: i % 2 === 0 ? -1 : 1,
      distFromRoad: 50 + (i % 3) * 16,
      z: 140 - i * (PYLON_SPAN / PYLON_COUNT),
    });
  }

  // 4. Sculpted Craggy Granite Boulders & Cliff Outcrops (120 clusters)
  const ROCK_COUNT = 120;
  const ROCK_SPAN = 2200;
  const craggyGeo = buildCraggyBoulderGeometry();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x5c5852,
    roughness: 0.92,
    metalness: 0.04,
  });
  const rockInst = new THREE.InstancedMesh(craggyGeo, rockMat, ROCK_COUNT);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockInst.frustumCulled = false;
  scene.add(rockInst);

  const rocks = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    rocks.push({
      sideSign: i % 2 === 0 ? -1 : 1,
      distFromRoad: 4.5 + Math.random() * 26,
      z: 200 - (i / ROCK_COUNT) * ROCK_SPAN,
      sx: 1.0 + Math.random() * 2.4,
      sy: 0.65 + Math.random() * 1.5,
      sz: 0.95 + Math.random() * 2.1,
      rx: (Math.random() - 0.5) * 0.4,
      ry: Math.random() * Math.PI * 2,
    });
  }

  // 5. Distant Valley Skyline Silhouettes (42 far urban towers)
  const SKYLINE_COUNT = 42;
  const SKYLINE_SPAN = 3400;
  const skylineGeo = new THREE.BoxGeometry(11, 1, 11);
  const skylineMat = new THREE.MeshStandardMaterial({
    color: 0x262f3d,
    emissive: 0xffd180,
    emissiveIntensity: 0.04,
    roughness: 0.72,
    metalness: 0.28,
  });
  const skylineInst = new THREE.InstancedMesh(skylineGeo, skylineMat, SKYLINE_COUNT);
  skylineInst.frustumCulled = false;
  scene.add(skylineInst);

  const skylines = [];
  for (let i = 0; i < SKYLINE_COUNT; i++) {
    skylines.push({
      sideSign: i % 3 === 0 ? -1 : 1,
      distFromRoad: 245 + Math.random() * 285,
      z: 100 - (i / SKYLINE_COUNT) * SKYLINE_SPAN,
      height: 18 + Math.random() * 62,
      width: 0.8 + Math.random() * 1.4,
    });
  }

  // 6. Alpine Cliff Waterfalls
  const FALL_COUNT = 8;
  const FALL_SPAN = 2800;
  const fallMat = new THREE.MeshBasicMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const waterfalls = [];
  for (let i = 0; i < FALL_COUNT; i++) {
    const sideSign = i % 2 === 0 ? 1 : -1;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 68), fallMat);
    fall.userData = {
      sideSign,
      distFromRoad: 72 + Math.random() * 45,
      z: -240 - i * (FALL_SPAN / FALL_COUNT),
    };
    scene.add(fall);
    waterfalls.push(fall);
  }

  // 7. Live Random Landslides & Rockslides
  const BOULDER_COUNT = 22;
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x6b645c,
    roughness: 0.92,
  });
  const boulders = [];

  for (let i = 0; i < BOULDER_COUNT; i++) {
    const mesh = new THREE.Mesh(craggyGeo, boulderMat);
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

  function triggerLandslide() {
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

    const nightBoost = isNightLight ? 1.0 : 0.08;
    chaletMat.emissiveIntensity = isNightLight ? 0.65 : 0.04;
    skylineMat.emissiveIntensity = isNightLight ? 0.42 : 0.02;
    roofMat.color.setHex(isSnow ? 0xdbeafe : 0x452b1f);
    winInst.visible = isNightLight;
    beaconMat.color.setHex(beaconBlink ? 0xff2222 : 0x550000);
    boulderMat.color.setHex(isSnow ? 0x94a3b8 : 0x6b645c);
    rockMat.color.setHex(isSnow ? 0x94a3b8 : 0x5c5852);

    // 1. Pitched-roof Chalets & Glowing Windows
    for (let i = 0; i < VILLAGE_COUNT; i++) {
      const v = villages[i];
      v.z += worldAdvance;
      if (v.z > 280) v.z -= VILLAGE_SPAN;

      const s = roadDistance - v.z;
      const f = getRoadFrame(roadDistance, v.z);
      const lx = v.sideSign * (19.4 + v.distFromRoad);
      const terrainH = ridgedTerrainHeight(v.distFromRoad, s, v.sideSign);

      dummy.position.set(f.x + lx, f.y + terrainH + 0.55 * v.scale, v.z);
      dummy.rotation.set(0, v.yaw + f.yaw, 0);
      dummy.scale.setScalar(v.scale);
      dummy.updateMatrix();
      chaletInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(f.x + lx, f.y + terrainH + 1.85 * v.scale, v.z);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);

      if (isNightLight) {
        dummy.position.set(f.x + lx, f.y + terrainH + 0.72 * v.scale, v.z);
        dummy.updateMatrix();
        winInst.setMatrixAt(i, dummy.matrix);
      }
    }
    chaletInst.instanceMatrix.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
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

    // 3. 4-Legged Lattice Pylons
    for (let i = 0; i < PYLON_COUNT; i++) {
      const p = pylons[i];
      p.z += worldAdvance;
      if (p.z > 260) p.z -= PYLON_SPAN;
      const s = roadDistance - p.z;
      const f = getRoadFrame(roadDistance, p.z);
      const th = ridgedTerrainHeight(p.distFromRoad, s, p.sideSign);
      dummy.position.set(f.x + p.sideSign * (19.4 + p.distFromRoad), f.y + th - 1.2, p.z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylonInst.setMatrixAt(i, dummy.matrix);
    }
    pylonInst.instanceMatrix.needsUpdate = true;

    // 4. Sculpted Craggy Granite Boulders
    for (let i = 0; i < ROCK_COUNT; i++) {
      const r = rocks[i];
      r.z += worldAdvance;
      if (r.z > 240) r.z -= ROCK_SPAN;
      const s = roadDistance - r.z;
      const f = getRoadFrame(roadDistance, r.z);
      const th = ridgedTerrainHeight(r.distFromRoad, s, r.sideSign);
      dummy.position.set(f.x + r.sideSign * (19.5 + r.distFromRoad), f.y + th + r.sy * 0.28, r.z);
      dummy.rotation.set(r.rx, r.ry, 0);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;

    // 5. Distant Skyline Silhouettes
    for (let i = 0; i < SKYLINE_COUNT; i++) {
      const sk = skylines[i];
      sk.z += worldAdvance * 0.72;
      if (sk.z > 280) sk.z -= SKYLINE_SPAN;
      const s = roadDistance - sk.z;
      const f = getRoadFrame(roadDistance, sk.z);
      const th = ridgedTerrainHeight(sk.distFromRoad, s, sk.sideSign) * 0.35;
      dummy.position.set(f.x + sk.sideSign * (24 + sk.distFromRoad), f.y + th + sk.height * 0.4, sk.z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(sk.width, sk.height, sk.width);
      dummy.updateMatrix();
      skylineInst.setMatrixAt(i, dummy.matrix);
    }
    skylineInst.instanceMatrix.needsUpdate = true;

    // 6. Waterfalls
    fallMat.opacity = isSnow ? 0.35 : 0.48 + Math.sin(timeAcc * 4) * 0.08;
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

    // 7. Periodic Landslides & Rockslides
    landslideCooldown -= dt;
    let rockslideTriggered = false;
    if (landslideCooldown <= 0) {
      landslideCooldown = 5.5 + Math.random() * 5.0;
      rockslideTriggered = triggerLandslide();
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

      if (b.distFromRoad > 2.2) {
        b.distFromRoad = Math.max(2.2, b.distFromRoad - b.velIn * dt);
        b.velDown += 24 * dt;
        b.yOffset -= b.velDown * dt;
        if (b.yOffset < 0) {
          b.yOffset = 0;
          b.velDown = -b.velDown * 0.42;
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
        const dustAlpha = b.distFromRoad > 2.4 ? 0.45 : Math.max(0, 0.45 - b.settledTimer * 0.28);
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
