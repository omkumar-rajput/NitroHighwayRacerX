import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHd4kBaseUrl } from '../core/assetLoader.js';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');
const propLoader = new GLTFLoader();
propLoader.setDRACOLoader(dracoLoader);

function createBillboardTexture(bgColor, accentColor, headline, subline) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 28, 512);
  ctx.fillRect(996, 0, 28, 512);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 26, 952, 460);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 88px Arial, sans-serif';
  ctx.fillText(headline, 512, 230);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 46px Arial, sans-serif';
  ctx.fillText(subline, 512, 340);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Detailed roadside props along the highway meadow:
 * - Illuminated Highway Billboards
 * - Live Digital Radar Speed Signs showing the player's real-time km/h
 * - Granite Rock Outcrops
 */
export function createRoadsidePropsAsset(scene) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.84, roughness: 0.28 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5852, roughness: 0.92, metalness: 0.04 });

  // ======================
  // HIGHWAY BILLBOARDS
  // ======================
  const billboardConfigs = [
    ['#0f172a', '#38bdf8', 'NITRO X-GT', 'PURE ADRENALINE · 345 KM/H'],
    ['#1e1b4b', '#f97316', 'HORIZON APEX', 'HIGHWAY CHAMPIONSHIP'],
    ['#052e16', '#facc15', 'TURBO ZONE', 'WATCH FOR WEAVING TRAFFIC'],
    ['#18181b', '#ef4444', 'SPEED RADAR', 'CHECK YOUR VELOCITY AHEAD'],
  ];

  const billboards = [];
  const BILLBOARD_SPACING = 680;
  const TOTAL_BILLBOARD_SPAN = billboardConfigs.length * BILLBOARD_SPACING;

  for (let i = 0; i < billboardConfigs.length; i++) {
    const [bg, acc, title, sub] = billboardConfigs[i];
    const side = i % 2 === 0 ? -1 : 1;
    const g = new THREE.Group();

    const post = new THREE.BoxGeometry(0.82, 9.5, 0.72).translate(0, 4.75, -0.58).toNonIndexed();
    const frame = new THREE.BoxGeometry(11.6, 5.8, 0.45).translate(0, 9.6, 0).toNonIndexed();
    const struct = new THREE.Mesh(mergeGeometries([post, frame], false), steelMat);
    struct.castShadow = true;
    g.add(struct);

    const tex = createBillboardTexture(bg, acc, title, sub);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(11.0, 5.3),
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0.38,
        roughness: 0.35,
      })
    );
    face.position.set(0, 9.6, 0.25);
    g.add(face);

    g.userData = { offsetX: side * 29.5, z: -320 - i * BILLBOARD_SPACING, baseYaw: side < 0 ? 0.24 : -0.24 };
    scene.add(g);
    billboards.push(g);
  }

  // ======================
  // LIVE DIGITAL RADAR SPEED SIGNS (Weathered Galvanized Steel Gantry + Dot-Matrix LED Cabinet)
  // ======================
  const galvMat = new THREE.MeshStandardMaterial({ color: 0x8e969e, metalness: 0.78, roughness: 0.42, envMapIntensity: 0.9 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x262b31, metalness: 0.65, roughness: 0.48 });
  const concretePlinthMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.92, metalness: 0.04 });

  const radarCanvas = document.createElement('canvas');
  radarCanvas.width = 512;
  radarCanvas.height = 512;
  const rctx = radarCanvas.getContext('2d');
  const radarTex = new THREE.CanvasTexture(radarCanvas);
  radarTex.colorSpace = THREE.SRGBColorSpace;

  let lastDrawnKMH = -1;
  function updateRadarCanvas(speedKMH) {
    if (speedKMH === lastDrawnKMH) return;
    lastDrawnKMH = speedKMH;

    // Dark matte weathered aluminum reflective face (zero cartoon blue!)
    rctx.fillStyle = '#181c21';
    rctx.fillRect(0, 0, 512, 512);
    // Subtle retro-reflective micro-grime border + corner mounting rivets
    rctx.strokeStyle = '#cbd5e1';
    rctx.lineWidth = 10;
    rctx.strokeRect(18, 18, 476, 476);
    rctx.fillStyle = '#64748b';
    for (const [rx, ry] of [[38, 38], [474, 38], [38, 474], [474, 474]]) {
      rctx.beginPath(); rctx.arc(rx, ry, 7, 0, Math.PI * 2); rctx.fill();
    }
    // Top reflective header plate
    rctx.fillStyle = '#e5e7eb';
    rctx.fillRect(42, 42, 428, 86);
    rctx.fillStyle = '#111827';
    rctx.textAlign = 'center';
    rctx.font = 'bold 50px Arial, sans-serif';
    rctx.fillText('SPEED LIMIT', 256, 102);

    // Recessed LED dot-matrix dark bay
    rctx.fillStyle = '#090b0d';
    rctx.fillRect(44, 152, 424, 240);
    rctx.strokeStyle = '#334155';
    rctx.lineWidth = 4;
    rctx.strokeRect(44, 152, 424, 240);

    // Subtle LED matrix grid dots behind digits
    rctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let gx = 60; gx < 460; gx += 16) {
      for (let gy = 166; gy < 384; gy += 16) {
        rctx.fillRect(gx, gy, 6, 6);
      }
    }

    const fast = speedKMH >= 180;
    rctx.fillStyle = fast ? '#ff3b30' : '#ffb020';
    rctx.font = 'bold 172px monospace';
    rctx.fillText(String(speedKMH), 256, 330);

    rctx.fillStyle = fast ? '#ff6b4a' : '#d1d5db';
    rctx.font = 'bold 40px Arial, sans-serif';
    rctx.fillText(fast ? 'SLOW DOWN · KM/H' : 'YOUR SPEED · KM/H', 256, 456);

    radarTex.needsUpdate = true;
  }
  updateRadarCanvas(0);

  const radarMat = new THREE.MeshStandardMaterial({
    map: radarTex,
    emissiveMap: radarTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.34,
    metalness: 0.25,
  });

  const radarSigns = [];
  const RADAR_SPACING = 1150;
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    const poleGeos = [
      new THREE.CylinderGeometry(0.11, 0.135, 5.1, 8).translate(0, 2.75, -0.24).toNonIndexed(),
      new THREE.BoxGeometry(0.56, 0.10, 0.56).translate(0, 0.32, -0.24).toNonIndexed(),
      new THREE.BoxGeometry(0.18, 0.18, 0.42).translate(0, 3.6, -0.10).toNonIndexed(),
      new THREE.BoxGeometry(0.18, 0.18, 0.42).translate(0, 5.0, -0.10).toNonIndexed(),
      new THREE.BoxGeometry(3.4, 0.16, 0.16).translate(0, 3.6, -0.18).toNonIndexed(),
      new THREE.BoxGeometry(3.4, 0.16, 0.16).translate(0, 5.0, -0.18).toNonIndexed(),
    ];
    const struct = new THREE.Mesh(mergeGeometries(poleGeos, false), galvMat);
    struct.castShadow = true;
    g.add(struct);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.55, 8), concretePlinthMat);
    plinth.position.set(0, 0.08, -0.24);
    g.add(plinth);

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(3.55, 3.55, 0.32), cabinetMat);
    cabinet.position.set(0, 4.3, 0);
    cabinet.castShadow = true;
    g.add(cabinet);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.22, 3.22), radarMat);
    screen.position.set(0, 4.3, 0.17);
    g.add(screen);

    g.userData = { offsetX: 22.4, z: -520 - i * RADAR_SPACING };
    scene.add(g);
    radarSigns.push(g);
  }

  // ======================
  // PHOTOGRAMMETRY ROADSIDE BOULDERS (Poly Haven boulder_01 & rock_face_02)
  // ======================
  const ROCK_COUNT = 18;
  const ROCK_SPAN = 2200;
  const rocks = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    rocks.push({
      side,
      offsetX: side * (25.5 + Math.random() * 14),
      sx: 1.4 + Math.random() * 1.6,
      sy: 0.9 + Math.random() * 1.1,
      sz: 1.3 + Math.random() * 1.6,
      rotY: Math.random() * Math.PI * 2,
      z: -60 - i * (ROCK_SPAN / ROCK_COUNT),
    });
  }

  let roadsideRockInst = null;
  propLoader.load('./assets/models/env/boulder_01.glb', (gltf) => {
    let rGeo = null;
    let rMat = null;
    gltf.scene.traverse((o) => {
      if (o.isMesh && !rGeo) {
        rGeo = o.geometry;
        rMat = o.material.clone();
      }
    });
    if (rGeo && rMat) {
      rMat.color.setHex(0x7c7870);
      rMat.roughness = 0.94;
      rMat.envMapIntensity = 0.42;
      roadsideRockInst = new THREE.InstancedMesh(rGeo, rMat, ROCK_COUNT);
      roadsideRockInst.castShadow = false;
      roadsideRockInst.receiveShadow = true;
      roadsideRockInst.frustumCulled = false;
      scene.add(roadsideRockInst);
    }
  });

  // ======================
  // HIGHWAY REST AREA & PHOTOREAL SERVICE PLAZA (replaces boxy flat cubes!)
  // ======================
  const hdBase = getHd4kBaseUrl();
  const texLoader = new THREE.TextureLoader();
  const concreteDiff = texLoader.load(hdBase ? `${hdBase}/pbr/concrete_layers/concrete_layers_4k_diffuse.jpg` : './assets/pbr/concrete_panels_Diffuse.webp');
  concreteDiff.wrapS = concreteDiff.wrapT = THREE.RepeatWrapping;
  concreteDiff.repeat.set(3, 5);
  concreteDiff.colorSpace = THREE.SRGBColorSpace;
  const concreteNor = texLoader.load(hdBase ? `${hdBase}/pbr/concrete_layers/concrete_layers_4k_nor_gl.jpg` : './assets/pbr/concrete_panels_nor_gl.webp');
  concreteNor.wrapS = concreteNor.wrapT = THREE.RepeatWrapping;
  concreteNor.repeat.set(3, 5);

  const restArea = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ map: concreteDiff, normalMap: concreteNor, color: 0x6b7280, roughness: 0.88 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.34, metalness: 0.42 });
  const steelDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.42, metalness: 0.72 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.75, roughness: 0.28 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.28, metalness: 0.55 });
  const screenMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 1.15, roughness: 0.12 });
  const storeMat = new THREE.MeshStandardMaterial({ map: concreteDiff, normalMap: concreteNor, color: 0x9ca3af, roughness: 0.76 });
  const winGlowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.95, roughness: 0.12, metalness: 0.1 });

  // Station apron + parking bays
  const pad = new THREE.Mesh(new THREE.BoxGeometry(26, 0.32, 46), padMat);
  pad.position.set(0, 0.02, 0);
  pad.receiveShadow = true;
  restArea.add(pad);

  // Canopy fascia branding canvas ("APEX FUEL · 24H")
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512; signCanvas.height = 96;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#ea580c'; sctx.fillRect(0, 0, 512, 96);
  sctx.fillStyle = '#0f172a'; sctx.fillRect(0, 72, 512, 24);
  sctx.fillStyle = '#ffffff'; sctx.font = 'bold 42px Arial, sans-serif'; sctx.textAlign = 'center';
  sctx.fillText('APEX FUEL · 24H', 256, 52);
  sctx.fillStyle = '#fde047'; sctx.font = 'bold 16px Arial, sans-serif';
  sctx.fillText('HIGHWAY SERVICE PLAZA · UNLEADED · N₂O · COFFEE', 256, 89);
  const fasciaTex = new THREE.CanvasTexture(signCanvas);
  fasciaTex.colorSpace = THREE.SRGBColorSpace;
  const fasciaSignMat = new THREE.MeshStandardMaterial({ map: fasciaTex, emissiveMap: fasciaTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.25 });

  // Detailed steel truss fuel canopy + under-canopy LED strips + columns with protective bases
  const canopyGeos = [
    new THREE.BoxGeometry(12.2, 0.85, 19.5).translate(-4.6, 5.55, 2).toNonIndexed(),
    new THREE.BoxGeometry(11.6, 0.16, 18.8).translate(-4.6, 5.05, 2).toNonIndexed(),
  ];
  const baseGeos = [];
  for (const cx of [-8.8, -0.4]) {
    for (const cz of [-5.2, 9.2]) {
      canopyGeos.push(new THREE.CylinderGeometry(0.24, 0.26, 4.9, 12).translate(cx, 2.7, cz).toNonIndexed());
      baseGeos.push(new THREE.CylinderGeometry(0.46, 0.52, 0.65, 12).translate(cx, 0.45, cz).toNonIndexed());
    }
  }
  restArea.add(new THREE.Mesh(mergeGeometries(canopyGeos, false), canopyMat));
  restArea.add(new THREE.Mesh(mergeGeometries(baseGeos, false), steelDarkMat));
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.92, 19.7), accentMat);
  fascia.position.set(-4.6, 5.85, 2);
  restArea.add(fascia);
  const fasciaFace = new THREE.Mesh(new THREE.PlaneGeometry(19.4, 0.88), fasciaSignMat);
  fasciaFace.position.set(-10.82, 5.85, 2);
  fasciaFace.rotation.y = -Math.PI / 2;
  restArea.add(fasciaFace);
  // Glowing LED tubes underneath canopy ceiling
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });
  const ledGeos = [-5.0, 2.0, 9.0].map((lz) => new THREE.BoxGeometry(8.5, 0.08, 0.36).translate(-4.6, 4.95, lz).toNonIndexed());
  restArea.add(new THREE.Mesh(mergeGeometries(ledGeos, false), ledMat));

  // Multi-part fuel dispenser islands (curb island + stainless housing + blue side trim + glowing screens + overhead hoses + yellow bollards!)
  const pumpBodyGeos = [];
  const pumpTrimGeos = [];
  const pumpScreenGeos = [];
  const bollardGeos = [];
  for (const pz of [-2.8, 2.0, 6.8]) {
    pumpTrimGeos.push(new THREE.BoxGeometry(1.15, 2.25, 0.92).translate(-4.6, 1.32, pz).toNonIndexed());
    pumpBodyGeos.push(new THREE.BoxGeometry(1.42, 0.24, 3.2).translate(-4.6, 0.24, pz).toNonIndexed());
    pumpBodyGeos.push(new THREE.BoxGeometry(1.36, 0.22, 1.15).translate(-4.6, 2.52, pz).toNonIndexed());
    pumpBodyGeos.push(new THREE.CylinderGeometry(0.18, 0.18, 2.1, 8).translate(-5.15, 1.25, pz).toNonIndexed());
    pumpScreenGeos.push(new THREE.BoxGeometry(0.08, 0.42, 0.62).translate(-5.2, 1.72, pz).toNonIndexed());
    pumpScreenGeos.push(new THREE.BoxGeometry(0.08, 0.42, 0.62).translate(-4.0, 1.72, pz).toNonIndexed());
    bollardGeos.push(new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8).translate(-5.25, 0.62, pz - 1.35).toNonIndexed());
    bollardGeos.push(new THREE.CylinderGeometry(0.09, 0.09, 0.95, 8).translate(-5.25, 0.62, pz + 1.35).toNonIndexed());
  }
  restArea.add(new THREE.Mesh(mergeGeometries(pumpBodyGeos, false), steelDarkMat));
  restArea.add(new THREE.Mesh(mergeGeometries(pumpTrimGeos, false), pumpMat));
  restArea.add(new THREE.Mesh(mergeGeometries(pumpScreenGeos, false), screenMat));
  restArea.add(new THREE.Mesh(mergeGeometries(bollardGeos, false), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })));

  // Detailed Convenience Store & Garage Service Bay (textured concrete walls + parapet roof + mullions + awning + glowing sign!)
  const storeBodyGeos = [
    new THREE.BoxGeometry(9.2, 4.6, 18.0).translate(6.8, 2.4, -2).toNonIndexed(),
    new THREE.BoxGeometry(9.8, 0.48, 18.6).translate(6.8, 4.9, -2).toNonIndexed(),
  ];
  restArea.add(new THREE.Mesh(mergeGeometries(storeBodyGeos, false), storeMat));
  const awning = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.24, 17.6), accentMat);
  awning.position.set(1.75, 3.65, -2);
  restArea.add(awning);
  const storeWin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 10.6), winGlowMat);
  storeWin.position.set(2.16, 1.85, -4.4);
  restArea.add(storeWin);
  // Dark window mullions splitting storefront glass into realistic bays
  const mullionGeos = [-9.6, -7.0, -4.4, -1.8, 0.8].map((mz) => new THREE.BoxGeometry(0.24, 2.55, 0.14).translate(2.14, 1.85, mz).toNonIndexed());
  restArea.add(new THREE.Mesh(mergeGeometries(mullionGeos, false), steelDarkMat));

  // Mount real Poly Haven CC0 props on the service plaza when local 4K pack is present!
  if (hdBase) {
    const placeStationProp = (file, pos, rotY, targetH, onLoaded) => {
      propLoader.load(`${hdBase}/lods/${file}`, (gltf) => {
        const obj = gltf.scene;
        const box = new THREE.Box3().setFromObject(obj);
        const sz = new THREE.Vector3(); box.getSize(sz);
        const c = new THREE.Vector3(); box.getCenter(c);
        const sc = sz.y > 0.05 ? targetH / sz.y : 1;
        obj.scale.setScalar(sc);
        obj.position.set(pos[0] - c.x * sc, pos[1] - box.min.y * sc, pos[2] - c.z * sc);
        obj.rotation.y = rotY;
        restArea.add(obj);
        if (onLoaded) onLoaded(obj);
      });
    };
    placeStationProp('rollershutter_door_lod0.glb', [2.12, 0.18, 4.2], -Math.PI / 2, 3.2);
    placeStationProp('exterior_aircon_unit_lod0.glb', [2.1, 2.75, 1.2], -Math.PI / 2, 0.82);
    placeStationProp('old_tyre_lod0.glb', [2.8, 0.18, 8.2], 0.4, 0.72);
    placeStationProp('old_tyre_lod0.glb', [2.8, 0.56, 8.2], 1.1, 0.72);
    placeStationProp('metal_trash_can_lod0.glb', [1.4, 0.18, -1.5], 0.2, 0.95);
    placeStationProp('fire_hydrant_lod0.glb', [-9.8, 0.18, -10.5], 0, 0.85);
    placeStationProp('modular_chainlink_fence_lod0.glb', [10.5, 0.18, 12.0], Math.PI / 2, 2.3);
  }

  restArea.userData = { z: -480, offsetX: 33.5 };
  scene.add(restArea);

  // ======================
  // WILDLIFE CROSSING SIGNS
  // ======================
  const wildlifeCanvas = document.createElement('canvas');
  wildlifeCanvas.width = 256;
  wildlifeCanvas.height = 256;
  const wCtx = wildlifeCanvas.getContext('2d');
  wCtx.fillStyle = '#facc15';
  wCtx.fillRect(0, 0, 256, 256);
  wCtx.strokeStyle = '#18181b';
  wCtx.lineWidth = 14;
  wCtx.strokeRect(10, 10, 236, 236);
  wCtx.fillStyle = '#18181b';
  wCtx.textAlign = 'center';
  wCtx.font = 'bold 54px Arial';
  wCtx.fillText('🦌', 128, 128);
  wCtx.font = 'bold 28px Arial';
  wCtx.fillText('WILDLIFE', 128, 184);
  wCtx.fillText('CROSSING', 128, 218);
  const wildlifeTex = new THREE.CanvasTexture(wildlifeCanvas);
  wildlifeTex.colorSpace = THREE.SRGBColorSpace;
  const wildlifeMat = new THREE.MeshStandardMaterial({ map: wildlifeTex, roughness: 0.45 });

  const wildlifeSigns = [];
  for (let i = 0; i < 3; i++) {
    const wg = new THREE.Group();
    const wPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6), steelMat);
    wPost.position.y = 1.9;
    const wFace = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.45, 0.08), wildlifeMat);
    wFace.position.y = 3.6;
    wFace.rotation.z = Math.PI / 4;
    wg.add(wPost, wFace);
    wg.userData = { z: -320 - i * 820, offsetX: i % 2 === 0 ? -21.8 : 21.8 };
    scene.add(wg);
    wildlifeSigns.push(wg);
  }

  const dummy = new THREE.Object3D();

  function update(roadDistance, worldAdvance, speedKMH) {
    updateRadarCanvas(speedKMH);

    restArea.userData.z += worldAdvance;
    if (restArea.userData.z > 260) restArea.userData.z -= 2600;
    const raBio = getHighwayBiomeAtDistanceInto(_biome, roadDistance - restArea.userData.z);
    const hideRa = raBio.viaductWeight > 0.35 || (raBio.riverPresence > 0.25 && raBio.riverCenterOffset > 0);
    restArea.visible = !hideRa && restArea.userData.z > -1600 && restArea.userData.z < 240;
    if (restArea.visible) {
      const rf = getRoadFrameInto(_frame, roadDistance, restArea.userData.z);
      restArea.position.set(rf.x + restArea.userData.offsetX, rf.y - 0.12, restArea.userData.z);
      restArea.rotation.y = rf.yaw;
    }

    for (const w of wildlifeSigns) {
      w.userData.z += worldAdvance;
      if (w.userData.z > 240) w.userData.z -= 2460;
      const wf = getRoadFrameInto(_frame, roadDistance, w.userData.z);
      w.position.set(wf.x + w.userData.offsetX, wf.y - 0.08, w.userData.z);
      w.rotation.y = wf.yaw;
    }

    for (const b of billboards) {
      b.userData.z += worldAdvance;
      if (b.userData.z > 260) b.userData.z -= TOTAL_BILLBOARD_SPAN;
      const f = getRoadFrameInto(_frame, roadDistance, b.userData.z);
      b.position.set(f.x + b.userData.offsetX, f.y - 0.1, b.userData.z);
      b.rotation.y = f.yaw + b.userData.baseYaw;
    }

    for (const r of radarSigns) {
      r.userData.z += worldAdvance;
      if (r.userData.z > 260) r.userData.z -= RADAR_SPACING * 2;
      const f = getRoadFrameInto(_frame, roadDistance, r.userData.z);
      r.position.set(f.x + r.userData.offsetX, f.y - 0.05, r.userData.z);
      r.rotation.y = f.yaw - 0.18;
    }

    let rIdx = 0;
    for (const rock of rocks) {
      rock.z += worldAdvance;
      if (rock.z > 260) rock.z -= ROCK_SPAN;
      const s = roadDistance - rock.z;
      const bio = getHighwayBiomeAtDistanceInto(_biome, s);
      if (bio.viaductWeight > 0.35) continue;
      if (bio.riverPresence > 0.3 && Math.sign(bio.riverCenterOffset) === rock.side) {
        if (Math.abs(rock.offsetX - bio.riverCenterOffset) < bio.riverHalfWidth + 2) continue;
      }
      if (roadsideRockInst) {
        const f = getRoadFrameInto(_frame, roadDistance, rock.z);
        dummy.position.set(f.x + rock.offsetX, f.y - rock.sy * 0.72, rock.z);
        dummy.rotation.set(0, rock.rotY, 0);
        dummy.scale.set(rock.sx, rock.sy, rock.sz);
        dummy.updateMatrix();
        roadsideRockInst.setMatrixAt(rIdx++, dummy.matrix);
      }
    }
    if (roadsideRockInst) {
      roadsideRockInst.count = rIdx;
      roadsideRockInst.instanceMatrix.needsUpdate = true;
    }
  }

  return { update };
}
