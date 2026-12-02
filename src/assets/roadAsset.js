import * as THREE from 'three';
import { createHighwaySignTexture } from '../textures/pbrGenerator.js';
import { getRoadFrame } from '../core/roadSpline.js';
import { ROAD_HALF_WIDTH } from '../config/cars.js';

const SLICE_COUNT = 180;
const SLICE_STEP = 18; // spans z = +270 down to z = -2970 (zero white back-void in Garage!)
const START_Z = 270;
const MARKER_LANES = [-9.5, 0, 9.5]; // 3 lane divider strips -> broad 4-lane highway

/**
 * Creates an infinite dynamic 3D curved, banked, and elevated highway ribbon:
 * - PBR Asphalt deck + Raised Concrete Curbs
 * - Curve-following center lane markers & glowing cat's-eye studs
 * - Curve-following overhead steel truss highway gantries
 */
export function createRoadAsset(scene, asphaltPBR, concretePBR) {
  // Disable texture repeat offset hack because UVs scroll natively with world distance `s`!
  asphaltPBR.map.repeat.set(1, 1);
  asphaltPBR.normalMap.repeat.set(1, 1);
  asphaltPBR.roughnessMap.repeat.set(1, 1);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltPBR.map,
    normalMap: asphaltPBR.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: asphaltPBR.roughnessMap,
    roughness: 0.72,
    metalness: 0.06,
  });

  // Dynamic 3D Asphalt Ribbon (2 vertices per slice: left -14, right +14)
  const rowCount = SLICE_COUNT + 1;
  const roadGeo = new THREE.BufferGeometry();
  const roadPos = new Float32Array(rowCount * 2 * 3);
  const roadNormals = new Float32Array(rowCount * 2 * 3);
  const roadUV = new Float32Array(rowCount * 2 * 2);
  const roadIndices = [];

  for (let i = 0; i < SLICE_COUNT; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    roadIndices.push(a, b, c, b, d, c);
  }
  roadGeo.setAttribute('position', new THREE.BufferAttribute(roadPos, 3));
  roadGeo.setAttribute('normal', new THREE.BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.BufferAttribute(roadUV, 2));
  roadGeo.setIndex(roadIndices);

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.frustumCulled = false;
  scene.add(roadMesh);

  // Dynamic 3D Raised Concrete Shoulder Curbs (Left & Right ribbons)
  const curbMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    roughness: 0.86,
  });

  function createCurbRibbon() {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(rowCount * 4 * 3);
    const uv = new Float32Array(rowCount * 4 * 2);
    const idx = [];
    for (let i = 0; i < SLICE_COUNT; i++) {
      const r0 = i * 4;
      const r1 = (i + 1) * 4;
      // inner face, top face, outer face
      for (let q = 0; q < 3; q++) {
        idx.push(r0 + q, r0 + q + 1, r1 + q, r0 + q + 1, r1 + q + 1, r1 + q);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, curbMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return geo;
  }

  const leftCurbGeo = createCurbRibbon();
  const rightCurbGeo = createCurbRibbon();

  // Curve-aligned center dashed lane markers & reflective cat's-eye studs (2 InstancedMesh draw calls!)
  const markerMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const MARKER_COUNT = 180;
  const MARKER_SPACING = 18;
  const MARKER_TOTAL = MARKER_COUNT * MARKER_SPACING;

  const markerInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.36, 0.04, 7.2),
    markerMat,
    MARKER_COUNT * MARKER_LANES.length
  );
  markerInstanced.frustumCulled = false;
  scene.add(markerInstanced);

  const studInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.24, 0.06, 0.28),
    studMat,
    MARKER_COUNT * 3
  );
  studInstanced.frustumCulled = false;
  scene.add(studInstanced);

  const markerZs = [];
  for (let i = 0; i < MARKER_COUNT; i++) {
    markerZs.push(START_Z - i * MARKER_SPACING);
  }
  const dummy = new THREE.Object3D();

  // Checkered Start / Finish Arch for Closed-Circuit Maps
  const finishGateGroup = new THREE.Group();
  const checkerCanvas = document.createElement('canvas');
  checkerCanvas.width = 512;
  checkerCanvas.height = 128;
  const cctx = checkerCanvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 128; y += sq) {
    for (let x = 0; x < 512; x += sq) {
      cctx.fillStyle = ((x / sq + y / sq) % 2 === 0) ? '#ffffff' : '#0f172a';
      cctx.fillRect(x, y, sq, sq);
    }
  }
  cctx.fillStyle = 'rgba(14, 165, 233, 0.9)';
  cctx.fillRect(110, 34, 292, 60);
  cctx.fillStyle = '#ffffff';
  cctx.font = 'bold 34px Arial, sans-serif';
  cctx.textAlign = 'center';
  cctx.fillText('START / FINISH', 256, 76);

  const checkerTex = new THREE.CanvasTexture(checkerCanvas);
  checkerTex.colorSpace = THREE.SRGBColorSpace;
  const checkerMat = new THREE.MeshStandardMaterial({
    map: checkerTex,
    emissiveMap: checkerTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  const fgMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 });
  for (const fx of [-(ROAD_HALF_WIDTH + 1.4), ROAD_HALF_WIDTH + 1.4]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.4, 0.9), fgMat);
    p.position.set(fx, 4.7, 0);
    p.castShadow = true;
    finishGateGroup.add(p);
  }
  const bannerBox = new THREE.Mesh(new THREE.BoxGeometry((ROAD_HALF_WIDTH + 1.4) * 2, 2.4, 0.7), checkerMat);
  bannerBox.position.set(0, 8.6, 0);
  finishGateGroup.add(bannerBox);

  const roadLineStrip = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 2.4), checkerMat);
  roadLineStrip.rotation.x = -Math.PI / 2;
  roadLineStrip.position.y = 0.045;
  finishGateGroup.add(roadLineStrip);

  finishGateGroup.visible = false;
  scene.add(finishGateGroup);

  // Overhead Steel Truss Highway Gantries
  const gantries = [];
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.35 });
  const signConfigs = [
    ['95', 'NITRO BAY  ·  DOWNTOWN', 'EXIT 1  —  1/2 MILE'],
    ['95', 'PACIFIC COAST HWY', 'STAY IN LANE  ·  EXPRESS'],
    ['101', 'APEX SUMMIT  ·  AIRPORT', 'NEXT EXIT  —  1 MILE'],
  ];

  const GANTRY_SPACING = 950;
  for (let i = 0; i < signConfigs.length; i++) {
    const g = new THREE.Group();
    const gSide = ROAD_HALF_WIDTH + 1.6;
    for (const sx of [-gSide, gSide]) {
      const footing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.4, 1.3), curbMat);
      footing.position.set(sx, 0.2, 0);
      footing.castShadow = true;
      g.add(footing);

      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 9.4, 12), trussMat);
      col.position.set(sx, 4.7, 0);
      col.castShadow = true;
      g.add(col);
    }

    const spanW = gSide * 2 + 0.8;
    const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.28, 0.4), trussMat);
    upperBeam.position.set(0, 9.2, 0);
    upperBeam.castShadow = true;
    g.add(upperBeam);

    const lowerBeam = new THREE.Mesh(new THREE.BoxGeometry(spanW, 0.28, 0.4), trussMat);
    lowerBeam.position.set(0, 8.0, 0);
    lowerBeam.castShadow = true;
    g.add(lowerBeam);

    for (let bx = -ROAD_HALF_WIDTH; bx <= ROAD_HALF_WIDTH; bx += 3.1) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), trussMat);
      strut.position.set(bx, 8.6, 0);
      g.add(strut);
    }

    const [route, dest, distText] = signConfigs[i];
    const signTex = createHighwaySignTexture(route, dest, distText);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.1,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(14.5, 4.5, 0.25), signMat);
    signBoard.position.set(0, 8.4, 0.38);
    signBoard.castShadow = true;
    g.add(signBoard);

    g.userData = { z: -420 - i * GANTRY_SPACING, whooshed: false };
    scene.add(g);
    gantries.push(g);
  }

  function updateCurbSide(geo, sideSign, i, z, s, frame) {
    const pos = geo.attributes.position.array;
    const uv = geo.attributes.uv.array;
    const base = i * 12;
    const uBase = i * 8;

    const innerX = sideSign * (ROAD_HALF_WIDTH - 0.1);
    const outerX = sideSign * (ROAD_HALF_WIDTH + 0.55);
    const yBot = frame.y - 0.1;
    const yTop = frame.y + 0.19;
    const bankInner = -innerX * frame.bank;
    const bankOuter = -outerX * frame.bank;

    const pts =
      sideSign < 0
        ? [
            [outerX, yBot + bankOuter],
            [outerX, yTop + bankOuter],
            [innerX, yTop + bankInner],
            [innerX, yBot + bankInner],
          ]
        : [
            [innerX, yBot + bankInner],
            [innerX, yTop + bankInner],
            [outerX, yTop + bankOuter],
            [outerX, yBot + bankOuter],
          ];

    for (let k = 0; k < 4; k++) {
      pos[base + k * 3] = frame.x + pts[k][0];
      pos[base + k * 3 + 1] = pts[k][1];
      pos[base + k * 3 + 2] = z;
      uv[uBase + k * 2] = k * 0.25;
      uv[uBase + k * 2 + 1] = s / 16;
    }
  }

  function update(roadDistance, worldAdvance, speedRatio, sound, closedLapLength = 0) {
    // Anchor slice Z coordinates in integer multiples of SLICE_STEP so the mesh grid
    // stays stable and asphalt texture scrolls continuously via `s`!
    const snapZ = roadDistance % SLICE_STEP;

    for (let i = 0; i <= SLICE_COUNT; i++) {
      const z = START_Z + snapZ - i * SLICE_STEP;
      const s = roadDistance - z;
      const frame = getRoadFrame(roadDistance, z);

      const pIdx = i * 6;
      const uIdx = i * 4;

      const bankLeft = ROAD_HALF_WIDTH * frame.bank;
      const bankRight = -ROAD_HALF_WIDTH * frame.bank;

      // Left edge (-19)
      roadPos[pIdx] = frame.x - ROAD_HALF_WIDTH;
      roadPos[pIdx + 1] = frame.y + bankLeft;
      roadPos[pIdx + 2] = z;

      // Right edge (+19)
      roadPos[pIdx + 3] = frame.x + ROAD_HALF_WIDTH;
      roadPos[pIdx + 4] = frame.y + bankRight;
      roadPos[pIdx + 5] = z;

      // Smooth analytic surface normal
      const nx = frame.bank;
      const ny = 1.0;
      const nz = frame.dyds;
      const invL = 1 / Math.hypot(nx, ny, nz);
      roadNormals[pIdx] = nx * invL;
      roadNormals[pIdx + 1] = ny * invL;
      roadNormals[pIdx + 2] = nz * invL;
      roadNormals[pIdx + 3] = nx * invL;
      roadNormals[pIdx + 4] = ny * invL;
      roadNormals[pIdx + 5] = nz * invL;

      const v = s / 32;
      roadUV[uIdx] = 0;
      roadUV[uIdx + 1] = v;
      roadUV[uIdx + 2] = 1;
      roadUV[uIdx + 3] = v;

      updateCurbSide(leftCurbGeo, -1, i, z, s, frame);
      updateCurbSide(rightCurbGeo, 1, i, z, s, frame);
    }

    roadGeo.attributes.position.needsUpdate = true;
    roadGeo.attributes.normal.needsUpdate = true;
    roadGeo.attributes.uv.needsUpdate = true;
    leftCurbGeo.attributes.position.needsUpdate = true;
    leftCurbGeo.attributes.uv.needsUpdate = true;
    rightCurbGeo.attributes.position.needsUpdate = true;
    rightCurbGeo.attributes.uv.needsUpdate = true;
    if (!leftCurbGeo.attributes.normal) {
      leftCurbGeo.computeVertexNormals();
      rightCurbGeo.computeVertexNormals();
    }

    let markerIdx = 0;
    let studIdx = 0;
    for (let i = 0; i < MARKER_COUNT; i++) {
      markerZs[i] += worldAdvance;
      if (markerZs[i] > START_Z + 6) markerZs[i] -= MARKER_TOTAL;

      const mz = markerZs[i];
      const f = getRoadFrame(roadDistance, mz);
      for (const mx of MARKER_LANES) {
        dummy.position.set(f.x + mx, f.y + 0.025 - mx * f.bank, mz);
        dummy.rotation.set(f.pitch, f.yaw, -f.bank);
        dummy.updateMatrix();
        markerInstanced.setMatrixAt(markerIdx++, dummy.matrix);
      }

      const sz = mz + 9;
      const fs = getRoadFrame(roadDistance, sz);
      for (const sx of MARKER_LANES) {
        dummy.position.set(fs.x + sx, fs.y + 0.03 - sx * fs.bank, sz);
        dummy.rotation.set(fs.pitch, fs.yaw, -fs.bank);
        dummy.updateMatrix();
        studInstanced.setMatrixAt(studIdx++, dummy.matrix);
      }
    }

    markerInstanced.instanceMatrix.needsUpdate = true;
    studInstanced.instanceMatrix.needsUpdate = true;

    const totalGantrySpan = signConfigs.length * GANTRY_SPACING;
    for (const g of gantries) {
      g.userData.z += worldAdvance;
      if (!g.userData.whooshed && g.userData.z > 0) {
        g.userData.whooshed = true;
        sound.playGantryWhoosh(speedRatio);
      }
      if (g.userData.z > 270) {
        g.userData.z -= totalGantrySpan;
        g.userData.whooshed = false;
      }
      const f = getRoadFrame(roadDistance, g.userData.z);
      g.position.set(f.x, f.y, g.userData.z);
      g.rotation.set(0, f.yaw, 0);
    }

    if (closedLapLength > 0) {
      const progress = ((roadDistance % closedLapLength) + closedLapLength) % closedLapLength;
      let gateZ = -(closedLapLength - progress);
      if (progress < 160) gateZ = progress;
      const visible = gateZ <= 240 && gateZ >= -2400;
      finishGateGroup.visible = visible;
      if (visible) {
        const fg = getRoadFrame(roadDistance, gateZ);
        finishGateGroup.position.set(fg.x, fg.y, gateZ);
        finishGateGroup.rotation.set(fg.pitch, fg.yaw, -fg.bank);
      }
    } else {
      finishGateGroup.visible = false;
    }
  }

  return { roadMat, update };
}
