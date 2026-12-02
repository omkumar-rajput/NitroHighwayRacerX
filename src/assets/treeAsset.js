import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';
import { createFoliageClusterTexture } from '../textures/pbrGenerator.js';
import { ridgedTerrainHeight } from './terrainAsset.js';

/**
 * Helper: build a star-crossed volumetric leaf/needle cluster geometry
 * so each foliage instance catches light and casts organic shadows from any angle.
 */
function buildFoliageCrownGeometry(tiers, baseRadius, height, isPine) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertOffset = 0;

  for (let t = 0; t < tiers; t++) {
    const frac = t / Math.max(1, tiers - 1);
    const tierY = isPine ? frac * height * 0.78 + height * 0.22 : height * (0.35 + frac * 0.42);
    const tierR = isPine ? baseRadius * (1.0 - frac * 0.68) : baseRadius * (0.78 + Math.sin(frac * Math.PI) * 0.34);
    const cardH = isPine ? height * (0.44 - frac * 0.16) : height * 0.56;
    const planes = isPine ? 3 : 3;

    for (let p = 0; p < planes; p++) {
      const yaw = (p / planes) * Math.PI + t * 0.55;
      const tilt = isPine ? 0.26 : (p % 2 === 0 ? 0.22 : -0.18);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const corners = [
        [-tierR, -cardH * 0.45, 0],
        [tierR, -cardH * 0.45, 0],
        [tierR, cardH * 0.55, 0],
        [-tierR, cardH * 0.55, 0],
      ];
      const cUvs = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ];

      for (let k = 0; k < 4; k++) {
        const [cx, cy, cz] = corners[k];
        const ty = cy * cosT - cz * sinT;
        const tz = cy * sinT + cz * cosT;
        const rx = cx * cosY - tz * sinY;
        const rz = cx * sinY + tz * cosY;

        positions.push(rx, tierY + ty, rz);
        normals.push(-sinY * 0.35, 0.85, cosY * 0.35);
        uvs.push(cUvs[k][0], cUvs[k][1]);
      }

      indices.push(
        vertOffset,
        vertOffset + 1,
        vertOffset + 2,
        vertOffset,
        vertOffset + 2,
        vertOffset + 3
      );
      vertOffset += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * AAA Instanced Vegetation System (only 4 GPU draw calls):
 * - 210 Tapered Mountain Pines (multi-tier bough cards + bark trunks)
 * - 115 Spreading Roadside Deciduous / Olive Oaks
 * - 320 Wind-Swaying Shrubs & Wild Grass Tuft Clusters
 * Respects graphics preset foliageRatio (LOW/HIGH/ULTRA) dynamically.
 */
export function createTreeAsset(scene, barkPBR) {
  const foliageTex = createFoliageClusterTexture();
  const dummy = new THREE.Object3D();

  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    roughness: 0.94,
    metalness: 0.02,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    map: foliageTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.86,
    metalness: 0.01,
    envMapIntensity: 0.55,
  });

  // 1. Combined Tree Trunks (210 Pines + 115 Broadleaf = 325 trunks)
  const PINE_MAX = 210;
  const OAK_MAX = 115;
  const TREE_MAX = PINE_MAX + OAK_MAX;
  const GRASS_MAX = 320;
  const SPAN = 2100;

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.38, 6.2, 6);
  trunkGeo.translate(0, 3.1, 0);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, TREE_MAX);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  trunkInst.frustumCulled = false;
  scene.add(trunkInst);

  const pineCrownGeo = buildFoliageCrownGeometry(4, 3.3, 9.6, true);
  const pineInst = new THREE.InstancedMesh(pineCrownGeo, foliageMat, PINE_MAX);
  pineInst.castShadow = true;
  pineInst.receiveShadow = true;
  pineInst.frustumCulled = false;
  scene.add(pineInst);

  const oakCrownGeo = buildFoliageCrownGeometry(3, 3.8, 7.2, false);
  const oakInst = new THREE.InstancedMesh(oakCrownGeo, foliageMat, OAK_MAX);
  oakInst.castShadow = true;
  oakInst.receiveShadow = true;
  oakInst.frustumCulled = false;
  scene.add(oakInst);

  const shrubGeo = buildFoliageCrownGeometry(2, 1.35, 1.85, false);
  const shrubInst = new THREE.InstancedMesh(shrubGeo, foliageMat, GRASS_MAX);
  shrubInst.receiveShadow = true;
  shrubInst.frustumCulled = false;
  scene.add(shrubInst);

  // Assign per-instance natural botanical color variations
  const tmpColor = new THREE.Color();
  const pinePalette = [0x24462c, 0x2d5434, 0x1e3c28, 0x355e3b];
  const oakPalette = [0x3d5c30, 0x4c6b34, 0x5d7236, 0x486238, 0x706c36];
  const shrubPalette = [0x4c6936, 0x5f743b, 0x3c582e, 0x6b7040];

  const trees = [];
  for (let i = 0; i < TREE_MAX; i++) {
    const isPine = i < PINE_MAX;
    const sideSign = Math.random() < 0.5 ? -1 : 1;
    const distFromRoad = isPine ? 11 + Math.random() * 112 : 4.2 + Math.random() * 44;
    const scale = isPine ? 0.85 + Math.random() * 1.15 : 0.78 + Math.random() * 0.75;
    const z = 140 - (i / TREE_MAX) * SPAN + (Math.random() - 0.5) * 14;
    const tree = {
      isPine,
      subIdx: isPine ? i : i - PINE_MAX,
      sideSign,
      distFromRoad,
      scale,
      z,
      yaw: Math.random() * Math.PI * 2,
      lean: (Math.random() - 0.5) * 0.08,
      whooshed: false,
      windPhase: Math.random() * 10,
    };
    trees.push(tree);

    if (isPine) {
      tmpColor.setHex(pinePalette[i % pinePalette.length]);
      pineInst.setColorAt(tree.subIdx, tmpColor);
    } else {
      tmpColor.setHex(oakPalette[i % oakPalette.length]);
      oakInst.setColorAt(tree.subIdx, tmpColor);
    }
  }
  if (pineInst.instanceColor) pineInst.instanceColor.needsUpdate = true;
  if (oakInst.instanceColor) oakInst.instanceColor.needsUpdate = true;

  const shrubs = [];
  for (let i = 0; i < GRASS_MAX; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    shrubs.push({
      sideSign,
      distFromRoad: 2.6 + Math.random() * 28,
      scale: 0.6 + Math.random() * 0.9,
      z: 150 - (i / GRASS_MAX) * SPAN + (Math.random() - 0.5) * 10,
      yaw: Math.random() * Math.PI * 2,
      windPhase: Math.random() * 12,
    });
    tmpColor.setHex(shrubPalette[i % shrubPalette.length]);
    shrubInst.setColorAt(i, tmpColor);
  }
  if (shrubInst.instanceColor) shrubInst.instanceColor.needsUpdate = true;

  let windTime = 0;

  function update(roadDistance, worldAdvance, speedRatio, playerLaneX, sound, foliageRatio = 1.0) {
    windTime += 0.016;
    const ratio = THREE.MathUtils.clamp(foliageRatio, 0.25, 1.0);
    const activePines = Math.max(20, Math.floor(PINE_MAX * ratio));
    const activeOaks = Math.max(12, Math.floor(OAK_MAX * ratio));
    const activeShrubs = Math.max(40, Math.floor(GRASS_MAX * ratio));

    pineInst.count = activePines;
    oakInst.count = activeOaks;
    trunkInst.count = activePines + activeOaks;
    shrubInst.count = activeShrubs;

    let trunkCursor = 0;

    for (let i = 0; i < TREE_MAX; i++) {
      const t = trees[i];
      t.z += worldAdvance;
      if (t.z > 140) {
        t.z -= SPAN;
        t.whooshed = false;
      }

      if (sound && t.distFromRoad < 24 && !t.whooshed && t.z > -4 && t.z < 12) {
        t.whooshed = true;
        const sideX = t.sideSign * (19.5 + t.distFromRoad);
        const pan = Math.max(-0.9, Math.min(0.9, (sideX - playerLaneX) / 22));
        sound.playRoadsideWhoosh(pan, speedRatio * 0.72);
      }

      const active = t.isPine ? t.subIdx < activePines : t.subIdx < activeOaks;
      if (!active) continue;

      const f = getRoadFrame(roadDistance, t.z);
      const s = roadDistance - t.z;
      const terrainH = ridgedTerrainHeight(t.distFromRoad, s, t.sideSign);
      const wx = f.x + t.sideSign * (19.4 + t.distFromRoad);
      const wy = f.y + terrainH - 0.35;
      const sway = Math.sin(windTime * 1.45 + t.windPhase) * 0.018;

      dummy.position.set(wx, wy, t.z);
      dummy.rotation.set(sway, t.yaw, t.lean + sway * 0.7);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();

      trunkInst.setMatrixAt(trunkCursor++, dummy.matrix);
      if (t.isPine) {
        pineInst.setMatrixAt(t.subIdx, dummy.matrix);
      } else {
        oakInst.setMatrixAt(t.subIdx, dummy.matrix);
      }
    }

    for (let i = 0; i < activeShrubs; i++) {
      const sh = shrubs[i];
      sh.z += worldAdvance;
      if (sh.z > 150) sh.z -= SPAN;

      const f = getRoadFrame(roadDistance, sh.z);
      const s = roadDistance - sh.z;
      const terrainH = ridgedTerrainHeight(sh.distFromRoad, s, sh.sideSign);
      const sway = Math.sin(windTime * 2.4 + sh.windPhase) * 0.045;

      dummy.position.set(
        f.x + sh.sideSign * (19.4 + sh.distFromRoad),
        f.y + terrainH - 0.12,
        sh.z
      );
      dummy.rotation.set(sway, sh.yaw, sway * 0.8);
      dummy.scale.set(sh.scale * 1.15, sh.scale, sh.scale * 1.15);
      dummy.updateMatrix();
      shrubInst.setMatrixAt(i, dummy.matrix);
    }

    trunkInst.instanceMatrix.needsUpdate = true;
    pineInst.instanceMatrix.needsUpdate = true;
    oakInst.instanceMatrix.needsUpdate = true;
    shrubInst.instanceMatrix.needsUpdate = true;
  }

  return { update };
}
