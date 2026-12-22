import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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
  // LIVE DIGITAL RADAR SPEED SIGNS
  // ======================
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

    rctx.fillStyle = '#0f172a';
    rctx.fillRect(0, 0, 512, 512);
    rctx.strokeStyle = '#f8fafc';
    rctx.lineWidth = 14;
    rctx.strokeRect(16, 16, 480, 480);

    rctx.fillStyle = '#f8fafc';
    rctx.textAlign = 'center';
    rctx.font = 'bold 54px Arial, sans-serif';
    rctx.fillText('YOUR SPEED', 256, 118);

    const fast = speedKMH >= 180;
    rctx.fillStyle = fast ? '#ef4444' : '#facc15';
    rctx.font = 'bold 170px monospace';
    rctx.fillText(String(speedKMH), 256, 320);

    rctx.fillStyle = fast ? '#fb923c' : '#94a3b8';
    rctx.font = 'bold 46px Arial, sans-serif';
    rctx.fillText(fast ? 'EXCESSIVE SPEED!' : 'KM/H', 256, 425);

    radarTex.needsUpdate = true;
  }
  updateRadarCanvas(0);

  const radarMat = new THREE.MeshStandardMaterial({
    map: radarTex,
    emissiveMap: radarTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.75,
    roughness: 0.3,
  });

  const radarSigns = [];
  const RADAR_SPACING = 1150;
  for (let i = 0; i < 2; i++) {
    const g = new THREE.Group();
    const pole = new THREE.CylinderGeometry(0.14, 0.16, 4.6, 8).translate(0, 2.3, 0).toNonIndexed();
    const box = new THREE.BoxGeometry(3.4, 3.4, 0.28).translate(0, 4.4, 0).toNonIndexed();
    const struct = new THREE.Mesh(mergeGeometries([pole, box], false), steelMat);
    struct.castShadow = true;
    g.add(struct);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 3.15), radarMat);
    screen.position.set(0, 4.4, 0.16);
    g.add(screen);

    g.userData = { offsetX: 22.2, z: -520 - i * RADAR_SPACING };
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
  // HIGHWAY REST AREA & PETROL STATION
  // ======================
  const restArea = new THREE.Group();
  const padMat = new THREE.MeshStandardMaterial({ color: 0x2b303a, roughness: 0.85 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.65, roughness: 0.3 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.4 });
  const storeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
  const winGlowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.9, roughness: 0.15 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.28, 42), padMat);
  pad.position.set(0, 0.04, 0);
  pad.receiveShadow = true;
  restArea.add(pad);

  // Merged fuel canopy + 4 columns (1 DC instead of 5!) and merged 3 pumps (1 DC instead of 3!)
  const canopyGeos = [new THREE.BoxGeometry(11.5, 0.65, 18).translate(-4.5, 5.4, 2).toNonIndexed()];
  for (const cx of [-8.8, -0.2]) {
    for (const cz of [-4.5, 8.5]) {
      canopyGeos.push(new THREE.CylinderGeometry(0.28, 0.32, 5.2, 8).translate(cx, 2.6, cz).toNonIndexed());
    }
  }
  restArea.add(new THREE.Mesh(mergeGeometries(canopyGeos, false), canopyMat));
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(11.7, 0.38, 18.2), accentMat);
  fascia.position.set(-4.5, 5.75, 2);
  restArea.add(fascia);
  const pumpGeos = [-2.5, 2.0, 6.5].map((pz) => new THREE.BoxGeometry(0.9, 1.8, 1.3).translate(-4.5, 1.0, pz).toNonIndexed());
  restArea.add(new THREE.Mesh(mergeGeometries(pumpGeos, false), pumpMat));

  // Convenience store with glowing windows
  const store = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 16), storeMat);
  store.position.set(6.5, 2.1, -2);
  restArea.add(store);
  const storeWin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.0, 11.5), winGlowMat);
  storeWin.position.set(2.2, 2.1, -2);
  restArea.add(storeWin);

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
