import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const trafficLoader = new GLTFLoader();
const trafficDraco = new DRACOLoader();
trafficDraco.setDecoderPath('./assets/draco/');
trafficLoader.setDRACOLoader(trafficDraco);

const trafficProtoCache = new Map();
function loadTrafficProto(url) {
  if (!trafficProtoCache.has(url)) {
    trafficProtoCache.set(url, trafficLoader.loadAsync(url).then((g) => g.scene));
  }
  return trafficProtoCache.get(url);
}

let trafficAoMat = null;
function getTrafficAoMaterial() {
  if (!trafficAoMat) {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 256;
    aoCanvas.height = 512;
    const tex = new THREE.CanvasTexture(aoCanvas);
    trafficAoMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const img = new Image();
    img.src = './assets/textures/ferrari_ao.png';
    img.onload = () => {
      const ctx = aoCanvas.getContext('2d');
      ctx.drawImage(img, 0, 0, aoCanvas.width, aoCanvas.height);
      const id = ctx.getImageData(0, 0, aoCanvas.width, aoCanvas.height);
      const data = id.data;
      for (let i = 0; i < data.length; i += 4) {
        const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = Math.round(Math.max(0, 255 - lum) * 0.92);
      }
      ctx.putImageData(id, 0, 0);
      tex.needsUpdate = true;
    };
  }
  return trafficAoMat;
}

const TRAFFIC_PAINT_COLORS = [
  0x1e293b, // Obsidian Metallic
  0xdbeafe, // Metallic Pearl Silver
  0x991b1b, // Burgundy Metallic
  0x1e3a8a, // Deep Sapphire Blue
  0x475569, // Gunmetal Graphite
  0xb45309, // Autumn Bronze
  0x065f46, // British Racing Green
  0xf8fafc, // Glacier White
];

const TRAFFIC_GLB_SPECS = {
  sedan: {
    // 2012 Dodge Charger R/T Sedan: native front +Z -> rotY = Math.PI
    url: './assets/models/traffic/dodge_charger.glb',
    rotY: Math.PI,
    targetWidth: 2.34,
    paintKeys: ['color_ch', 'ext1', 'untitledvehicle_exterior'],
    glassKeys: ['d_glass', 'windows', 'glass_surr', 'wind'],
    tailY: 0.92,
    speedMin: 0.74,
    speedSpan: 0.2,
  },
  suv: {
    // 2013 Jeep Grand Cherokee SRT8: native front -Z -> rotY = 0
    url: './assets/models/traffic/jeep_srt8.glb',
    rotY: 0,
    targetWidth: 2.44,
    paintKeys: ['carskin', 'skin1', 'door'],
    glassKeys: ['windshield', 'window'],
    tailY: 1.06,
    speedMin: 0.68,
    speedSpan: 0.2,
  },
  coupe: {
    // Detailed Sports Coupe with real spinning wheels: native front +Z -> rotY = Math.PI
    url: './assets/models/traffic/city_coupe.glb',
    rotY: Math.PI,
    targetWidth: 2.28,
    paintKeys: ['body'],
    glassKeys: ['glass'],
    tailY: 0.88,
    speedMin: 0.88,
    speedSpan: 0.24,
  },
};

function createDetailedSemiHauler(paintHex, envMap) {
  const g = new THREE.Group();
  const wheels = [];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    metalness: 0.55,
    roughness: 0.28,
    clearcoat: 0.65,
    envMap,
  });
  const containerMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.48,
    metalness: 0.18,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    roughness: 0.42,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.95,
    roughness: 0.12,
    envMap,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.8 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x09101c,
    metalness: 0.25,
    roughness: 0.05,
    clearcoat: 1.0,
    envMap,
    envMapIntensity: 1.6,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.88 });

  // Corrugated box trailer
  const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.76, 2.75, 6.85), containerMat);
  trailer.position.set(0, 2.26, 1.48);
  trailer.castShadow = true;
  trailer.receiveShadow = true;
  g.add(trailer);

  for (const sx of [-1.39, 1.39]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 6.6), stripeMat);
    stripe.position.set(sx, 2.2, 1.48);
    g.add(stripe);
  }

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.44, 9.3), darkMat);
  chassis.position.set(0, 0.72, 0.12);
  g.add(chassis);

  // Sculpted Semi Tractor Cab + Aerodynamic Sleeper Roof Fairing
  const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.54, 2.15, 2.2), paintMat);
  sleeper.position.set(0, 1.98, -2.95);
  sleeper.castShadow = true;
  g.add(sleeper);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.05, 1.45), paintMat);
  hood.position.set(0, 1.36, -4.35);
  hood.castShadow = true;
  g.add(hood);

  const fairing = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.72, 1.6), paintMat);
  fairing.position.set(0, 3.24, -2.75);
  fairing.rotation.x = 0.24;
  g.add(fairing);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.76, 0.1), glassMat);
  windshield.position.set(0, 2.38, -3.98);
  windshield.rotation.x = -0.22;
  g.add(windshield);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.82, 0.12), chromeMat);
  grille.position.set(0, 1.34, -5.08);
  g.add(grille);

  for (const sx of [-1.2, 1.2]) {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 10), chromeMat);
    stack.position.set(sx, 2.45, -2.05);
    g.add(stack);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.12), chromeMat);
    mirror.position.set(sx * 1.18, 2.15, -3.72);
    g.add(mirror);
  }

  for (const [wx, wz] of [
    [-1.32, -3.95],
    [1.32, -3.95],
    [-1.34, 1.15],
    [1.34, 1.15],
    [-1.34, 3.55],
    [1.34, 3.55],
  ]) {
    const wGroup = new THREE.Group();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.38, 20), tireMat);
    t.rotation.z = Math.PI / 2;
    t.castShadow = true;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 14), chromeMat);
    r.rotation.z = Math.PI / 2;
    wGroup.add(t, r);
    wGroup.position.set(wx, 0.56, wz);
    g.add(wGroup);
    wheels.push(wGroup);
  }

  return { modelGroup: g, wheels, halfZ: 4.95, bodyW: 2.74, tailY: 1.05 };
}

/**
 * High-Detail GLTF Bot Traffic Fleet:
 * Uses real Dodge Charger R/T, Jeep Grand Cherokee SRT8, Sports Coupe GLBs + Semi Hauler
 * with exact Box3 road-bottom grounding (y = 0.000), baked Ground Contact AO, LED tails & blinkers.
 */
export function createTrafficVehicle(envMap) {
  const roll = Math.random();
  const type = roll < 0.14 ? 'truck' : roll < 0.44 ? 'suv' : roll < 0.74 ? 'sedan' : 'coupe';

  const group = new THREE.Group();
  const colorHex = TRAFFIC_PAINT_COLORS[Math.floor(Math.random() * TRAFFIC_PAINT_COLORS.length)];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 0.95,
    clearcoatRoughness: 0.06,
    envMap,
    envMapIntensity: 1.25,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a101d,
    metalness: 0.25,
    roughness: 0.05,
    clearcoat: 1.0,
    envMap,
    envMapIntensity: 1.75,
  });

  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xee0000, emissiveIntensity: 2.1 });
  const blinkerMat = new THREE.MeshStandardMaterial({ color: 0xffa600, emissive: 0xff8800, emissiveIntensity: 3.0 });

  const wheels = [];
  let halfZ = 2.75;
  let speed = 0.78;
  let bodyW = 2.34;
  let tailY = 0.92;

  // Ground Contact AO Shadow directly underneath every bot car
  const aoGeo = new THREE.PlaneGeometry(type === 'truck' ? 4.2 : 3.55, type === 'truck' ? 11.4 : 6.9);
  const aoShadow = new THREE.Mesh(aoGeo, getTrafficAoMaterial());
  aoShadow.rotation.x = -Math.PI / 2;
  aoShadow.position.set(0, 0.025, 0);
  group.add(aoShadow);

  const leftSignal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), blinkerMat);
  const rightSignal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), blinkerMat);
  leftSignal.visible = false;
  rightSignal.visible = false;

  if (type === 'truck') {
    speed = 0.54 + Math.random() * 0.16;
    const semi = createDetailedSemiHauler(colorHex, envMap);
    halfZ = semi.halfZ;
    bodyW = semi.bodyW;
    tailY = semi.tailY;
    group.add(semi.modelGroup);
    wheels.push(...semi.wheels);

    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), headMat);
      hl.position.set(sx * 0.92, 0.95, -5.06);
      group.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.08), tailMat);
      tl.position.set(sx * 0.95, tailY, 4.92);
      group.add(tl);
    }
    leftSignal.position.set(-1.32, tailY, 4.94);
    rightSignal.position.set(1.32, tailY, 4.94);
  } else {
    const spec = TRAFFIC_GLB_SPECS[type];
    speed = spec.speedMin + Math.random() * spec.speedSpan;
    bodyW = spec.targetWidth;
    tailY = spec.tailY;

    leftSignal.position.set(-bodyW * 0.45, tailY, 2.68);
    rightSignal.position.set(bodyW * 0.45, tailY, 2.68);

    loadTrafficProto(spec.url)
      .then((proto) => {
        const clone = proto.clone(true);
        const pivot = new THREE.Group();
        clone.rotation.y = spec.rotY;
        pivot.add(clone);
        pivot.updateMatrixWorld(true);

        const rawBox = new THREE.Box3().setFromObject(pivot);
        const rawSz = new THREE.Vector3();
        rawBox.getSize(rawSz);
        const s = spec.targetWidth / Math.max(0.001, rawSz.x);
        pivot.scale.setScalar(s);
        pivot.updateMatrixWorld(true);

        const scaledBox = new THREE.Box3().setFromObject(pivot);
        const scaledCenter = new THREE.Vector3();
        const scaledSz = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getSize(scaledSz);

        pivot.position.x -= scaledCenter.x;
        pivot.position.z -= scaledCenter.z;
        pivot.position.y -= scaledBox.min.y;

        clone.traverse((obj) => {
          if (!obj.isMesh) return;
          obj.castShadow = true;
          obj.receiveShadow = true;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const next = mats.map((m) => {
            const mn = (m?.name || '').toLowerCase();
            if (spec.paintKeys.some((k) => mn.includes(k))) return paintMat;
            if (spec.glassKeys.some((k) => mn.includes(k))) return glassMat;
            const c = m.clone();
            if (envMap) c.envMap = envMap;
            return c;
          });
          obj.material = Array.isArray(obj.material) ? next : next[0];
        });

        const rz = scaledSz.z * 0.49;
        leftSignal.position.set(-bodyW * 0.44, tailY, rz + 0.04);
        rightSignal.position.set(bodyW * 0.44, tailY, rz + 0.04);

        for (const sx of [-1, 1]) {
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.06), tailMat);
          tl.position.set(sx * (bodyW * 0.34), tailY, rz + 0.02);
          group.add(tl);
        }

        group.userData.halfZ = rz;
        group.add(pivot);
      })
      .catch(() => {});
  }

  group.add(leftSignal, rightSignal);

  group.userData = {
    type,
    speed,
    laneX: 0,
    targetX: 0,
    laneTimer: 1.5 + Math.random() * 2.5,
    canWeave: type !== 'truck',
    honked: false,
    passed: false,
    wheels,
    halfZ,
    leftSignal,
    rightSignal,
  };

  return group;
}
