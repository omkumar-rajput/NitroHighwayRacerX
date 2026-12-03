import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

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

    // Steel monopole
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 9.5, 10), steelMat);
    post.position.y = 4.75;
    post.castShadow = true;
    g.add(post);

    // Backing frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(11.6, 5.8, 0.45), steelMat);
    frame.position.set(0, 9.6, 0);
    frame.castShadow = true;
    g.add(frame);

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
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.6, 8), steelMat);
    pole.position.y = 2.3;
    pole.castShadow = true;
    g.add(pole);

    const box = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.4, 0.28), steelMat);
    box.position.set(0, 4.4, 0);
    box.castShadow = true;
    g.add(box);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 3.15), radarMat);
    screen.position.set(0, 4.4, 0.16);
    g.add(screen);

    g.userData = { offsetX: 22.2, z: -520 - i * RADAR_SPACING };
    scene.add(g);
    radarSigns.push(g);
  }

  // ======================
  // ROADSIDE BOULDERS & MILEPOST DELINEATORS
  // ======================
  const rockGeo = new THREE.IcosahedronGeometry(1.0, 2);
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    const z = rPos.getZ(i);
    const d = 1 + Math.sin(x * 3.4 + y * 2.1) * Math.cos(z * 2.8) * 0.24;
    rPos.setXYZ(i, x * d, y * d * (y < 0 ? 0.65 : 1), z * d);
  }
  rockGeo.computeVertexNormals();

  const rocks = [];
  const ROCK_COUNT = 36;
  const ROCK_SPAN = 2880;

  for (let i = 0; i < ROCK_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    const sx = 1.1 + Math.random() * 1.9;
    const sy = 0.65 + Math.random() * 0.9;
    const sz = 1.1 + Math.random() * 1.8;
    rock.scale.set(sx, sy, sz);
    rock.userData = {
      offsetX: side * (24.5 + Math.random() * 14),
      baseY: sy * 0.35,
      z: -60 - i * (ROCK_SPAN / ROCK_COUNT),
    };
    rock.rotation.set(Math.random(), Math.random() * 3, Math.random());
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    rocks.push(rock);
  }

  function update(roadDistance, worldAdvance, speedKMH) {
    updateRadarCanvas(speedKMH);

    for (const b of billboards) {
      b.userData.z += worldAdvance;
      if (b.userData.z > 260) b.userData.z -= TOTAL_BILLBOARD_SPAN;
      const f = getRoadFrame(roadDistance, b.userData.z);
      b.position.set(f.x + b.userData.offsetX, f.y - 0.1, b.userData.z);
      b.rotation.y = f.yaw + b.userData.baseYaw;
    }

    for (const r of radarSigns) {
      r.userData.z += worldAdvance;
      if (r.userData.z > 260) r.userData.z -= RADAR_SPACING * 2;
      const f = getRoadFrame(roadDistance, r.userData.z);
      r.position.set(f.x + r.userData.offsetX, f.y - 0.05, r.userData.z);
      r.rotation.y = f.yaw - 0.18;
    }

    for (const rock of rocks) {
      rock.userData.z += worldAdvance;
      if (rock.userData.z > 260) rock.userData.z -= ROCK_SPAN;
      const f = getRoadFrame(roadDistance, rock.userData.z);
      rock.position.set(f.x + rock.userData.offsetX, f.y + rock.userData.baseY, rock.userData.z);
    }
  }

  return { update };
}
