import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
    // Porsche 911 GT3: real-world 4.52m * 1.28 = 5.79m
    url: './assets/models/cars/porsche_911.glb',
    rotY: 0,
    targetLength: 5.79,
    aoSize: [3.4, 7.2],
    exhausts: [[-0.24, 0.42, 2.92], [0.24, 0.42, 2.92]],
    platePos: [0, 0.62, 2.95],
    cockpitCam: [-0.42, 1.30, -0.45],
    bonnetCam: [0, 1.24, -1.35],
    paintMatches: ['paint'],
    glassMatches: ['window', 'glass'],
    tailMatches: ['brake', 'tail', 'rearlight'],
    headMatches: ['lights'],
    rimMatches: ['silver', 'rim'],
  },
  'viper-gtr': {
    // 1970 Chevrolet Chevelle SS 454: real-world 4.95m * 1.28 = 6.34m
    url: './assets/models/cars/chevelle_ss.glb',
    rotY: 0,
    targetLength: 6.34,
    aoSize: [3.3, 7.8],
    exhausts: [[-0.78, 0.36, 3.16], [0.78, 0.36, 3.16]],
    platePos: [0, 0.56, 3.22],
    cockpitCam: [-0.45, 1.38, -0.50],
    bonnetCam: [0, 1.32, -1.55],
    paintMatches: ['carpaint', 'paint'],
    glassMatches: ['window', 'int_glass', 'glass'],
    tailMatches: ['tail', 'brake'],
    headMatches: ['head', 'light'],
    rimMatches: ['ext_metal', 'chrome', 'rim'],
  },
  'solaris-v10': {
    // Ferrari 458 Italia: real-world 4.53m * 1.28 = 5.80m
    url: './assets/models/ferrari.glb',
    rotY: 0,
    targetLength: 5.80,
    aoSize: [3.6, 7.2],
    exhausts: [[-0.14, 0.48, 2.90], [0.14, 0.48, 2.90]],
    platePos: [0, 0.64, 2.93],
    cockpitCam: [-0.44, 1.24, -0.18],
    bonnetCam: [0, 1.16, -1.68],
    paintMatches: ['body_color'],
    glassMatches: ['glass_gray'],
    tailMatches: ['taillight_glass'],
    headMatches: ['projector_glass'],
    rimMatches: ['metal_chrome', 'metal_gray'],
  },
  'nitro-xgt': {
    // Lamborghini Aventador: real-world 4.78m * 1.28 = 6.12m
    url: './assets/models/cars/lamborghini_aventador.glb',
    rotY: -Math.PI / 2,
    targetLength: 6.12,
    aoSize: [3.7, 7.6],
    exhausts: [[-0.22, 0.52, 3.04], [0.22, 0.52, 3.04]],
    platePos: [0, 0.68, 3.07],
    cockpitCam: [-0.46, 1.22, -0.52],
    bonnetCam: [0, 1.14, -1.45],
    paintMatches: ['mt_body', 'mt_mirrorcover'],
    glassMatches: ['mt_glass_translucent', 'mt_windscreens'],
    tailMatches: ['mt_reflector'],
    headMatches: ['mt_light_emissive'],
    rimMatches: ['mt_chrome', 'mt_alloywheels'],
  },
  'hyperion-450': {
    // McLaren P1 GTR: real-world 4.60m * 1.28 = 5.89m
    url: './assets/models/cars/mclaren_p1_gtr.glb',
    rotY: 0,
    targetLength: 5.89,
    aoSize: [3.4, 7.3],
    exhausts: [[-0.16, 0.58, 2.92], [0.16, 0.58, 2.92]],
    platePos: [0, 0.72, 2.95],
    cockpitCam: [-0.40, 1.20, -0.52],
    bonnetCam: [0, 1.12, -1.48],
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
  const ownedGeometries = [];
  const ownedMaterials = [aoMat];

  const aoGeo = new THREE.PlaneGeometry(3.8, 7.6);
  ownedGeometries.push(aoGeo);
  const aoPlane = new THREE.Mesh(aoGeo, aoMat);
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.set(0, 0.025, 0);
  carGroup.add(aoPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carConfig ? carConfig.paintHex : 0xb91c1c,
    metalness: 0.62,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMap: null,
    envMapIntensity: 1.35,
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x15171b,
    roughness: 0.88,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: carConfig ? carConfig.wheelHex : 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
    envMap: null,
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
    envMap: null,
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

  // Rear 3D License / Number Plate displaying player name cleanly without blocking road view
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 512;
  plateCanvas.height = 128;
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  plateTex.anisotropy = 4;

  ownedMaterials.push(paintMat, rubberMat, rimMat, caliperMat, tailLightMat, headLightMat, glassMat, carbonMat);

  const plateGroup = new THREE.Group();
  const plateFrameGeo = new THREE.BoxGeometry(0.86, 0.25, 0.024);
  const plateFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 });
  const plateFrame = new THREE.Mesh(plateFrameGeo, plateFrameMat);
  plateFrame.position.z = -0.013;
  const plateFaceGeo = new THREE.PlaneGeometry(0.82, 0.21);
  const plateFaceMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateFace = new THREE.Mesh(plateFaceGeo, plateFaceMat);
  ownedGeometries.push(plateFrameGeo, plateFaceGeo);
  ownedMaterials.push(plateFrameMat, plateFaceMat);
  plateGroup.add(plateFrame, plateFace);
  bodySuspGroup.add(plateGroup);

  let lastPlateKey = '';
  function setPlateName(rawName, accentColor = '#38bdf8') {
    const clean = (String(rawName || 'RACER').trim() || 'RACER').slice(0, 12).toUpperCase();
    const key = `${clean}|${accentColor}`;
    if (key === lastPlateKey) return;
    lastPlateKey = key;

    const ctx = plateCanvas.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 512, 128);

    // Motorsport side band
    ctx.fillStyle = accentColor;
    ctx.fillRect(0, 0, 62, 128);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NX', 31, 66);

    // Subtle dark border
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 506, 122);

    // Crisp player name centered on plate
    ctx.fillStyle = '#0f172a';
    const fontSize = clean.length <= 7 ? 64 : clean.length <= 10 ? 52 : 44;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(clean, 286, 68);
    plateTex.needsUpdate = true;
  }
  setPlateName(isRival ? 'RIVAL' : 'RACER', isRival ? '#fb923c' : '#38bdf8');

  const frontSteerPivots = [];
  const spinWheels = [];

  // Fallback temporary stealth silhouette (rendered cleanly while GLB resolves):
  // a car-shaped low-detail proxy — painted body shell + glass cabin — never a
  // single raw box standing in for the car.
  const fallbackGroup = new THREE.Group();
  const fallbackGeo = new THREE.BoxGeometry(2.5, 0.62, 5.8);
  ownedGeometries.push(fallbackGeo);
  const fallbackMesh = new THREE.Mesh(fallbackGeo, paintMat);
  fallbackMesh.position.set(0, 0.42, 0);
  fallbackGroup.add(fallbackMesh);
  const fallbackCabinGeo = new THREE.BoxGeometry(2.1, 0.5, 2.7);
  ownedGeometries.push(fallbackCabinGeo);
  const fallbackCabin = new THREE.Mesh(fallbackCabinGeo, glassMat);
  fallbackCabin.position.set(0, 0.94, 0.25);
  fallbackGroup.add(fallbackCabin);
  bodySuspGroup.add(fallbackGroup);

  // Headlight SpotLight beams (player only)
  const headSpotLights = [];
  if (!isRival) {
    for (const hx of [-1.02, 1.02]) {
      const spot = new THREE.SpotLight(0xf0f7ff, 0, 220, Math.PI / 4.8, 0.65, 1.15);
      spot.position.set(hx, 0.72, -3.0);
      spot.target.position.set(hx * 1.2, -0.5, -55);
      carGroup.add(spot);
      carGroup.add(spot.target);
      headSpotLights.push(spot);
    }
  }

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

  ownedMaterials.push(outerFlameMat, innerCoreMat, diamondMat);
  const nozzles = [];
  for (let i = 0; i < 2; i++) {
    const nGroup = new THREE.Group();
    const outerConeGeo = new THREE.ConeGeometry(0.22, 2.25, 14, 1, true);
    const outerCone = new THREE.Mesh(outerConeGeo, outerFlameMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 1.1;
    nGroup.add(outerCone);

    const innerConeGeo = new THREE.ConeGeometry(0.11, 1.4, 12);
    const innerCone = new THREE.Mesh(innerConeGeo, innerCoreMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.65;
    nGroup.add(innerCone);
    ownedGeometries.push(outerConeGeo, innerConeGeo);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ringGeo = new THREE.TorusGeometry(0.105 - r * 0.02, 0.022, 8, 16);
      ownedGeometries.push(ringGeo);
      const ring = new THREE.Mesh(ringGeo, diamondMat);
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
  let disposed = false;

  // Active-car model load state: 'pending' while the selected car's GLB is
  // still loading (only the silhouette proxy is on stage), 'ready' once the
  // real model is built & activated, 'failed' if that load rejected — callers
  // gate race starts on this so nobody ever races the placeholder, while a
  // broken/missing model file can never soft-lock the game.
  let activeModelState = 'pending';
  let activeModelWaiters = [];
  function settleActiveModel(state) {
    activeModelState = state;
    const waiters = activeModelWaiters;
    activeModelWaiters = [];
    for (const resolve of waiters) resolve(state);
  }
  function isActiveModelReady() {
    return activeModelState === 'ready';
  }
  function isActiveModelPending() {
    return activeModelState === 'pending';
  }
  function whenActiveModelSettled() {
    if (activeModelState !== 'pending') return Promise.resolve(activeModelState);
    return new Promise((resolve) => activeModelWaiters.push(resolve));
  }

  function buildNormalizedCarModel(carId, proto) {
    const spec = CAR_MODEL_SPECS[carId] || CAR_MODEL_SPECS['nitro-xgt'];
    const rawClone = proto.clone(true);

    // Strip embedded shadow-plane & duplicate Rim_T0A variant nodes before computing normalization Box3
    if (carId === 'nitro-xgt') {
      const toRemove = [];
      rawClone.traverse((obj) => {
        if (
          obj.name === 'Obj_Shadow_Plane' ||
          obj.name === 'Mesh_Shadow_Plane' ||
          obj.name?.startsWith('Obj_Rim_T0A_')
        ) {
          toRemove.push(obj);
        }
      });
      for (const obj of toRemove) {
        if (obj.parent) obj.parent.remove(obj);
      }
    }

    // Normalize every car to its target real-world highway length, centered X/Z and grounded y=0
    const orientPivot = new THREE.Group();
    rawClone.rotation.y = spec.rotY || 0;
    orientPivot.add(rawClone);
    orientPivot.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(orientPivot);
    const rawSize = new THREE.Vector3();
    box.getSize(rawSize);
    if (spec.targetLength && rawSize.z > 0.1) {
      const uniformScale = spec.targetLength / rawSize.z;
      rawClone.scale.multiplyScalar(uniformScale);
      orientPivot.updateMatrixWorld(true);
      box.setFromObject(orientPivot);
    }

    const center = new THREE.Vector3();
    const finalSize = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(finalSize);
    orientPivot.position.x -= center.x;
    orientPivot.position.z -= center.z;
    orientPivot.position.y -= box.min.y;
    orientPivot.updateMatrixWorld(true);

    const localWheelNodes = {};
    const localCaliperNodes = {};
    let localSteeringNode = null;
    const sharedClonedMats = new Map();

    const porscheWindowMat = carId === 'apex-rs' ? new THREE.MeshPhysicalMaterial({
      color: 0x05080f,
      metalness: 0.18,
      roughness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.76,
      envMap: null,
      envMapIntensity: 1.8,
    }) : null;
    if (porscheWindowMat) ownedMaterials.push(porscheWindowMat);

    const ferrariChromeMat = carId === 'solaris-v10' ? new THREE.MeshStandardMaterial({
      color: carConfig ? carConfig.wheelHex : 0xd1d5db,
      metalness: 0.9,
      roughness: 0.16,
      envMap: null,
      envMapIntensity: 1.25,
      side: THREE.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: 3,
      polygonOffsetUnits: 3,
    }) : null;
    if (ferrariChromeMat) ownedMaterials.push(ferrariChromeMat);

    rawClone.traverse((obj) => {
      const nm = obj.name || '';
      if (carId === 'apex-rs' && (nm === 'boot.011_0' || nm === 'boot.011_0.001')) {
        obj.visible = false;
        return;
      }
      if (nm === 'wheel_fl' || nm === 'wheel_fr' || nm === 'wheel_rl' || nm === 'wheel_rr') {
        localWheelNodes[nm] = obj;
      } else if (nm === 'Obj_WheelHub_FL') {
        localWheelNodes.wheel_fl = obj;
      } else if (nm === 'Obj_WheelHub_FR') {
        localWheelNodes.wheel_fr = obj;
      } else if (nm === 'Obj_WheelHub_RL') {
        localWheelNodes.wheel_rl = obj;
      } else if (nm === 'Obj_WheelHub_RR') {
        localWheelNodes.wheel_rr = obj;
      } else if (nm === 'caliper_fl' || nm === 'caliper_fr' || nm === 'caliper_rl' || nm === 'caliper_rr') {
        localCaliperNodes[nm] = obj;
      } else if (nm === 'Obj_Caliper_FL') {
        localCaliperNodes.caliper_fl = obj;
      } else if (nm === 'Obj_Caliper_FR') {
        localCaliperNodes.caliper_fr = obj;
      } else if (nm === 'Obj_Caliper_RL') {
        localCaliperNodes.caliper_rl = obj;
      } else if (nm === 'Obj_Caliper_RR') {
        localCaliperNodes.caliper_rr = obj;
      } else if (nm === 'steering_wheel' && obj.position.lengthSq() > 0.001) {
        localSteeringNode = obj;
      }

      if (!obj.isMesh) return;

      // Avoid self-shadow acne speckles across thin curved metallic panels while still casting crisp ground shadows
      obj.receiveShadow = false;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((m) => {
        if (!m) return m;
        const mName = m.name || '';
        const mLow = mName.toLowerCase();
        const oName = obj.name || '';
        if (matchesAny(mName, spec.paintMatches)) return paintMat;
        if (porscheWindowMat && mLow === 'window') return porscheWindowMat;
        if (matchesAny(mName, spec.glassMatches)) return glassMat;
        if (matchesAny(mName, spec.tailMatches) || matchesAny(oName, spec.tailMatches)) return tailLightMat;
        if (matchesAny(mName, spec.headMatches) || matchesAny(oName, spec.headMatches)) return headLightMat;
        if (ferrariChromeMat && mLow === 'metal_chrome') return ferrariChromeMat;
        if (matchesAny(mName, spec.rimMatches)) return rimMat;
        if ((mLow.includes('rubber') || mLow.includes('tire') || mLow.includes('tyre')) && !mLow.includes('logo')) return rubberMat;
        if (mLow.includes('brake') && !mLow.includes('light')) return caliperMat;
        if (mLow.includes('carbon')) return carbonMat;
        if (!sharedClonedMats.has(m)) {
          const cloned = m.clone();
          cloned.envMap = null; // Inherit scene.environment dynamically across lighting modes
          cloned.envMapIntensity = 1.1;
          if (carId === 'nitro-xgt') {
            cloned.side = THREE.FrontSide;
            if (mLow.includes('abs_black') || mLow.includes('interior_black')) {
              cloned.polygonOffset = true;
              cloned.polygonOffsetFactor = 4;
              cloned.polygonOffsetUnits = 4;
            }
          } else if (carId === 'solaris-v10') {
            cloned.side = THREE.FrontSide;
            if (mLow.includes('interior_light') || mLow.includes('interior_dark') || mLow.includes('plastic_gray')) {
              cloned.polygonOffset = true;
              cloned.polygonOffsetFactor = 4;
              cloned.polygonOffsetUnits = 4;
            }
          } else if (carId === 'apex-rs' && !mLow.includes('window') && !mLow.includes('glass')) {
            cloned.side = THREE.DoubleSide;
          }
          sharedClonedMats.set(m, cloned);
          ownedMaterials.push(cloned);
        }
        return sharedClonedMats.get(m);
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
      // Restrict shadow casting to exterior body/carbon/wheel meshes instead of 100+ tiny interior parts
      const inWheel = Boolean(
        obj.parent && (
          obj.parent.name?.startsWith('wheel_') ||
          obj.parent.parent?.name?.startsWith('wheel_') ||
          obj.parent.name?.startsWith('Obj_WheelHub_') ||
          obj.parent.parent?.name?.startsWith('Obj_WheelHub_') ||
          obj.parent.parent?.parent?.name?.startsWith('Obj_WheelHub_')
        )
      );
      obj.castShadow = inWheel || nextMats.some((m) => m === paintMat || m === carbonMat);
    });

    // Helper: merge static meshes under a rigid subtree grouped by material (zero visual loss, huge DC drop!)
    function mergeRigidSubtreeByMaterial(rootObj, skipSet = null, disableCastShadow = false) {
      rootObj.updateMatrixWorld(true);
      const invRoot = rootObj.matrixWorld.clone().invert();
      const buckets = new Map();
      const tmpRel = new THREE.Matrix4();

      rootObj.traverse((obj) => {
        if (!obj.isMesh || !obj.visible || !obj.geometry) return;
        if (skipSet && skipSet.has(obj)) return;
        if (Array.isArray(obj.material) || !obj.material) return;
        let cur = obj.parent;
        while (cur && cur !== rootObj) {
          if (!cur.visible) return;
          cur = cur.parent;
        }
        const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
        tmpRel.multiplyMatrices(invRoot, obj.matrixWorld);
        g.applyMatrix4(tmpRel);
        for (const k of Object.keys(g.attributes)) {
          if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
        }
        if (!g.attributes.normal) g.computeVertexNormals();
        if (!g.attributes.uv) {
          g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        }
        const key = obj.material.uuid;
        if (!buckets.has(key)) {
          buckets.set(key, { mat: obj.material, geos: [], origMeshes: [], castShadow: false });
        }
        const b = buckets.get(key);
        b.geos.push(g);
        b.origMeshes.push(obj);
        if (obj.castShadow && !disableCastShadow) b.castShadow = true;
      });

      for (const bucket of buckets.values()) {
        if (bucket.geos.length < 2 && !disableCastShadow) continue;
        const merged = bucket.geos.length === 1 ? bucket.geos[0] : mergeGeometries(bucket.geos, false);
        if (!merged) continue;
        for (const oldMesh of bucket.origMeshes) oldMesh.parent?.remove(oldMesh);
        const mMesh = new THREE.Mesh(merged, bucket.mat);
        mMesh.castShadow = bucket.castShadow;
        mMesh.receiveShadow = false;
        rootObj.add(mMesh);
      }
    }

    // Merge static non-animated body/interior meshes by material
    const protectedSet = new Set();
    const markSubtree = (rootNode) => {
      if (!rootNode) return;
      rootNode.traverse((n) => protectedSet.add(n));
    };
    Object.values(localWheelNodes).forEach(markSubtree);
    Object.values(localCaliperNodes).forEach(markSubtree);
    markSubtree(localSteeringNode);
    mergeRigidSubtreeByMaterial(orientPivot, protectedSet, false);

    // Note: keep wheel & caliper GLTF subtrees untouched — merging inside pre-rotated
    // wheel nodes breaks local pivot/rotation transforms when reparented to spinGroup.

    const carWrap = new THREE.Group();
    carWrap.add(orientPivot);
    const wheelsOut = [];
    const frontOut = [];
    let steerHolder = null;
    let steerPos = new THREE.Vector3(-0.44, 0.98, -0.49);

    // Mount rotating wheel axles + steering front knuckles & calipers centered on each wheel's Box3 center
    const tmpWorld = new THREE.Vector3();
    const wBox = new THREE.Box3();
    const wCenter = new THREE.Vector3();
    const wSize = new THREE.Vector3();
    for (const wName of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      const wNode = localWheelNodes[wName];
      if (!wNode) continue;

      wNode.updateMatrixWorld(true);
      wBox.setFromObject(wNode);
      wBox.getSize(wSize);

      // Un-steer baked pre-steered front wheels (Porsche 911 GT3) so spin axis aligns cleanly with X
      let unsteerYaw = 0;
      if (carId === 'apex-rs' && wSize.x > wSize.y * 0.48 && wSize.z > wSize.y * 1.01) {
        let bestA = 0;
        let bestW = Infinity;
        const samplePts = [];
        wNode.traverse((c) => {
          if (c.isMesh && c.geometry?.attributes?.position) {
            const pos = c.geometry.attributes.position;
            const stride = Math.max(1, Math.floor(pos.count / 120));
            for (let k = 0; k < pos.count; k += stride) {
              samplePts.push(pos.getX(k), pos.getZ(k));
            }
          }
        });
        for (let a = -0.55; a <= 0.55; a += 0.01) {
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          let minX = Infinity;
          let maxX = -Infinity;
          for (let p = 0; p < samplePts.length; p += 2) {
            const rx = samplePts[p] * ca - samplePts[p + 1] * sa;
            if (rx < minX) minX = rx;
            if (rx > maxX) maxX = rx;
          }
          if (maxX - minX < bestW) {
            bestW = maxX - minX;
            bestA = a;
          }
        }
        unsteerYaw = -bestA;
        wNode.rotation.set(0, unsteerYaw, 0);
        wNode.updateMatrixWorld(true);
      }

      wBox.setFromObject(wNode);
      wBox.getCenter(wCenter);

      const steerPivot = new THREE.Group();
      steerPivot.rotation.order = 'YXZ';
      steerPivot.position.copy(wCenter);

      const spinGroup = new THREE.Group();
      spinGroup.rotation.order = 'XYZ';
      steerPivot.add(spinGroup);
      carWrap.add(steerPivot);
      carWrap.updateMatrixWorld(true);
      spinGroup.attach(wNode);

      const calKey = wName === 'wheel_fl' ? 'caliper_fl'
        : (wName === 'wheel_fr' ? 'caliper_fr'
        : (wName === 'wheel_rl' ? 'caliper_rl' : 'caliper_rr'));
      const calNode = localCaliperNodes[calKey] || null;
      if (calNode) {
        steerPivot.attach(calNode);
      }

      wheelsOut.push(spinGroup);
      if (wName === 'wheel_fl' || wName === 'wheel_fr') frontOut.push(steerPivot);
    }

    // Add opaque matte-dark cabin liner inside Porsche 911 so rear/floor is never see-through via windows
    if (carId === 'apex-rs') {
      const cabinMat = new THREE.MeshStandardMaterial({
        color: 0x07090d,
        roughness: 0.94,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      const floorPanGeo = new THREE.BoxGeometry(1.24, 0.08, 2.25);
      const rearBulkheadGeo = new THREE.BoxGeometry(1.12, 0.64, 0.12);
      const rearShelfGeo = new THREE.BoxGeometry(1.08, 0.08, 0.72);
      ownedMaterials.push(cabinMat);
      ownedGeometries.push(floorPanGeo, rearBulkheadGeo, rearShelfGeo);
      const floorPan = new THREE.Mesh(floorPanGeo, cabinMat);
      floorPan.position.set(0, 0.34, 0.10);
      const rearBulkhead = new THREE.Mesh(rearBulkheadGeo, cabinMat);
      rearBulkhead.position.set(0, 0.92, 0.92);
      rearBulkhead.rotation.x = -0.34;
      const rearShelf = new THREE.Mesh(rearShelfGeo, cabinMat);
      rearShelf.position.set(0, 0.80, 1.22);
      carWrap.add(floorPan, rearBulkhead, rearShelf);
    }

    if (localSteeringNode) {
      localSteeringNode.getWorldPosition(steerPos);
      steerHolder = new THREE.Group();
      localSteeringNode.position.set(0, 0, 0);
      localSteeringNode.rotation.set(0, 0, 0);
      steerHolder.add(localSteeringNode);
    }

    const framingMetrics = {
      width: Number(finalSize.x.toFixed(3)),
      height: Number(finalSize.y.toFixed(3)),
      length: Number(finalSize.z.toFixed(3)),
      camRadius: Number((Math.max(finalSize.z * 0.56, finalSize.x * 0.92) * 2.45).toFixed(2)),
    };

    return { carWrap, wheelsOut, frontOut, steerHolder, steerPos, spec, framingMetrics };
  }

  let activeFraming = { width: 2.7, height: 1.5, length: 6.0, camRadius: 8.4 };

  function activateBuiltModel(carId) {
    const entry = builtModels.get(carId);
    if (!entry) return;
    if (entry.framingMetrics) activeFraming = entry.framingMetrics;
    const useFrontPaintOffset = carId === 'nitro-xgt' || carId === 'solaris-v10';
    paintMat.side = useFrontPaintOffset ? THREE.FrontSide : THREE.DoubleSide;
    paintMat.polygonOffset = useFrontPaintOffset;
    paintMat.polygonOffsetFactor = useFrontPaintOffset ? -4 : 0;
    paintMat.polygonOffsetUnits = useFrontPaintOffset ? -4 : 0;

    while (modelHolder.children.length > 0) {
      modelHolder.remove(modelHolder.children[0]);
    }
    if (fallbackGroup.parent) fallbackGroup.parent.remove(fallbackGroup);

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
      steeringWheelGroup.position.copy(entry.steerPos);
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
    if (spec.platePos) {
      plateGroup.position.set(...spec.platePos);
    }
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
      settleActiveModel('ready');
      return;
    }

    const spec = CAR_MODEL_SPECS[cfg.id] || CAR_MODEL_SPECS['nitro-xgt'];
    if (disposed) return;
    activeModelState = 'pending';
    const token = ++activeRequestToken;
    loadModelProto(spec.url)
      .then((proto) => {
        if (disposed) return;
        if (!builtModels.has(cfg.id)) {
          builtModels.set(cfg.id, buildNormalizedCarModel(cfg.id, proto));
        }
        if (activeCarId === cfg.id && token === activeRequestToken) {
          activateBuiltModel(cfg.id);
          settleActiveModel('ready');
        }
      })
      .catch((err) => {
        console.warn(`Could not load ${spec.url}:`, err);
        if (!disposed && activeCarId === cfg.id && token === activeRequestToken) {
          settleActiveModel('failed');
        }
      });
  }

  // Warm-cache remaining 4 player cars sequentially with idle spacing so race start frames never stutter
  if (!isRival) {
    const ids = Object.keys(CAR_MODEL_SPECS);
    let idx = 0;
    const warmNext = () => {
      if (disposed || idx >= ids.length) return;
      const cid = ids[idx++];
      const sp = CAR_MODEL_SPECS[cid];
      loadModelProto(sp.url)
        .then((proto) => {
          if (disposed) return;
          if (!builtModels.has(cid)) {
            builtModels.set(cid, buildNormalizedCarModel(cid, proto));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!disposed) setTimeout(warmNext, 650);
        });
    };
    setTimeout(warmNext, 1400);
  }

  function getCameraOffsets() {
    return {
      cockpit: activeSpec.cockpitCam || [-0.46, 1.38, -0.58],
      bonnet: activeSpec.bonnetCam || [0, 1.28, -1.55],
    };
  }

  function getFramingMetrics() {
    return activeFraming;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    activeRequestToken++;
    settleActiveModel('failed');
    plateTex.dispose();
    for (const g of ownedGeometries) g.dispose();
    ownedGeometries.length = 0;
    for (const m of ownedMaterials) m.dispose();
    ownedMaterials.length = 0;
    builtModels.clear();
    frontSteerPivots.length = 0;
    spinWheels.length = 0;
  }

  function setHdClearcoat(enabled) {
    carGroup.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m.isMeshPhysicalMaterial) continue;
        if (m.userData._origCC === undefined) {
          m.userData._origCC = {
            clearcoat: m.clearcoat ?? 0,
            clearcoatRoughness: m.clearcoatRoughness ?? 0.1,
            envMapIntensity: m.envMapIntensity ?? 1.0,
          };
        }
        if (enabled) {
          if (m.userData._origCC.clearcoat > 0.25) {
            m.clearcoat = 1.0;
            m.clearcoatRoughness = 0.04;
          }
          m.envMapIntensity = Math.max(m.userData._origCC.envMapIntensity, 1.48);
        } else {
          m.clearcoat = m.userData._origCC.clearcoat;
          m.clearcoatRoughness = m.userData._origCC.clearcoatRoughness;
          m.envMapIntensity = m.userData._origCC.envMapIntensity;
        }
        m.needsUpdate = true;
      }
    });
  }

  applyCarConfig(carConfig || { id: 'nitro-xgt', paintHex: 0xb91c1c, accentHex: 0xf97316, caliperHex: 0xf59e0b, wheelHex: 0xf1f5f9 });

  return {
    carGroup,
    bodySuspGroup,
    roofGroup,
    steeringWheelGroup,
    seatedDriverGroup,
    spinWheels,
    frontSteerPivots,
    tailLightMat,
    headSpotLights,
    plateGroup,
    setPlateName,
    applyCarConfig,
    setHdClearcoat,
    isActiveModelReady,
    isActiveModelPending,
    whenActiveModelSettled,
    updateNitroFX,
    getCameraOffsets,
    getFramingMetrics,
    dispose,
  };
}
