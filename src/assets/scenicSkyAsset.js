import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getRoadFrameInto, getHighwayBiomeAtDistanceInto, createRoadFrame, createBiomeResult } from '../core/roadSpline.js';
import { ridgedTerrainHeight } from '../core/terrainMath.js';

function normColoredGeo(geo, hex, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, ry = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
  if (ry) g.rotateY(ry);
  if (x || y || z) g.translate(x, y, z);
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const cnt = g.attributes.position.count;
  const arr = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function normPlainGeo(geo, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (tx || ty || tz) g.translate(tx, ty, tz);
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/**
 * Forza-style scenic valley assets:
 * 1. Colorful Hot Air Balloons with glowing propane burners & gentle sway
 * 2. Giant Modern Wind Turbines with spinning 3-blade rotors
 */
export function createScenicSkyAsset(scene) {
  // Per-frame scratch result for the road helper (zero-alloc hot loop).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  // ======================
  // HOT AIR BALLOONS
  // ======================
  const balloonPalettes = [
    [0xef4444, 0xfbbf24, 0x3b82f6],
    [0x10b981, 0xf97316, 0xf8fafc],
    [0x8b5cf6, 0xec4899, 0xfacc15],
    [0x06b6d4, 0xf43f5e, 0xfef08a],
  ];

  const balloons = [];
  const envelopeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.54 });
  const basketMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const burnerMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });

  // Build single instanced basket+ropes mesh & single instanced burner mesh (saves 36 draw calls!)
  const rigParts = [normColoredGeo(new THREE.BoxGeometry(2.4, 1.8, 2.4), 0x78350f, 0, 0, 0)];
  for (const rx of [-0.95, 0.95]) {
    for (const rz of [-0.95, 0.95]) {
      rigParts.push(normColoredGeo(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 5), 0xd6d3d1, rx, 1.9, rz));
    }
  }
  const rigInst = new THREE.InstancedMesh(mergeGeometries(rigParts, false), basketMat, 6);
  const burnerInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 8, 8), burnerMat, 6);
  rigInst.frustumCulled = false;
  burnerInst.frustumCulled = false;
  scene.add(rigInst, burnerInst);

  for (let i = 0; i < 6; i++) {
    const pal = balloonPalettes[i % balloonPalettes.length];
    // Smooth 14-point LatheGeometry teardrop hot-air balloon envelope with vertical gore striping
    const profilePts = [
      new THREE.Vector2(1.9, 4.1),
      new THREE.Vector2(3.6, 5.4),
      new THREE.Vector2(5.6, 7.6),
      new THREE.Vector2(7.1, 10.6),
      new THREE.Vector2(7.7, 13.8),
      new THREE.Vector2(7.3, 16.8),
      new THREE.Vector2(5.8, 19.6),
      new THREE.Vector2(3.5, 21.6),
      new THREE.Vector2(0.4, 22.6),
    ];
    const envGeo = new THREE.LatheGeometry(profilePts, 24).toNonIndexed();
    envGeo.computeVertexNormals();
    const pos = envGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const c0 = new THREE.Color(pal[0]);
    const c1 = new THREE.Color(pal[1]);
    const c2 = new THREE.Color(pal[2]);
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k);
      const y = pos.getY(k);
      const z = pos.getZ(k);
      const ang = Math.atan2(z, x) + Math.PI;
      const gore = Math.floor((ang / (Math.PI * 2)) * 12) % 2;
      let col = gore === 0 ? c0 : c2;
      if (y > 9.4 && y < 13.4) col = c1;
      else if (y < 6.5) col = c2;
      // Subtle vertical gore crease darkening
      const rib = 0.88 + 0.12 * Math.abs(Math.sin((ang / (Math.PI * 2)) * 12 * Math.PI));
      cols[k * 3] = col.r * rib;
      cols[k * 3 + 1] = col.g * rib;
      cols[k * 3 + 2] = col.b * rib;
    }
    envGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const group = new THREE.Mesh(envGeo, envelopeMat);
    const side = i % 2 === 0 ? -1 : 1;
    const baseY = 58 + (i % 3) * 24;
    group.position.set(side * (75 + Math.random() * 140), baseY, -380 - i * 440);
    scene.add(group);

    balloons.push({
      group,
      baseY,
      phase: Math.random() * Math.PI * 2,
      burnPhase: Math.random() * 6,
    });
  }

  // ======================
  // WIND TURBINES (2 InstancedMeshes, tapered airfoil blades + sculpted rounded nacelle + plinth!)
  // ======================
  const turbineWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.3,
    metalness: 0.25,
  });
  const turbines = [];
  const TURBINE_COUNT = 10;
  const TURBINE_SPACING = 290;
  const TOTAL_TURBINE_SPAN = TURBINE_COUNT * TURBINE_SPACING;

  const towerMerged = mergeGeometries([
    normPlainGeo(new THREE.CylinderGeometry(2.2, 2.8, 4.0, 12), 0, -6.5, 0),
    normPlainGeo(new THREE.CylinderGeometry(0.62, 1.52, 48, 16), 0, 16, 0),
    normPlainGeo(new THREE.CapsuleGeometry(1.18, 3.0, 6, 12), 0, 40.5, 0.3, Math.PI / 2),
  ], false);
  // Real tapered aerodynamic airfoil blades (wide root chord -> slender swept tip!)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.48, 0);
  bladeShape.lineTo(0.48, 0);
  bladeShape.lineTo(0.62, 4.2);
  bladeShape.lineTo(0.32, 12.8);
  bladeShape.lineTo(0.08, 18.2);
  bladeShape.lineTo(-0.08, 18.2);
  bladeShape.lineTo(-0.34, 12.8);
  bladeShape.lineTo(-0.56, 4.2);
  bladeShape.closePath();
  const baseBladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 1 });
  baseBladeGeo.translate(0, 0.3, -0.07);
  const rotorParts = [normPlainGeo(new THREE.ConeGeometry(1.05, 2.5, 16), 0, 0, 0.4, Math.PI / 2)];
  for (let b = 0; b < 3; b++) {
    const ang = (b * Math.PI * 2) / 3;
    const bg = normPlainGeo(baseBladeGeo, 0, 0, 0, 0, 0.16, 0);
    bg.rotateZ(ang);
    rotorParts.push(bg);
  }
  const rotorMerged = mergeGeometries(rotorParts, false);

  const turbineTowerInst = new THREE.InstancedMesh(towerMerged, turbineWhiteMat, TURBINE_COUNT);
  const turbineRotorInst = new THREE.InstancedMesh(rotorMerged, turbineWhiteMat, TURBINE_COUNT);
  turbineTowerInst.frustumCulled = false;
  turbineRotorInst.frustumCulled = false;
  scene.add(turbineTowerInst, turbineRotorInst);

  for (let i = 0; i < TURBINE_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    turbines.push({
      offsetX: side * (98 + Math.random() * 48),
      z: -240 - i * TURBINE_SPACING,
      yaw: side < 0 ? 0.35 : -0.35,
      rotorAngle: Math.random() * Math.PI * 2,
      spinSpeed: 1.1 + Math.random() * 0.6,
    });
  }

  let timeAcc = 0;
  const _dummy = new THREE.Object3D();
  const _rotorOffset = new THREE.Matrix4().makeTranslation(0, 40.5, 3.0);
  const _spinMat = new THREE.Matrix4();
  const _baseMat = new THREE.Matrix4();

  function update(roadDistance, worldAdvance, dt, speed, step) {
    timeAcc += dt;

    let bBurnIdx = 0;
    for (let i = 0; i < balloons.length; i++) {
      const b = balloons[i];
      b.group.position.z += worldAdvance * 0.55 + speed * 0.4 * step;
      const f = getRoadFrameInto(_frame, roadDistance, b.group.position.z);
      b.group.position.y = f.y + b.baseY + Math.sin(timeAcc * 0.7 + b.phase) * 3.2;
      b.group.rotation.z = Math.sin(timeAcc * 0.5 + b.phase) * 0.04;
      b.group.rotation.y += 0.002 * step;
      b.group.updateMatrix();
      rigInst.setMatrixAt(i, b.group.matrix);

      const burn = Math.sin(timeAcc * 1.4 + b.burnPhase) > 0.35;
      if (burn) {
        _dummy.position.set(0, 3.1, 0);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(0.85 + Math.random() * 0.4);
        _dummy.updateMatrix();
        _baseMat.multiplyMatrices(b.group.matrix, _dummy.matrix);
        burnerInst.setMatrixAt(bBurnIdx++, _baseMat);
      }

      if (b.group.position.z > 140) {
        b.group.position.z = -2450 - Math.random() * 450;
      }
    }
    rigInst.instanceMatrix.needsUpdate = true;
    burnerInst.count = bBurnIdx;
    burnerInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < turbines.length; i++) {
      const t = turbines[i];
      t.z += worldAdvance;
      t.rotorAngle += t.spinSpeed * dt;
      if (t.z > 120) {
        t.z -= TOTAL_TURBINE_SPAN;
      }
      const f = getRoadFrameInto(_frame, roadDistance, t.z);
      const s = roadDistance - t.z;
      const sideSign = Math.sign(t.offsetX) || 1;
      const bio = getHighwayBiomeAtDistanceInto(_biome, s);
      let tDist = Math.max(38, Math.abs(t.offsetX) - 19.4);
      if (bio.riverPresence > 0.12 && Math.sign(bio.riverCenterOffset) === sideSign) {
        const riverOuter = Math.abs(bio.riverCenterOffset) + bio.riverHalfWidth - 19.4 + 22;
        if (tDist < riverOuter) tDist = riverOuter;
      }
      const th = ridgedTerrainHeight(tDist, s, sideSign);
      _dummy.position.set(f.x + sideSign * (19.4 + tDist), f.y + th - 2.8, t.z);
      _dummy.rotation.set(0, t.yaw, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      turbineTowerInst.setMatrixAt(i, _dummy.matrix);

      _baseMat.multiplyMatrices(_dummy.matrix, _rotorOffset);
      _spinMat.makeRotationZ(t.rotorAngle);
      _baseMat.multiply(_spinMat);
      turbineRotorInst.setMatrixAt(i, _baseMat);
    }
    turbineTowerInst.instanceMatrix.needsUpdate = true;
    turbineRotorInst.instanceMatrix.needsUpdate = true;
  }

  return { update };
}
