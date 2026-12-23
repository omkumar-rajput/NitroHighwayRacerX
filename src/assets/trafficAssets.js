import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const trafficLoader = new GLTFLoader();
const trafficDraco = new DRACOLoader();
trafficDraco.setDecoderPath('./assets/draco/');
trafficLoader.setDRACOLoader(trafficDraco);

const mergedProtoCache = new Map();

function normalizeGeoForMerge(geo, matrixWorld) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.applyMatrix4(matrixWorld);
  for (const attr of Object.keys(g.attributes)) {
    if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') {
      g.deleteAttribute(attr);
    }
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const cnt = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
  }
  return g;
}

function addVertexColor(geo, hexColor) {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(hexColor);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function loadMergedTrafficProto(url, spec) {
  if (!mergedProtoCache.has(url)) {
    const p = trafficLoader.loadAsync(url).then((gltf) => {
      const root = gltf.scene;
      root.rotation.y = spec.rotY || 0;
      root.updateMatrixWorld(true);

      const paintGeos = [];
      const glassGeos = [];
      const flatTrimGeos = [];
      const trimBuckets = new Map(); // textured trims only: key -> { mat, geos[] }

      root.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const m = mats[0];
        const mn = (m?.name || '').toLowerCase();
        const g = normalizeGeoForMerge(obj.geometry, obj.matrixWorld);

        if (spec.paintKeys.some((k) => mn.includes(k))) {
          paintGeos.push(g);
        } else if (spec.glassKeys.some((k) => mn.includes(k))) {
          glassGeos.push(g);
        } else {
          // Collapse ALL trim/wheel/grille/interior meshes into ONE vertex-colored trim mesh
          // (slashes draw calls from ~20 per car down to 3-4 while preserving visual detail!)
          let hex = m?.color ? m.color.getHex() : 0x333333;
          if (mn.includes('tire') || mn.includes('rubber') || mn.includes('wheel_t')) hex = 0x161920;
          else if (mn.includes('chrome') || mn.includes('silver') || mn.includes('rim')) hex = 0xdbe4ee;
          else if (mn.includes('light') || mn.includes('head')) hex = 0xe2f1ff;
          else if (mn.includes('tail') || mn.includes('brake')) hex = 0xaa1111;
          else if (m?.map && hex === 0xffffff) hex = 0x3a404c;
          flatTrimGeos.push(addVertexColor(g, hex));
        }
      });

      const paintGeo = paintGeos.length ? mergeGeometries(paintGeos, false) : null;
      const glassGeo = glassGeos.length ? mergeGeometries(glassGeos, false) : null;
      const trims = [];
      if (flatTrimGeos.length) {
        const mg = mergeGeometries(flatTrimGeos, false);
        if (mg) {
          trims.push({
            geo: mg,
            mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 }),
          });
        }
      }
      for (const bucket of trimBuckets.values()) {
        if (bucket.geos.length) {
          const mg = mergeGeometries(bucket.geos, false);
          if (mg) trims.push({ geo: mg, mat: bucket.mat });
        }
      }
      return { paintGeo, glassGeo, trims };
    });
    mergedProtoCache.set(url, p);
  }
  return mergedProtoCache.get(url);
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
    // Pre-normalized 2012 Dodge Charger R/T Sedan: front -Z, y=0 ground (2.34 x 1.67 x 5.70)
    url: './assets/models/traffic/dodge_charger.glb',
    rotY: 0,
    targetWidth: 2.34,
    paintKeys: ['color_ch', 'ext1', 'untitledvehicle_exterior'],
    glassKeys: ['d_glass', 'windows', 'glass_surr', 'wind'],
    tailY: 0.92,
    halfZ: 2.82,
    speedMin: 0.74,
    speedSpan: 0.2,
  },
  suv: {
    // Pre-normalized 2013 Jeep Grand Cherokee SRT8: front -Z, y=0 ground (2.44 x 2.15 x 5.48)
    url: './assets/models/traffic/jeep_srt8.glb',
    rotY: 0,
    targetWidth: 2.44,
    paintKeys: ['carskin', 'skin1', 'door'],
    glassKeys: ['windshield', 'window'],
    tailY: 1.06,
    halfZ: 2.70,
    speedMin: 0.68,
    speedSpan: 0.2,
  },
  coupe: {
    // Pre-normalized Sports Coupe: front -Z, y=0 ground (2.28 x 1.56 x 4.81)
    url: './assets/models/traffic/city_coupe.glb',
    rotY: 0,
    targetWidth: 2.28,
    paintKeys: ['body'],
    glassKeys: ['glass'],
    tailY: 0.88,
    halfZ: 2.38,
    speedMin: 0.88,
    speedSpan: 0.24,
  },
};

let sharedTrafficPools = null;
function getSharedTrafficPools() {
  if (!sharedTrafficPools) {
    sharedTrafficPools = {
      paints: TRAFFIC_PAINT_COLORS.map((hex) => new THREE.MeshPhysicalMaterial({
        color: hex,
        metalness: 0.62,
        roughness: 0.22,
        clearcoat: 0.9,
        clearcoatRoughness: 0.14,
        envMapIntensity: 1.38,
      })),
      glass: new THREE.MeshStandardMaterial({
        color: 0x0a101d,
        metalness: 0.28,
        roughness: 0.08,
        envMapIntensity: 1.75,
      }),
      head: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.2 }),
      tail: new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xee0000, emissiveIntensity: 2.1 }),
      blinker: new THREE.MeshStandardMaterial({ color: 0xffa600, emissive: 0xff8800, emissiveIntensity: 3.0 }),
      aoCarGeo: new THREE.PlaneGeometry(3.55, 6.9),
      aoTruckGeo: new THREE.PlaneGeometry(4.2, 11.4),
      signalGeo: new THREE.BoxGeometry(0.18, 0.14, 0.12),
      carTailGeo: mergeGeometries([
        new THREE.BoxGeometry(0.42, 0.14, 0.06).translate(-0.78, 0, 0).toNonIndexed(),
        new THREE.BoxGeometry(0.42, 0.14, 0.06).translate(0.78, 0, 0).toNonIndexed(),
      ], false),
      truckHeadGeo: mergeGeometries([
        new THREE.BoxGeometry(0.42, 0.16, 0.08).translate(-0.92, 0, 0).toNonIndexed(),
        new THREE.BoxGeometry(0.42, 0.16, 0.08).translate(0.92, 0, 0).toNonIndexed(),
      ], false),
      truckTailGeo: mergeGeometries([
        new THREE.BoxGeometry(0.52, 0.18, 0.08).translate(-0.95, 0, 0).toNonIndexed(),
        new THREE.BoxGeometry(0.52, 0.18, 0.08).translate(0.95, 0, 0).toNonIndexed(),
      ], false),
      clonedByUrl: new Map(),
      semiShared: null,
    };
  }
  return sharedTrafficPools;
}

function getSemiShared(pools, envMap) {
  if (!pools.semiShared) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    const e = new THREE.Euler();
    const xform = (geo, px, py, pz, rx = 0, ry = 0, rz = 0) => {
      e.set(rx, ry, rz);
      q.setFromEuler(e);
      p.set(px, py, pz);
      m.compose(p, q, s);
      return normalizeGeoForMerge(geo, m);
    };

    const paintGeos = [
      xform(new THREE.BoxGeometry(0.04, 0.34, 6.6), -1.39, 2.2, 1.48),
      xform(new THREE.BoxGeometry(0.04, 0.34, 6.6), 1.39, 2.2, 1.48),
      xform(new THREE.BoxGeometry(2.54, 2.15, 2.2), 0, 1.98, -2.95),
      xform(new THREE.BoxGeometry(2.38, 1.05, 1.45), 0, 1.36, -4.35),
      xform(new THREE.BoxGeometry(2.34, 0.72, 1.6), 0, 3.24, -2.75, 0.24, 0, 0),
    ];
    const chromeGeos = [
      xform(new THREE.BoxGeometry(1.72, 0.82, 0.12), 0, 1.34, -5.08),
      xform(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 8), -1.2, 2.45, -2.05),
      xform(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 8), 1.2, 2.45, -2.05),
      xform(new THREE.BoxGeometry(0.18, 0.42, 0.12), -1.2 * 1.18, 2.15, -3.72),
      xform(new THREE.BoxGeometry(0.18, 0.42, 0.12), 1.2 * 1.18, 2.15, -3.72),
    ];

    const tireGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.38, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.4, 10);
    rimGeo.rotateZ(Math.PI / 2);

    const containerGeo = new THREE.BoxGeometry(2.76, 2.75, 6.85);
    containerGeo.translate(0, 2.26, 1.48);
    const chassisGeo = new THREE.BoxGeometry(2.6, 0.44, 9.3);
    chassisGeo.translate(0, 0.72, 0.12);
    const windshieldGeo = xform(new THREE.BoxGeometry(2.34, 0.76, 0.1), 0, 2.38, -3.98, -0.22, 0, 0);

    pools.semiShared = {
      containerGeo,
      chassisGeo,
      windshieldGeo,
      paintGeo: mergeGeometries(paintGeos, false),
      chromeGeo: mergeGeometries(chromeGeos, false),
      tireGeo,
      rimGeo,
      containerMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.18 }),
      darkMat: new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.8 }),
      chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.14, envMap }),
      tireMat: new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.88 }),
      lod1TrailerGeo: new THREE.BoxGeometry(2.76, 2.75, 6.85),
      lod1CabGeo: new THREE.BoxGeometry(2.5, 2.2, 3.0),
    };
    pools.semiShared.lod1TrailerGeo.translate(0, 2.26, 1.48);
    pools.semiShared.lod1CabGeo.translate(0, 1.8, -3.4);
  }
  return pools.semiShared;
}

function createDetailedSemiHauler(paintMat, pools, envMap) {
  const s = getSemiShared(pools, envMap);
  const g = new THREE.Group();
  const wheels = [];

  const trailer = new THREE.Mesh(s.containerGeo, s.containerMat);
  const chassis = new THREE.Mesh(s.chassisGeo, s.darkMat);
  const paintBody = new THREE.Mesh(s.paintGeo, paintMat);
  const windshield = new THREE.Mesh(s.windshieldGeo, pools.glass);
  const chrome = new THREE.Mesh(s.chromeGeo, s.chromeMat);
  g.add(trailer, chassis, paintBody, windshield, chrome);

  const wheelPositions = [
    [-1.32, 0.56, -3.95],
    [1.32, 0.56, -3.95],
    [-1.34, 0.56, 1.15],
    [1.34, 0.56, 1.15],
    [-1.34, 0.56, 3.55],
    [1.34, 0.56, 3.55],
  ];
  const tireMerged = mergeGeometries(
    wheelPositions.map(([wx, wy, wz]) => s.tireGeo.clone().translate(wx, wy, wz)),
    false
  );
  const rimMerged = mergeGeometries(
    wheelPositions.map(([wx, wy, wz]) => s.rimGeo.clone().translate(wx, wy, wz)),
    false
  );
  if (tireMerged) g.add(new THREE.Mesh(tireMerged, s.tireMat));
  if (rimMerged) g.add(new THREE.Mesh(rimMerged, s.chromeMat));

  return { modelGroup: g, wheels, halfZ: 4.95, bodyW: 2.74, tailY: 1.05, shared: s };
}

function getCarLod1Geos(pools) {
  if (!pools.carLod1) {
    const body = new THREE.BoxGeometry(2.25, 0.72, 4.9);
    body.translate(0, 0.62, 0);
    const cab = new THREE.BoxGeometry(1.88, 0.55, 2.45);
    cab.translate(0, 1.22, 0.15);
    pools.carLod1 = { body, cab };
  }
  return pools.carLod1;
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
  const lod0Group = new THREE.Group();
  const lod1Group = new THREE.Group();
  lod1Group.visible = false;
  group.add(lod0Group, lod1Group);

  const colorIdx = Math.floor(Math.random() * TRAFFIC_PAINT_COLORS.length);
  const pools = getSharedTrafficPools();

  const paintMat = pools.paints[colorIdx];
  const glassMat = pools.glass;
  const headMat = pools.head;
  const tailMat = pools.tail;
  const blinkerMat = pools.blinker;

  const wheels = [];
  let halfZ = 2.75;
  let speed = 0.78;
  let bodyW = 2.34;
  let tailY = 0.92;

  // Ground Contact AO Shadow directly underneath every bot car
  const aoShadow = new THREE.Mesh(type === 'truck' ? pools.aoTruckGeo : pools.aoCarGeo, getTrafficAoMaterial());
  aoShadow.rotation.x = -Math.PI / 2;
  aoShadow.position.set(0, 0.025, 0);
  lod0Group.add(aoShadow);

  const leftSignal = new THREE.Mesh(pools.signalGeo, blinkerMat);
  const rightSignal = new THREE.Mesh(pools.signalGeo, blinkerMat);
  leftSignal.visible = false;
  rightSignal.visible = false;

  if (type === 'truck') {
    speed = 0.54 + Math.random() * 0.16;
    const semi = createDetailedSemiHauler(paintMat, pools, envMap);
    halfZ = semi.halfZ;
    bodyW = semi.bodyW;
    tailY = semi.tailY;
    lod0Group.add(semi.modelGroup);
    wheels.push(...semi.wheels);

    const hl = new THREE.Mesh(pools.truckHeadGeo, headMat);
    hl.position.set(0, 0.95, -5.06);
    const tl = new THREE.Mesh(pools.truckTailGeo, tailMat);
    tl.position.set(0, tailY, 4.92);
    lod0Group.add(hl, tl);
    leftSignal.position.set(-1.32, tailY, 4.94);
    rightSignal.position.set(1.32, tailY, 4.94);

    lod1Group.add(
      new THREE.Mesh(semi.shared.lod1TrailerGeo, semi.shared.containerMat),
      new THREE.Mesh(semi.shared.lod1CabGeo, paintMat)
    );
  } else {
    const spec = TRAFFIC_GLB_SPECS[type];
    speed = spec.speedMin + Math.random() * spec.speedSpan;
    bodyW = spec.targetWidth;
    tailY = spec.tailY;
    halfZ = spec.halfZ;

    leftSignal.position.set(-bodyW * 0.44, tailY, halfZ + 0.04);
    rightSignal.position.set(bodyW * 0.44, tailY, halfZ + 0.04);

    const lod1Geos = getCarLod1Geos(pools);
    lod1Group.add(
      new THREE.Mesh(lod1Geos.body, paintMat),
      new THREE.Mesh(lod1Geos.cab, glassMat)
    );

    loadMergedTrafficProto(spec.url, spec)
      .then(({ paintGeo, glassGeo, trims }) => {
        if (paintGeo) {
          const pm = new THREE.Mesh(paintGeo, paintMat);
          pm.castShadow = false;
          pm.receiveShadow = false;
          lod0Group.add(pm);
        }
        if (glassGeo) {
          const gm = new THREE.Mesh(glassGeo, glassMat);
          gm.castShadow = false;
          gm.receiveShadow = false;
          lod0Group.add(gm);
        }
        for (const t of trims) {
          const tm = new THREE.Mesh(t.geo, t.mat);
          tm.castShadow = false;
          tm.receiveShadow = false;
          lod0Group.add(tm);
        }

        const tl = new THREE.Mesh(pools.carTailGeo, tailMat);
        tl.position.set(0, tailY, halfZ + 0.02);
        lod0Group.add(tl);

        group.userData.halfZ = halfZ;
      })
      .catch(() => {});
  }

  lod0Group.add(leftSignal, rightSignal);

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
    lod0Group,
    lod1Group,
    setLod(isFar) {
      if (group.userData.hdOverride) {
        lod0Group.visible = false;
        lod1Group.visible = false;
        return;
      }
      if (lod1Group.visible === isFar) return;
      lod0Group.visible = !isFar;
      lod1Group.visible = isFar;
    },
  };

  return group;
}
