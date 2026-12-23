import * as THREE from 'three';
import { getRoadFrameInto, createRoadFrame } from '../core/roadSpline.js';
import { CHALLENGE_LANES, MEGA_RAMP_LANES } from '../config/cars.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { getHd4kBaseUrl } from '../core/assetLoader.js';

const rampDraco = new DRACOLoader();
rampDraco.setDecoderPath('./assets/draco/');
const rampLoader = new GLTFLoader();
rampLoader.setDRACOLoader(rampDraco);

function createRampChevronTexture(bgColor, primaryColor, secondaryColor, labelText, glowBg = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 1024);

  if (glowBg) {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(0, 245, 255, 0.35)');
    grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
    grad.addColorStop(1, 'rgba(0, 245, 255, 0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);
  }

  for (let y = 0; y < 1024; y += 64) {
    ctx.fillStyle = y % 128 === 0 ? primaryColor : '#09090b';
    ctx.fillRect(0, y, 38, 64);
    ctx.fillRect(474, y, 38, 64);
  }

  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = 30;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 100; y < 920; y += 160) {
    ctx.beginPath();
    ctx.moveTo(105, y + 70);
    ctx.lineTo(256, y);
    ctx.lineTo(407, y + 70);
    ctx.stroke();
  }

  if (labelText) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 46px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labelText, 256, 985);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createHazardStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#f8fafc';
  for (let x = -256; x < 768; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 144, 256);
    ctx.lineTo(x + 96, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(96, 74, 320, 108);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 6;
  ctx.strokeRect(96, 74, 320, 108);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⛔ BLOCKED', 256, 145);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNitroCylinderTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#22d3ee');
  grad.addColorStop(1, '#0284c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 155, 256, 200);

  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 145, 256, 14);
  ctx.fillRect(0, 355, 256, 14);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Arial, sans-serif';
  ctx.fillText('N₂O', 128, 245);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('NITRO', 128, 305);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Highway lane challenges & collectibles:
 * - Launch Ramps (single-lane stunt jumps)
 * - Mega Ramps (massive dual-lane airborne jumps)
 * - Holographic Cyan/Magenta Turbo Boost Pads (speed burst ONLY - no nitro gain!)
 * - High-contrast Red/White Roadwork Barriers + Strobe Beacons (hazards!)
 * - Animated Rotating & Floating N2O Nitro Cylinders (refills nitro!)
 */
export function createRampAsset(scene) {
  // Per-frame scratch result for the road helper (zero-alloc hot loop).
  const _frame = createRoadFrame();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 3.4,
  });
  const beaconAmberMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.8,
  });

  const launchTex = createRampChevronTexture('#18181b', '#facc15', '#38bdf8', 'LAUNCH');
  const megaTex = createRampChevronTexture('#18181b', '#f97316', '#22d3ee', 'MEGA RAMP');
  const boostTex = createRampChevronTexture('#020617', '#00f5ff', '#e879f9', 'SPEED BOOST', true);
  const hazardTex = createHazardStripeTexture();
  const nitroCylTex = createNitroCylinderTexture();

  function buildWedgeRamp(width, length, height, tex, glowHex) {
    const group = new THREE.Group();
    const halfLen = length / 2;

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

    const slopeLen = Math.hypot(length, height);
    const slopeAngle = Math.atan2(height, length);
    const deckMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.22,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.96, slopeLen), deckMat);
    deck.rotation.order = 'YXZ';
    deck.rotation.x = -Math.PI / 2 + slopeAngle;
    deck.position.set(0, height * 0.5 + 0.04, 0);
    group.add(deck);

    // Structural steel girder ribs flanking the ramp sides
    for (const rx of [-width * 0.48, width * 0.48]) {
      const support = new THREE.Mesh(new THREE.BoxGeometry(0.18, height * 0.85, 0.35), steelMat);
      support.position.set(rx, height * 0.42, -halfLen * 0.72);
      group.add(support);
    }

    // Realistic galvanized steel edge curbs + subtle low-profile amber LED markers (no neon sci-fi rails!)
    const markerMat = new THREE.MeshStandardMaterial({
      color: glowHex,
      emissive: glowHex,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.2,
    });
    for (const rx of [-width * 0.48, width * 0.48]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, slopeLen), steelMat);
      curb.position.set(rx, height * 0.5 + 0.11, 0);
      curb.rotation.x = slopeAngle;
      group.add(curb);
      for (const frac of [-0.32, 0.0, 0.32]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.42), markerMat);
        lamp.position.set(rx, height * (0.5 + frac * 0.85) + 0.22, frac * length);
        lamp.rotation.x = slopeAngle;
        group.add(lamp);
      }
    }

    return group;
  }

  function buildBoostPad() {
    const group = new THREE.Group();
    const padMat = new THREE.MeshStandardMaterial({
      map: boostTex,
      emissiveMap: boostTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.62,
      roughness: 0.38,
      metalness: 0.22,
    });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 15.0), padMat);
    pad.position.y = 0.03;
    group.add(pad);

    // Flush weathered-steel rumble curbs + subtle recessed amber/blue road studs
    const stripMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.78,
      roughness: 0.28,
      metalness: 0.4,
    });
    for (const sx of [-2.65, 2.65]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 15.2), steelMat);
      curb.position.set(sx, 0.045, 0);
      group.add(curb);

      for (const pz of [-6.0, 0, 6.0]) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.48), stripMat);
        stud.position.set(sx, 0.1, pz);
        group.add(stud);
      }
    }
    return group;
  }

  function buildRoadworkHazard() {
    const group = new THREE.Group();

    const hazardMat = new THREE.MeshStandardMaterial({
      map: hazardTex,
      emissiveMap: hazardTex,
      emissive: 0x550000,
      emissiveIntensity: 0.45,
      roughness: 0.42,
    });

    // High-contrast red/white jersey barrier + tall warning board (clearly blocking the lane!)
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 0.95), hazardMat);
    barrier.position.y = 0.58;
    barrier.castShadow = true;
    group.add(barrier);

    const signPost = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.78, 0.14), hazardMat);
    signPost.position.set(0, 1.56, 0);
    signPost.castShadow = true;
    group.add(signPost);

    // Twin alternating red & amber warning strobe domes
    const beacons = [];
    for (const [bx, bMat] of [[-1.75, beaconRedMat], [1.75, beaconAmberMat]]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), bMat);
      b.position.set(bx, 1.4, 0);
      group.add(b);
      beacons.push(b);
    }

    // Reflective safety cones with bright white collars leading up to the barricade
    for (let c = 0; c < 4; c++) {
      const cx = (c - 1.5) * 1.15;
      const cz = 2.4 + (c % 2) * 1.6;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.92, 10), coneMat);
      cone.position.set(cx, 0.46, cz);
      cone.castShadow = true;
      group.add(cone);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.23, 0.22, 10), whiteMat);
      collar.position.set(cx, 0.52, cz);
      group.add(collar);
    }

    group.userData.beacons = beacons;
    return group;
  }

  function buildNitroCylinder() {
    const group = new THREE.Group();

    // Ground holographic pickup target ring so high-speed lane alignment is obvious
    const groundRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    });
    const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 28), groundRingMat);
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.06;
    group.add(groundRing);

    const spinner = new THREE.Group();
    spinner.position.y = 1.68;

    const tankMat = new THREE.MeshStandardMaterial({
      map: nitroCylTex,
      emissiveMap: nitroCylTex,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.55,
      metalness: 0.65,
      roughness: 0.22,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.14 });
    const ringCyanMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 3.0,
    });
    const ringOrangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 2.8,
    });

    const bottleGroup = new THREE.Group();
    bottleGroup.rotation.z = 0.32;

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 1.75, 20), tankMat);
    cyl.castShadow = true;
    bottleGroup.add(cyl);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.54, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), chromeMat);
    dome.position.y = 0.875;
    bottleGroup.add(dome);

    const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.18, 20), chromeMat);
    baseCap.position.y = -0.92;
    bottleGroup.add(baseCap);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.34, 12), ringOrangeMat);
    nozzle.position.y = 1.38;
    bottleGroup.add(nozzle);

    spinner.add(bottleGroup);

    // Counter-rotating neon energy halo rings around the floating cylinder
    const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.065, 10, 32), ringCyanMat);
    outerHalo.rotation.x = Math.PI / 3;
    spinner.add(outerHalo);

    const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 10, 28), ringOrangeMat);
    innerHalo.rotation.y = Math.PI / 3;
    spinner.add(innerHalo);

    group.add(spinner);
    group.userData = { spinner, outerHalo, innerHalo, groundRing, phase: Math.random() * Math.PI * 2 };
    return group;
  }

  function buildExplosiveBarrelCluster() {
    const group = new THREE.Group();
    const drumRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.4,
      metalness: 0.55,
      roughness: 0.35,
    });
    const bandYellowMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.5,
      roughness: 0.35,
    });
    const offsets = [[-0.78, 0.72, 0.3], [0.78, 0.72, 0.3], [0, 0.72, -0.75], [0, 2.08, 0.05]];
    for (const [bx, by, bz] of offsets) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.38, 14), drumRedMat);
      barrel.position.set(bx, by, bz);
      barrel.castShadow = true;
      group.add(barrel);

      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.565, 0.565, 0.28, 14), bandYellowMat);
      stripe.position.set(bx, by, bz);
      group.add(stripe);
    }
    return group;
  }

  function buildSmashBarrier() {
    const group = new THREE.Group();
    for (let i = -1; i <= 1; i++) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.02, 0.9), i === 0 ? whiteMat : coneMat);
      block.position.set(i * 1.24, 0.51, 0);
      block.castShadow = true;
      group.add(block);

      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.94), i === 0 ? coneMat : whiteMat);
      topBar.position.set(i * 1.24, 0.9, 0);
      group.add(topBar);
    }
    return group;
  }

  let rng = mulberry32(421337);
  function nextRand() {
    return rng();
  }

  const challenges = [];

  const items = [
    { kind: 'nitro', z: -180, width: 2.8, length: 3.0, height: 2.5 },
    { kind: 'barrel', z: -245, width: 3.0, length: 2.6, height: 2.6 },
    { kind: 'launch', z: -315, width: 5.4, length: 16, height: 3.0 },
    { kind: 'boost', z: -480, width: 5.2, length: 15, height: 0 },
    { kind: 'smashBarrier', z: -565, width: 3.8, length: 1.5, height: 1.1 },
    { kind: 'nitro', z: -635, width: 2.8, length: 3.0, height: 2.5 },
    { kind: 'hazard', z: -760, width: 4.4, length: 4.5, height: 1.5 },
    { kind: 'barrel', z: -875, width: 3.0, length: 2.6, height: 2.6 },
    { kind: 'mega', z: -1010, width: 9.6, length: 34, height: 7.8 },
    { kind: 'nitro', z: -1200, width: 2.8, length: 3.0, height: 2.5 },
    { kind: 'boost', z: -1350, width: 5.2, length: 15, height: 0 },
    { kind: 'smashBarrier', z: -1475, width: 3.8, length: 1.5, height: 1.1 },
    { kind: 'launch', z: -1610, width: 5.4, length: 16, height: 3.0 },
    { kind: 'nitro', z: -1760, width: 2.8, length: 3.0, height: 2.5 },
    { kind: 'hazard', z: -1910, width: 4.4, length: 4.5, height: 1.5 },
    { kind: 'barrel', z: -2015, width: 3.0, length: 2.6, height: 2.6 },
    { kind: 'boost', z: -2110, width: 5.2, length: 15, height: 0 },
    { kind: 'smashBarrier', z: -2200, width: 3.8, length: 1.5, height: 1.1 },
    { kind: 'mega', z: -2325, width: 9.6, length: 34, height: 7.8 },
    { kind: 'nitro', z: -2510, width: 2.8, length: 3.0, height: 2.5 },
  ];

  const TOTAL_CYCLE = 2640;
  const hdBase = getHd4kBaseUrl();
  const nitroTankSlots = [];
  const barrelClusterSlots = [];
  const smashBarrierSlots = [];

  function pickLaneForKind(kind) {
    const pool = kind === 'mega' ? MEGA_RAMP_LANES : CHALLENGE_LANES;
    return pool[Math.floor(nextRand() * pool.length)];
  }

  for (const cfg of items) {
    let mesh;
    const laneX = pickLaneForKind(cfg.kind);
    if (cfg.kind === 'launch') {
      mesh = buildWedgeRamp(cfg.width, cfg.length, cfg.height, launchTex, 0x38bdf8);
    } else if (cfg.kind === 'mega') {
      mesh = buildWedgeRamp(cfg.width, cfg.length, cfg.height, megaTex, 0xf97316);
    } else if (cfg.kind === 'boost') {
      mesh = buildBoostPad();
    } else if (cfg.kind === 'nitro') {
      mesh = buildNitroCylinder();
      nitroTankSlots.push(mesh);
    } else if (cfg.kind === 'barrel') {
      mesh = buildExplosiveBarrelCluster();
      barrelClusterSlots.push(mesh);
    } else if (cfg.kind === 'smashBarrier') {
      mesh = buildSmashBarrier();
      smashBarrierSlots.push(mesh);
    } else {
      mesh = buildRoadworkHazard();
    }

    scene.add(mesh);
    challenges.push({
      mesh,
      kind: cfg.kind,
      baseZ: cfg.z,
      z: cfg.z,
      laneX,
      halfWidth: cfg.width * 0.5,
      halfLen: cfg.length * 0.5,
      height: cfg.height,
      triggered: false,
    });
  }

  // Swap road pickups/drums/barriers with real Poly Haven CC0 3D scans when local 4K pack is mounted!
  if (hdBase) {
    const loadNormalized = (file, targetH, cb) => {
      rampLoader.load(`${hdBase}/lods/${file}`, (gltf) => {
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const sz = new THREE.Vector3(); box.getSize(sz);
        const c = new THREE.Vector3(); box.getCenter(c);
        const sc = sz.y > 0.05 ? targetH / sz.y : 1;
        root.scale.setScalar(sc);
        root.position.set(-c.x * sc, -box.min.y * sc, -c.z * sc);
        cb(root);
      });
    };

    loadNormalized('propane_tank_lod0.glb', 2.05, (proto) => {
      proto.traverse((o) => {
        if (o.isMesh && o.material) {
          o.material = o.material.clone();
          o.material.color?.setHex(0x38bdf8);
          o.material.emissive?.setHex(0x0ea5e9);
          if ('emissiveIntensity' in o.material) o.material.emissiveIntensity = 0.55;
        }
      });
      for (const ng of nitroTankSlots) {
        const spinner = ng.userData.spinner;
        if (!spinner) continue;
        // Remove primitive bottleGroup (keep holographic halos!)
        const old = spinner.children.find((c) => c.type === 'Group');
        if (old) spinner.remove(old);
        const clone = proto.clone(true);
        clone.position.y -= 1.02;
        clone.rotation.z = 0.28;
        spinner.add(clone);
      }
    });

    loadNormalized('Barrel_01_lod0.glb', 1.38, (proto) => {
      const offsets = [[-0.78, 0, 0.3], [0.78, 0, 0.3], [0, 0, -0.75], [0, 1.36, 0.05]];
      for (const bg of barrelClusterSlots) {
        bg.clear();
        for (const [bx, by, bz] of offsets) {
          const c = proto.clone(true);
          c.position.x += bx; c.position.y += by; c.position.z += bz;
          bg.add(c);
        }
      }
    });

    loadNormalized('concrete_road_barrier_lod0.glb', 1.12, (proto) => {
      for (const sg of smashBarrierSlots) {
        sg.clear();
        for (const ox of [-1.2, 1.2]) {
          const c = proto.clone(true);
          c.position.x += ox;
          sg.add(c);
        }
      }
    });
  }

  function resetWithSeed(seed = 421337) {
    rng = mulberry32(seed);
    for (const c of challenges) {
      c.z = c.baseZ;
      c.laneX = pickLaneForKind(c.kind);
      c.triggered = false;
      c.mesh.visible = true;
    }
  }

  let timeAcc = 0;

  function update(roadDistance, worldAdvance, dt) {
    timeAcc += dt;
    const blinkOn = Math.sin(timeAcc * 11) > 0;
    boostTex.offset.y = -(timeAcc * 3.6) % 1;

    for (const c of challenges) {
      c.z += worldAdvance;
      if (c.z > 80) {
        c.z -= TOTAL_CYCLE;
        c.triggered = false;
        c.mesh.visible = true;
        c.laneX = pickLaneForKind(c.kind);
      }

      const f = getRoadFrameInto(_frame, roadDistance, c.z);
      c.mesh.position.set(f.x + c.laneX, f.y, c.z);
      c.mesh.rotation.set(f.pitch, f.yaw, 0);

      if (c.kind === 'hazard' && c.mesh.userData.beacons) {
        c.mesh.userData.beacons[0].visible = blinkOn;
        c.mesh.userData.beacons[1].visible = !blinkOn;
      } else if (c.kind === 'nitro' && !c.triggered && c.mesh.userData.spinner) {
        const ud = c.mesh.userData;
        ud.spinner.rotation.y += dt * 3.4;
        ud.spinner.position.y = 1.68 + Math.sin(timeAcc * 4.0 + ud.phase) * 0.36;
        ud.outerHalo.rotation.z += dt * 4.5;
        ud.innerHalo.rotation.x -= dt * 5.2;
        const pulse = 1.0 + Math.sin(timeAcc * 6.0 + ud.phase) * 0.14;
        ud.groundRing.scale.set(pulse, pulse, 1);
      }
    }
  }

  function sampleRampSurface(playerLaneX, sampleZ, playerRelY) {
    let bestY = 0;
    let bestRamp = null;

    for (const c of challenges) {
      if (c.kind !== 'launch' && c.kind !== 'mega') continue;
      if (Math.abs(playerLaneX - c.laneX) > c.halfWidth + 0.85) continue;

      const relZ = sampleZ - c.z;
      if (relZ <= c.halfLen && relZ >= -c.halfLen) {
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
   * 2-Axle ramp sampling plus speed-only Boost Pads, floating Nitro Cylinders, and Hazards.
   */
  function evaluatePlayerInteraction(playerLaneX, playerRelY) {
    const front = sampleRampSurface(playerLaneX, -1.85, playerRelY);
    const rear = sampleRampSurface(playerLaneX, 1.85, playerRelY);

    let groundHeight = 0;
    let rampSlope = 0;
    const onRamp = front.ramp || rear.ramp;

    if (front.ramp && rear.ramp) {
      groundHeight = (front.y + rear.y) * 0.5;
      rampSlope = Math.atan2(front.y - rear.y, 3.7);
    } else if (front.ramp) {
      groundHeight = front.y * 0.5;
      rampSlope = Math.atan2(front.y, 3.7);
    } else if (rear.ramp) {
      groundHeight = rear.y;
      rampSlope = Math.atan2(rear.ramp.height, rear.ramp.halfLen * 2);
    }

    let boostTriggered = false;
    let nitroPickup = false;
    let hazardHit = false;
    let barrelHit = false;
    let smashHit = false;

    for (const c of challenges) {
      if (Math.abs(c.z) > c.halfLen + 4.0) continue;

      if (c.kind === 'boost') {
        if (!c.triggered && Math.abs(c.z) < c.halfLen && Math.abs(playerLaneX - c.laneX) < c.halfWidth + 0.9 && playerRelY < 0.75) {
          c.triggered = true;
          boostTriggered = true;
        }
      } else if (c.kind === 'nitro') {
        if (!c.triggered && Math.abs(c.z) < 3.6 && Math.abs(playerLaneX - c.laneX) < 2.65 && playerRelY < 3.8) {
          c.triggered = true;
          c.mesh.visible = false;
          nitroPickup = true;
        }
      } else if (c.kind === 'barrel') {
        if (!c.triggered && Math.abs(c.z) < 2.6 && Math.abs(playerLaneX - c.laneX) < 2.55 && playerRelY < 2.8) {
          c.triggered = true;
          c.mesh.visible = false;
          barrelHit = true;
        }
      } else if (c.kind === 'smashBarrier') {
        if (!c.triggered && Math.abs(c.z) < 2.2 && Math.abs(playerLaneX - c.laneX) < 2.65 && playerRelY < 1.5) {
          c.triggered = true;
          c.mesh.visible = false;
          smashHit = true;
        }
      } else if (c.kind === 'hazard') {
        if (Math.abs(c.z) < 2.35 && Math.abs(playerLaneX - c.laneX) < 2.65 && playerRelY < 1.65) {
          hazardHit = true;
        }
      }
    }

    return {
      groundHeight,
      rampSlope,
      // True geometric slope of the ramp under the car (rise / run of the
      // wedge itself). rampSlope above is an axle-chord angle used for
      // body pitch while climbing; at the lip it no longer equals the
      // wedge angle, so launch physics reads this instead.
      rampAngle: onRamp ? Math.atan2(onRamp.height, onRamp.halfLen * 2) : 0,
      onRamp,
      frontOnRamp: !!front.ramp,
      rearOnRamp: !!rear.ramp,
      boostTriggered,
      nitroPickup,
      barrelHit,
      smashHit,
      hazardHit,
    };
  }

  /**
   * Computes a safe escape lane ahead of ramps/hazards (+Z approach side up to 145m before ramp entry!)
   * and returns immediate lateral clamp bounds if a traffic car ever gets close to overlapping a ramp.
   */
  function getClearLaneForTraffic(laneX, z) {
    for (const c of challenges) {
      if (c.kind === 'boost' || c.kind === 'nitro') continue;

      // Traffic drives toward -Z relative to stationary ramps, approaching from +Z!
      const inApproachZone = z >= c.z - c.halfLen - 12 && z <= c.z + c.halfLen + 145;
      const clearance = c.halfWidth + 2.85;
      if (inApproachZone && Math.abs(laneX - c.laneX) < clearance) {
        const rightEscape = c.laneX + c.halfWidth + 3.4;
        const leftEscape = c.laneX - c.halfWidth - 3.4;
        const preferRight = laneX >= c.laneX;
        let escapeX;
        if (preferRight) {
          escapeX = rightEscape <= 15.6 ? rightEscape : leftEscape;
        } else {
          escapeX = leftEscape >= -15.6 ? leftEscape : rightEscape;
        }
        return {
          escapeX: Math.max(-15.6, Math.min(15.6, escapeX)),
          inOverlapZone: z >= c.z - c.halfLen - 4 && z <= c.z + c.halfLen + 5,
        };
      }
    }
    return null;
  }

  function isBlockedForTrafficSpawn(candidateX, candidateZ) {
    for (const c of challenges) {
      if (c.kind === 'boost' || c.kind === 'nitro') continue;
      if (candidateZ >= c.z - c.halfLen - 28 && candidateZ <= c.z + c.halfLen + 90) {
        if (Math.abs(candidateX - c.laneX) < c.halfWidth + 3.1) {
          return true;
        }
      }
    }
    return false;
  }

  return {
    update,
    resetWithSeed,
    evaluatePlayerInteraction,
    getClearLaneForTraffic,
    isBlockedForTrafficSpawn,
  };
}
