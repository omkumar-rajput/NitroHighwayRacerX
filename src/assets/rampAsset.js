import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

function createRampChevronTexture(primaryColor, secondaryColor, labelText) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 512, 1024);

  // Caution edge stripes
  for (let y = 0; y < 1024; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? primaryColor : '#111111';
    ctx.fillRect(0, y, 36, 64);
    ctx.fillRect(476, y, 36, 64);
  }

  // Glowing forward chevrons
  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 120; y < 960; y += 160) {
    ctx.beginPath();
    ctx.moveTo(110, y + 65);
    ctx.lineTo(256, y);
    ctx.lineTo(402, y + 65);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(labelText, 256, 985);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Highway lane challenges:
 * - Launch Ramps (single-lane stunt jumps)
 * - Mega Ramps (massive dual-lane airborne jumps)
 * - Turbo Boost Pads (instant speed & nitro recharge strips)
 * - Roadwork Construction Barricades & Cones (active lane hazards)
 */
export function createRampAsset(scene) {
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.5,
  });

  const launchTex = createRampChevronTexture('#facc15', '#38bdf8', 'LAUNCH');
  const megaTex = createRampChevronTexture('#f97316', '#22d3ee', 'MEGA RAMP');
  const boostTex = createRampChevronTexture('#0ea5e9', '#fde047', 'TURBO BOOST');

  function buildWedgeRamp(width, length, height, tex, glowHex) {
    const group = new THREE.Group();
    const halfLen = length / 2;

    // 2D side profile: entry lip at +halfLen (y=0), launch lip at -halfLen (y=height)
    const shape = new THREE.Shape();
    shape.moveTo(-halfLen, 0);
    shape.lineTo(halfLen, 0);
    shape.lineTo(-halfLen, height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: false,
    });
    geo.translate(0, 0, -width / 2);
    geo.rotateY(-Math.PI / 2);

    const body = new THREE.Mesh(geo, steelMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Textured glowing chevron deck aligned right on top of the slope
    const slopeLen = Math.hypot(length, height);
    const slopeAngle = Math.atan2(height, length);
    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.96, slopeLen), deckMat);
    deck.rotation.order = 'YXZ';
    deck.rotation.x = -Math.PI / 2 + slopeAngle;
    deck.position.set(0, height * 0.5 + 0.04, 0);
    group.add(deck);

    // Neon edge rails
    const railMat = new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 2.2,
    });
    for (const rx of [-width * 0.48, width * 0.48]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, slopeLen), railMat);
      rail.position.set(rx, height * 0.5 + 0.14, 0);
      rail.rotation.x = slopeAngle;
      group.add(rail);
    }

    return group;
  }

  function buildBoostPad() {
    const group = new THREE.Group();
    const padMat = new THREE.MeshStandardMaterial({
      map: boostTex,
      emissiveMap: boostTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.08, 14), padMat);
    pad.position.y = 0.05;
    group.add(pad);
    return group;
  }

  function buildRoadworkHazard() {
    const group = new THREE.Group();

    // Jersey barrier block
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 0.85), whiteMat);
    barrier.position.y = 0.52;
    barrier.castShadow = true;
    group.add(barrier);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.28, 0.87), coneMat);
    stripe.position.y = 0.72;
    group.add(stripe);

    // Blinking amber beacons
    const beacons = [];
    for (const bx of [-1.4, 1.4]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), beaconMat);
      b.position.set(bx, 1.18, 0);
      group.add(b);
      beacons.push(b);
    }

    // 3 lead-in traffic cones ahead of barrier
    for (let c = 0; c < 3; c++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.8, 10), coneMat);
      cone.position.set((c - 1) * 1.15, 0.4, 2.5 + c * 1.2);
      cone.castShadow = true;
      group.add(cone);
    }

    group.userData.beacons = beacons;
    return group;
  }

  const LANES = [-10.0, -3.5, 3.5, 10.0];
  const MEGA_LANES = [-6.5, 0.0, 6.5];
  const challenges = [];

  const items = [
    { kind: 'launch', z: -260, width: 5.2, length: 16, height: 3.0 },
    { kind: 'boost', z: -480, width: 4.8, length: 14, height: 0 },
    { kind: 'hazard', z: -700, width: 3.9, length: 4.2, height: 1.05 },
    { kind: 'mega', z: -960, width: 9.2, length: 34, height: 7.8 },
    { kind: 'boost', z: -1320, width: 4.8, length: 14, height: 0 },
    { kind: 'launch', z: -1580, width: 5.2, length: 16, height: 3.0 },
    { kind: 'hazard', z: -1860, width: 3.9, length: 4.2, height: 1.05 },
    { kind: 'mega', z: -2220, width: 9.2, length: 34, height: 7.8 },
  ];

  const TOTAL_CYCLE = 2500;

  for (const cfg of items) {
    let mesh;
    let laneX;
    if (cfg.kind === 'launch') {
      mesh = buildWedgeRamp(cfg.width, cfg.length, cfg.height, launchTex, 0x38bdf8);
      laneX = LANES[Math.floor(Math.random() * LANES.length)];
    } else if (cfg.kind === 'mega') {
      mesh = buildWedgeRamp(cfg.width, cfg.length, cfg.height, megaTex, 0xf97316);
      laneX = MEGA_LANES[Math.floor(Math.random() * MEGA_LANES.length)];
    } else if (cfg.kind === 'boost') {
      mesh = buildBoostPad();
      laneX = LANES[Math.floor(Math.random() * LANES.length)];
    } else {
      mesh = buildRoadworkHazard();
      laneX = LANES[Math.floor(Math.random() * LANES.length)];
    }

    scene.add(mesh);
    challenges.push({
      mesh,
      kind: cfg.kind,
      z: cfg.z,
      laneX,
      halfWidth: cfg.width * 0.5,
      halfLen: cfg.length * 0.5,
      height: cfg.height,
      triggered: false,
    });
  }

  let timeAcc = 0;

  function update(roadDistance, worldAdvance, dt) {
    timeAcc += dt;
    const blinkOn = Math.sin(timeAcc * 10) > 0;

    for (const c of challenges) {
      c.z += worldAdvance;
      if (c.z > 80) {
        c.z -= TOTAL_CYCLE;
        c.triggered = false;
        const pool = c.kind === 'mega' ? MEGA_LANES : LANES;
        c.laneX = pool[Math.floor(Math.random() * pool.length)];
      }

      const f = getRoadFrame(roadDistance, c.z);
      c.mesh.position.set(f.x + c.laneX, f.y - c.laneX * f.bank, c.z);
      c.mesh.rotation.set(f.pitch, f.yaw, -f.bank);

      if (c.kind === 'hazard' && c.mesh.userData.beacons) {
        for (const b of c.mesh.userData.beacons) b.visible = blinkOn;
      }
    }
  }

  function sampleRampSurface(playerLaneX, sampleZ, playerRelY) {
    let bestY = 0;
    let bestRamp = null;

    for (const c of challenges) {
      if (c.kind !== 'launch' && c.kind !== 'mega') continue;
      if (Math.abs(playerLaneX - c.laneX) > c.halfWidth + 0.85) continue;

      // Local Z relative to ramp center: entry lip at +halfLen, launch lip at -halfLen
      const relZ = sampleZ - c.z;
      if (relZ <= c.halfLen && relZ >= -c.halfLen) {
        // t = 0 at entry (+halfLen), t = 1 at launch (-halfLen)
        const t = (c.halfLen - relZ) / (2 * c.halfLen);
        const surfaceY = t * c.height + 0.05;
        if (playerRelY <= surfaceY + 1.4 && surfaceY > bestY) {
          bestY = surfaceY;
          bestRamp = c;
        }
      }
    }

    return { y: bestY, ramp: bestRamp };
  }

  /**
   * 2-Axle ramp sampling (front wheels z=-1.85, rear wheels z=+1.85) so the nose
   * climbs smoothly onto the ramp with zero clipping, plus boost pads & hazards.
   */
  function evaluatePlayerInteraction(playerLaneX, playerRelY) {
    const front = sampleRampSurface(playerLaneX, -1.85, playerRelY);
    const rear = sampleRampSurface(playerLaneX, 1.85, playerRelY);

    let groundHeight = 0;
    let rampSlope = 0;
    let onRamp = front.ramp || rear.ramp;

    if (front.ramp && rear.ramp) {
      groundHeight = (front.y + rear.y) * 0.5;
      rampSlope = Math.atan2(front.y - rear.y, 3.7);
    } else if (front.ramp) {
      // Front axle climbing entry lip while rear is still on flat road
      groundHeight = front.y * 0.5;
      rampSlope = Math.atan2(front.y, 3.7);
    } else if (rear.ramp) {
      // Front axle just cleared launch lip — keep support until launch triggers!
      groundHeight = rear.y;
      rampSlope = Math.atan2(rear.ramp.height, rear.ramp.halfLen * 2);
    }

    let boostTriggered = false;
    let hazardHit = false;

    for (const c of challenges) {
      if (Math.abs(c.z) > c.halfLen + 3.0) continue;
      if (Math.abs(playerLaneX - c.laneX) > c.halfWidth + 0.9) continue;

      if (c.kind === 'boost') {
        if (!c.triggered && Math.abs(c.z) < c.halfLen && playerRelY < 0.7) {
          c.triggered = true;
          boostTriggered = true;
        }
      } else if (c.kind === 'hazard') {
        if (Math.abs(c.z) < 2.2 && Math.abs(playerLaneX - c.laneX) < 2.35 && playerRelY < 1.25) {
          hazardHit = true;
        }
      }
    }

    return { groundHeight, rampSlope, onRamp, frontOnRamp: !!front.ramp, rearOnRamp: !!rear.ramp, boostTriggered, hazardHit };
  }

  function getClearLaneForTraffic(laneX, z) {
    for (const c of challenges) {
      if (c.kind === 'boost') continue;
      if (Math.abs(z - c.z) < c.halfLen + 28 && Math.abs(laneX - c.laneX) < c.halfWidth + 2.2) {
        return laneX >= 0 ? Math.max(-11.5, c.laneX - c.halfWidth - 2.8) : Math.min(11.5, c.laneX + c.halfWidth + 2.8);
      }
    }
    return null;
  }

  return { update, evaluatePlayerInteraction, getClearLaneForTraffic };
}
