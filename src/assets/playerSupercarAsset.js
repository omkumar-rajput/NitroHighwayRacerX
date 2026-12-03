import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

const modelCache = new Map();
function loadModelProto(url) {
  if (!modelCache.has(url)) {
    const p = gltfLoader.loadAsync(url).then((gltf) => gltf.scene);
    modelCache.set(url, p);
  }
  return modelCache.get(url);
}

let cachedAoTexture = null;
function getContactAoTexture() {
  if (!cachedAoTexture) {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 256;
    aoCanvas.height = 512;
    cachedAoTexture = new THREE.CanvasTexture(aoCanvas);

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
        data[i + 3] = Math.round(Math.max(0, 255 - lum) * 0.94);
      }
      ctx.putImageData(id, 0, 0);
      cachedAoTexture.needsUpdate = true;
    };
  }
  return cachedAoTexture;
}

/**
 * Per-car real-world GLB normalization specs derived from Three.js world bounds inspection.
 */
const CAR_MODEL_SPECS = {
  'apex-rs': {
    // Porsche 911 GT3: native front +Z, native width ~3.36
    url: './assets/models/cars/porsche_911.glb',
    rotY: Math.PI,
    targetWidth: 2.66,
    aoSize: [3.6, 7.6],
    exhausts: [[-0.24, 0.42, 3.05], [0.24, 0.42, 3.05]],
    cockpitCam: [-0.42, 1.38, -0.58],
    bonnetCam: [0, 1.32, -1.35],
    paintMatches: ['paint', 'coat'],
    glassMatches: ['window', 'glass'],
    tailMatches: ['brake', 'tail', 'rearlight'],
    headMatches: ['lights'],
    rimMatches: ['silver', 'rim'],
  },
  'viper-gtr': {
    // 1970 Chevrolet Chevelle SS 454: native front +Z, native width ~0.019
    url: './assets/models/cars/chevelle_ss.glb',
    rotY: Math.PI,
    targetWidth: 2.68,
    aoSize: [3.7, 7.8],
    exhausts: [[-0.86, 0.36, 3.15], [0.86, 0.36, 3.15]],
    cockpitCam: [-0.45, 1.42, -0.62],
    bonnetCam: [0, 1.34, -1.38],
    paintMatches: ['carpaint', 'paint'],
    glassMatches: ['window', 'int_glass', 'glass'],
    tailMatches: ['tail', 'brake'],
    headMatches: ['head', 'light'],
    rimMatches: ['ext_metal', 'chrome', 'rim'],
  },
  'solaris-v10': {
    // Ferrari 458 Italia: native front -Z, native width ~2.26
    url: './assets/models/ferrari.glb',
    rotY: 0,
    targetWidth: 2.66,
    aoSize: [3.7, 7.5],
    exhausts: [[-0.14, 0.54, 2.9], [0.14, 0.54, 2.9]],
    cockpitCam: [-0.46, 1.36, -0.05],
    bonnetCam: [0, 1.24, -1.78],
    isFerrari: true,
    paintMatches: ['body_color'],
    glassMatches: ['glass_gray'],
    tailMatches: ['taillight_glass'],
    headMatches: ['projector_glass'],
    rimMatches: ['metal_chrome', 'metal_gray'],
  },
  'nitro-xgt': {
    // Lamborghini Aventador: native front -X -> rotY = -PI/2 aligns -X onto -Z
    url: './assets/models/cars/lamborghini_aventador.glb',
    rotY: -Math.PI / 2,
    targetWidth: 2.74,
    aoSize: [3.8, 7.8],
    exhausts: [[-0.22, 0.56, 3.0], [0.22, 0.56, 3.0]],
    cockpitCam: [-0.46, 1.3, -0.65],
    bonnetCam: [0, 1.24, -1.42],
    paintMatches: ['mt_body'],
    glassMatches: ['mt_glass_translucent', 'mt_windscreens'],
    tailMatches: ['mt_turnlights'],
    headMatches: ['mt_light_emissive'],
    rimMatches: ['mt_chrome', 'mt_metal_brushed'],
  },
  'hyperion-450': {
    // McLaren P1 GTR: native front +Z
    url: './assets/models/cars/mclaren_p1_gtr.glb',
    rotY: Math.PI,
    targetWidth: 2.74,
    aoSize: [3.85, 7.8],
    exhausts: [[-0.18, 0.62, 2.95], [0.18, 0.62, 2.95]],
    cockpitCam: [-0.4, 1.34, -0.62],
    bonnetCam: [0, 1.26, -1.45],
    paintMatches: ['main_body', 'body'],
    glassMatches: ['headlight_glass', 'windshield', 'glass'],
    tailMatches: ['brake'],
    headMatches: ['headlight_light'],
    rimMatches: ['rims', 'disk'],
  },
};

function matchesAny(str, list) {
  if (!str || !list) return false;
  const s = str.toLowerCase();
  return list.some((k) => s.includes(k));
}

/**
 * Multi-Model GLTF Supercar Fleet Loader & Grounding Engine:
 * Loads all 5 genuine real-world famous car GLBs (`Porsche 911 GT3`, `Chevelle SS 454`,
 * `Ferrari 458 Italia`, `Lamborghini Aventador`, `McLaren P1 GTR`), normalizes scale/yaw,
 * mathematically grounds tires to exact `y = 0.000`, binds live HDR reflections & Contact AO.
 */
export function createPlayerSupercarAsset(envMap, carbonPBR, glowTexture, carConfig = null, isRival = false) {
  const carGroup = new THREE.Group();
  const bodySuspGroup = new THREE.Group();
  carGroup.add(bodySuspGroup);

  // Baked Ground Contact AO Shadow directly at y = 0.025 underneath chassis
  const aoMat = new THREE.MeshBasicMaterial({
    map: getContactAoTexture(),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 7.6), aoMat);
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.set(0, 0.025, 0);
  carGroup.add(aoPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carConfig ? carConfig.paintHex : 0xb91c1c,
    metalness: 0.78,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMap,
    envMapIntensity: 1.35,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: carConfig ? carConfig.wheelHex : 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
    envMap,
    envMapIntensity: 1.3,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: carConfig ? carConfig.caliperHex : 0xf59e0b,
    metalness: 0.65,
    roughness: 0.25,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1111,
    emissive: 0xff0000,
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.4,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.15,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    envMap,
    envMapIntensity: 1.6,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonPBR.map,
    normalMap: carbonPBR.normalMap,
    roughness: 0.34,
    metalness: 0.42,
  });

  const roofGroup = new THREE.Group();
  bodySuspGroup.add(roofGroup);

  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-0.49, 1.13, -0.49);
  bodySuspGroup.add(steeringWheelGroup);

  const seatedDriverGroup = new THREE.Group();
  bodySuspGroup.add(seatedDriverGroup);

  const frontSteerPivots = [];
  const spinWheels = [];

  // Fallback temporary stealth silhouette (rendered cleanly while GLB resolves)
  const fallbackMesh = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.92, 5.8), paintMat);
  fallbackMesh.position.set(0, 0.56, 0);
  bodySuspGroup.add(fallbackMesh);

  // Headlight SpotLight beams (player only)
  const headSpotLights = [];
  if (!isRival) {
    for (const hx of [-1.02, 1.02]) {
      const spot = new THREE.SpotLight(0xf0f7ff, 0.4, 240, Math.PI / 5, 0.52, 1.2);
      spot.position.set(hx, 0.72, -3.0);
      spot.target.position.set(hx * 1.25, 0.0, -70);
      carGroup.add(spot);
      carGroup.add(spot.target);
      headSpotLights.push(spot);
    }
  }

  // Protective Translucent Shield Bubble during blinking respawn
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.55, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    })
  );
  shieldMesh.scale.set(0.65, 0.45, 1.12);
  shieldMesh.position.y = 0.95;
  shieldMesh.visible = false;
  carGroup.add(shieldMesh);

  // Advanced Multi-Stage 3D Afterburner Plasma Plumes
  const afterburnerGroup = new THREE.Group();
  afterburnerGroup.visible = false;
  bodySuspGroup.add(afterburnerGroup);

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diamondMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const nozzles = [];
  for (let i = 0; i < 2; i++) {
    const nGroup = new THREE.Group();
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.25, 14, 1, true), outerFlameMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 1.1;
    nGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 1.4, 12), innerCoreMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.65;
    nGroup.add(innerCone);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105 - r * 0.02, 0.022, 8, 16), diamondMat);
      ring.position.z = 0.42 + r * 0.46;
      nGroup.add(ring);
      rings.push(ring);
    }

    afterburnerGroup.add(nGroup);
    nozzles.push({ nGroup, outerCone, innerCone, rings, phase: i * 1.9 });
  }

  let nitroLight = null;
  if (!isRival) {
    nitroLight = new THREE.PointLight(0x38bdf8, 0, 26, 1.6);
    nitroLight.position.set(0, 0.65, 3.8);
    bodySuspGroup.add(nitroLight);
  }

  // Active model holder & prebuilt instance map per carId so switching 1..5 is instant once loaded!
  const modelHolder = new THREE.Group();
  bodySuspGroup.add(modelHolder);
  const builtModels = new Map();
  let activeCarId = null;
  let activeSpec = CAR_MODEL_SPECS['nitro-xgt'];
  let activeRequestToken = 0;

  function buildNormalizedCarModel(carId, proto) {
    const spec = CAR_MODEL_SPECS[carId] || CAR_MODEL_SPECS['nitro-xgt'];
    const rawClone = proto.clone(true);

    // Orient forward axis toward -Z first inside orientPivot
    const orientPivot = new THREE.Group();
    rawClone.rotation.y = spec.rotY;
    orientPivot.add(rawClone);
    orientPivot.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(orientPivot);
    const rawSize = new THREE.Vector3();
    rawBox.getSize(rawSize);
    const uniScale = spec.targetWidth / Math.max(0.001, rawSize.x);
    orientPivot.scale.setScalar(uniScale);
    orientPivot.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(orientPivot);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    // Zero X-center, Z-center, and lift exact bottom tire contact mathematically to y = 0.000!
    orientPivot.position.x -= scaledCenter.x;
    orientPivot.position.z -= scaledCenter.z;
    orientPivot.position.y -= scaledBox.min.y;
    orientPivot.updateMatrixWorld(true);

    const localWheelNodes = {};
    let localSteeringNode = null;

    rawClone.traverse((obj) => {
      if (!obj.isMesh) {
        if (spec.isFerrari && ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].includes(obj.name)) {
          localWheelNodes[obj.name] = obj;
        }
        if (spec.isFerrari && obj.name === 'steering_wheel') {
          localSteeringNode = obj;
        }
        return;
      }

      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((m) => {
        const mName = m?.name || '';
        const oName = obj.name || '';
        if (matchesAny(mName, spec.paintMatches)) return paintMat;
        if (matchesAny(mName, spec.glassMatches)) return glassMat;
        if (matchesAny(mName, spec.tailMatches) || matchesAny(oName, spec.tailMatches)) return tailLightMat;
        if (matchesAny(mName, spec.headMatches) || matchesAny(oName, spec.headMatches)) return headLightMat;
        if (matchesAny(mName, spec.rimMatches)) return rimMat;
        if (mName.toLowerCase().includes('brake') && !mName.toLowerCase().includes('light')) return caliperMat;
        if (mName.toLowerCase().includes('carbon')) return carbonMat;
        const cloned = m.clone();
        if (envMap) cloned.envMap = envMap;
        return cloned;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    const carWrap = new THREE.Group();
    carWrap.add(orientPivot);
    const wheelsOut = [];
    const frontOut = [];
    let steerHolder = null;

    // Preserve Ferrari authentic hierarchical steering wheel & front/rear spin wheels
    if (spec.isFerrari) {
      for (const wName of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
        const wNode = localWheelNodes[wName];
        if (!wNode) continue;
        const steerPivot = new THREE.Group();
        steerPivot.position.set(
          wNode.position.x * uniScale - scaledCenter.x,
          wNode.position.y * uniScale - scaledBox.min.y,
          wNode.position.z * uniScale - scaledCenter.z
        );
        const spinGroup = new THREE.Group();
        wNode.position.set(0, 0, 0);
        wNode.scale.setScalar(uniScale);
        spinGroup.add(wNode);
        steerPivot.add(spinGroup);
        carWrap.add(steerPivot);
        wheelsOut.push(spinGroup);
        if (wName === 'wheel_fl' || wName === 'wheel_fr') frontOut.push(steerPivot);
      }

      if (localSteeringNode) {
        steerHolder = new THREE.Group();
        steerHolder.scale.setScalar(uniScale);
        localSteeringNode.position.set(0, 0, 0);
        localSteeringNode.rotation.set(Math.PI / 2, 0, 0);
        steerHolder.add(localSteeringNode);
      }
    }

    return { carWrap, wheelsOut, frontOut, steerHolder, spec };
  }

  function activateBuiltModel(carId) {
    const entry = builtModels.get(carId);
    if (!entry) return;

    while (modelHolder.children.length > 0) {
      modelHolder.remove(modelHolder.children[0]);
    }
    if (fallbackMesh.parent) fallbackMesh.parent.remove(fallbackMesh);

    while (steeringWheelGroup.children.length > 0) {
      steeringWheelGroup.remove(steeringWheelGroup.children[0]);
    }

    frontSteerPivots.length = 0;
    spinWheels.length = 0;

    modelHolder.add(entry.carWrap);
    frontSteerPivots.push(...entry.frontOut);
    spinWheels.push(...entry.wheelsOut);

    if (entry.steerHolder) {
      steeringWheelGroup.add(entry.steerHolder);
      steeringWheelGroup.position.set(-0.41, 1.01, -0.46);
    }

    activeSpec = entry.spec;
    aoPlane.scale.set(entry.spec.aoSize[0] / 3.8, entry.spec.aoSize[1] / 7.6, 1);

    nozzles[0].nGroup.position.set(...entry.spec.exhausts[0]);
    nozzles[1].nGroup.position.set(...entry.spec.exhausts[1]);
  }

  function layoutExhaustNozzles(carId) {
    const spec = CAR_MODEL_SPECS[carId] || CAR_MODEL_SPECS['nitro-xgt'];
    nozzles[0].nGroup.position.set(...spec.exhausts[0]);
    nozzles[1].nGroup.position.set(...spec.exhausts[1]);
    nozzles.forEach((n) => n.nGroup.scale.setScalar(carId === 'hyperion-450' ? 1.3 : 0.92));
  }

  let flameBlend = 0;
  function updateNitroFX(active, isBoostPad, dt, timeSec) {
    const target = active ? 1.0 : 0.0;
    flameBlend += (target - flameBlend) * Math.min(1, dt * 16);

    if (flameBlend < 0.03) {
      afterburnerGroup.visible = false;
      if (nitroLight) nitroLight.intensity = 0;
      return;
    }

    afterburnerGroup.visible = true;
    outerFlameMat.color.setHex(isBoostPad ? 0xa855f7 : 0x0ea5e9);
    outerFlameMat.opacity = 0.72 * flameBlend;
    innerCoreMat.opacity = 0.95 * flameBlend;
    diamondMat.opacity = 0.9 * flameBlend;

    for (const n of nozzles) {
      const flickerZ = 0.88 + Math.sin(timeSec * 68 + n.phase) * 0.16 + Math.cos(timeSec * 112) * 0.08;
      const flickerR = 0.92 + Math.sin(timeSec * 84 + n.phase) * 0.12;
      n.outerCone.scale.set(flickerR, flickerZ * flameBlend, flickerR);
      n.innerCone.scale.set(flickerR, flickerZ * flameBlend, flickerR);

      for (let r = 0; r < n.rings.length; r++) {
        const travel = (timeSec * 6.5 + r * 0.33 + n.phase * 0.2) % 1;
        n.rings[r].position.z = 0.3 + travel * 1.95 * flameBlend;
        const ringPulse = (1 - travel * 0.65) * (0.9 + Math.sin(timeSec * 50 + r) * 0.18);
        n.rings[r].scale.setScalar(Math.max(0.2, ringPulse));
      }
    }

    if (nitroLight) {
      nitroLight.color.setHex(isBoostPad ? 0xc084fc : 0x38bdf8);
      nitroLight.intensity = (6.5 + Math.sin(timeSec * 55) * 2.2) * flameBlend;
    }
  }

  function applyCarConfig(cfg) {
    if (!cfg) return;
    activeCarId = cfg.id;
    paintMat.color.setHex(cfg.paintHex);
    caliperMat.color.setHex(cfg.caliperHex);
    rimMat.color.setHex(cfg.wheelHex || 0xe2e8f0);
    layoutExhaustNozzles(cfg.id);

    if (builtModels.has(cfg.id)) {
      activateBuiltModel(cfg.id);
      return;
    }

    const spec = CAR_MODEL_SPECS[cfg.id] || CAR_MODEL_SPECS['nitro-xgt'];
    const token = ++activeRequestToken;
    loadModelProto(spec.url)
      .then((proto) => {
        if (!builtModels.has(cfg.id)) {
          builtModels.set(cfg.id, buildNormalizedCarModel(cfg.id, proto));
        }
        if (activeCarId === cfg.id && token === activeRequestToken) {
          activateBuiltModel(cfg.id);
        }
      })
      .catch((err) => console.warn(`Could not load ${spec.url}:`, err));
  }

  // Warm-cache all 5 famous player cars smoothly in background after initial car loads (player only)
  if (!isRival) {
    setTimeout(() => {
      Object.entries(CAR_MODEL_SPECS).forEach(([cid, sp]) => {
        loadModelProto(sp.url)
          .then((proto) => {
            if (!builtModels.has(cid)) {
              builtModels.set(cid, buildNormalizedCarModel(cid, proto));
            }
          })
          .catch(() => {});
      });
    }, 900);
  }

  function getCameraOffsets() {
    return {
      cockpit: activeSpec.cockpitCam || [-0.46, 1.38, -0.58],
      bonnet: activeSpec.bonnetCam || [0, 1.28, -1.55],
    };
  }

  applyCarConfig(carConfig || { id: 'nitro-xgt', paintHex: 0xb91c1c, accentHex: 0xf97316, caliperHex: 0xf59e0b, wheelHex: 0xf1f5f9 });

  return {
    carGroup,
    bodySuspGroup,
    roofGroup,
    steeringWheelGroup,
    seatedDriverGroup,
    shieldMesh,
    spinWheels,
    frontSteerPivots,
    tailLightMat,
    headSpotLights,
    applyCarConfig,
    updateNitroFX,
    getCameraOffsets,
  };
}
