import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');

const gltfLoader = new GLTFLoader();
gltfLoader.setDRACOLoader(dracoLoader);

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
        data[i + 3] = Math.round(Math.max(0, 255 - lum) * 0.92);
      }
      ctx.putImageData(id, 0, 0);
      cachedAoTexture.needsUpdate = true;
    };
  }
  return cachedAoTexture;
}

let cachedFerrariPromise = null;
function loadFerrariPrototype() {
  if (!cachedFerrariPromise) {
    cachedFerrariPromise = new Promise((resolve, reject) => {
      gltfLoader.load(
        './assets/models/ferrari.glb',
        (gltf) => resolve(gltf.scene),
        undefined,
        (err) => {
          console.warn('Ferrari GLB load warning, using fallback chassis:', err);
          reject(err);
        }
      );
    });
  }
  return cachedFerrariPromise;
}

function createBespokeKitGeometry(paintMat, carbonMat, accentMat, glassMat) {
  const variantGroups = {};

  // 1. APEX STREET RS — JDM Widebody Splitter, Canards, Roof Scoop & Ducktail
  {
    const g = new THREE.Group();
    const lip = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.06, 0.44), carbonMat);
    lip.position.set(0, 0.22, -3.14);
    g.add(lip);

    for (const sx of [-1, 1]) {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.42), accentMat);
      canard.position.set(sx * 1.32, 0.34, -2.92);
      canard.rotation.z = sx * 0.28;
      g.add(canard);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 2.55), carbonMat);
      skirt.position.set(sx * 1.36, 0.22, 0.22);
      g.add(skirt);
    }

    const ducktail = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.26, 0.38), carbonMat);
    ducktail.position.set(0, 1.34, 2.84);
    ducktail.rotation.x = 0.48;
    ducktail.castShadow = true;
    g.add(ducktail);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.04, 0.08), accentMat);
    trim.position.set(0, 1.45, 2.98);
    g.add(trim);

    variantGroups['apex-rs'] = g;
  }

  // 2. VIPER GT-R — GT3 Racing Diveplanes, Twin Stripes & Forged Endurance Wing
  {
    const g = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.07, 0.56), carbonMat);
    wing.position.set(0, 1.66, 2.86);
    wing.rotation.x = 0.08;
    wing.castShadow = true;
    g.add(wing);

    for (const sx of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.26), carbonMat);
      strut.position.set(sx * 0.68, 1.38, 2.74);
      g.add(strut);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.68), accentMat);
      endplate.position.set(sx * 1.37, 1.66, 2.86);
      g.add(endplate);

      const splitterBlade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.44), accentMat);
      splitterBlade.position.set(sx * 1.24, 0.36, -2.96);
      g.add(splitterBlade);
    }

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.06, 0.5), carbonMat);
    splitter.position.set(0, 0.22, -3.14);
    g.add(splitter);

    variantGroups['viper-gtr'] = g;
  }

  // 3. SOLARIS V10 — Italian Corsa Aero Fins, Louvers & Titanium Deck Spoiler
  {
    const g = new THREE.Group();
    const louverBase = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 1.05), carbonMat);
    louverBase.position.set(0, 1.36, 1.56);
    g.add(louverBase);

    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.045, 0.14), paintMat);
      slat.position.set(0, 1.39 - i * 0.028, 1.22 + i * 0.24);
      slat.rotation.x = -0.22;
      g.add(slat);
    }

    const lip = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.12, 0.34), carbonMat);
    lip.position.set(0, 1.33, 2.86);
    lip.rotation.x = 0.32;
    g.add(lip);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.24), carbonMat);
    diffuser.position.set(0, 0.22, 2.76);
    g.add(diffuser);

    variantGroups['solaris-v10'] = g;
  }

  // 4. NITRO X-GT — Twin-Turbo Carbon Front Aero, Twin Roof Scoops & Swan-Neck Wing
  {
    const g = new THREE.Group();
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 0.56), carbonMat);
    splitter.position.set(0, 0.21, -3.16);
    g.add(splitter);

    const splitterEdge = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.03, 0.1), accentMat);
    splitterEdge.position.set(0, 0.21, -3.41);
    g.add(splitterEdge);

    const wingMain = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.065, 0.54), carbonMat);
    wingMain.position.set(0, 1.68, 2.84);
    wingMain.rotation.x = 0.08;
    wingMain.castShadow = true;
    g.add(wingMain);

    for (const sx of [-1, 1]) {
      const swan = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.32), carbonMat);
      swan.position.set(sx * 0.66, 1.44, 2.66);
      swan.rotation.x = -0.35;
      g.add(swan);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.66), accentMat);
      endplate.position.set(sx * 1.34, 1.66, 2.84);
      g.add(endplate);
    }

    variantGroups['nitro-xgt'] = g;
  }

  // 5. HYPERION X-450 — LMP Le Mans Dorsal Fin + Biplane Active DRS Wing (450 km/h)
  {
    const g = new THREE.Group();
    const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 1.68), paintMat);
    dorsalFin.position.set(0, 1.72, 1.56);
    dorsalFin.rotation.x = -0.14;
    dorsalFin.castShadow = true;
    g.add(dorsalFin);

    const finGlow = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 1.52), accentMat);
    finGlow.position.set(0, 1.88, 1.56);
    finGlow.rotation.x = -0.14;
    g.add(finGlow);

    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.06, 0.54), carbonMat);
    upperWing.position.set(0, 1.82, 2.84);
    upperWing.rotation.x = 0.1;
    upperWing.castShadow = true;
    g.add(upperWing);

    const drsFlap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.24), accentMat);
    drsFlap.position.set(0, 1.94, 3.02);
    drsFlap.rotation.x = 0.24;
    g.add(drsFlap);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 0.64), carbonMat);
    splitter.position.set(0, 0.2, -3.22);
    g.add(splitter);

    const frontLaser = new THREE.Mesh(new THREE.BoxGeometry(2.82, 0.03, 0.08), accentMat);
    frontLaser.position.set(0, 0.21, -3.52);
    g.add(frontLaser);

    for (const sx of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.34), carbonMat);
      tower.position.set(sx * 0.72, 1.48, 2.74);
      g.add(tower);

      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.78), carbonMat);
      endplate.position.set(sx * 1.42, 1.78, 2.86);
      g.add(endplate);
    }

    variantGroups['hyperion-450'] = g;
  }

  return variantGroups;
}

/**
 * AAA Photorealistic Player & Rival Supercar System:
 * Uses local MIT-licensed Ferrari 458 GLTF + Draco + Baked Contact AO Shadow,
 * wrapped seamlessly with bespoke car bodykits for all 5 selectable machines,
 * spinning alloys, rotating steering wheel, PBR clearcoat paint, afterburners & headlights.
 */
export function createPlayerSupercarAsset(envMap, carbonPBR, glowTexture, carConfig = null, isRival = false) {
  const carGroup = new THREE.Group();
  const bodySuspGroup = new THREE.Group();
  carGroup.add(bodySuspGroup);

  // Baked Ground Contact AO Shadow directly underneath chassis
  const aoMat = new THREE.MeshBasicMaterial({
    map: getContactAoTexture(),
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 7.6), aoMat);
  aoPlane.rotation.x = -Math.PI / 2;
  aoPlane.position.set(0, 0.03, 0.22);
  carGroup.add(aoPlane);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carConfig ? carConfig.paintHex : 0xb91c1c,
    metalness: 0.75,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMap,
    envMapIntensity: 1.45,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: carConfig ? carConfig.accentHex : 0xf97316,
    emissive: carConfig ? carConfig.accentHex : 0xf97316,
    emissiveIntensity: 0.75,
    roughness: 0.22,
    metalness: 0.55,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonPBR.map,
    normalMap: carbonPBR.normalMap,
    roughness: 0.34,
    metalness: 0.42,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.92,
    roughness: 0.14,
    envMap,
    envMapIntensity: 1.4,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: carConfig ? carConfig.caliperHex : 0xf59e0b,
    metalness: 0.55,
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
    opacity: 0.32,
  });

  // External proxy groups preserved synchronously for main.js API
  const roofGroup = new THREE.Group();
  bodySuspGroup.add(roofGroup);

  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-0.49, 1.13, -0.49);
  bodySuspGroup.add(steeringWheelGroup);

  const seatedDriverGroup = new THREE.Group();
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), paintMat);
  helmet.position.set(-0.49, 1.38, 0.22);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.16), glassMat);
  visor.position.set(-0.49, 1.38, 0.12);
  seatedDriverGroup.add(helmet, visor);
  bodySuspGroup.add(seatedDriverGroup);

  const frontSteerPivots = [];
  const spinWheels = [];

  // Fallback temporary stealth silhouette (rendered <100ms while GLB resolves cleanly)
  const fallbackMesh = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.92, 5.8), paintMat);
  fallbackMesh.position.set(0, 0.65, 0.2);
  bodySuspGroup.add(fallbackMesh);

  // Bespoke 5-car aero kit mounting directly over the GLB
  const variantGroups = createBespokeKitGeometry(paintMat, carbonMat, accentMat, glassMat);
  for (const vGroup of Object.values(variantGroups)) {
    bodySuspGroup.add(vGroup);
  }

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
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.35, 14, 1, true), outerFlameMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 1.15;
    nGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.45, 12), innerCoreMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.7;
    nGroup.add(innerCone);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11 - r * 0.022, 0.024, 8, 16), diamondMat);
      ring.position.z = 0.45 + r * 0.48;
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

  // Mount high-detail Ferrari GLB asynchronously and swap into bodySuspGroup & carGroup cleanly
  let glbModel = null;
  loadFerrariPrototype().then((proto) => {
    const model = proto.clone(true);
    const MODEL_SCALE = 1.42;
    model.scale.setScalar(MODEL_SCALE);
    model.position.set(0, 0, 0);

    const wheelNodes = {};
    let steeringNode = null;

    model.traverse((obj) => {
      if (!obj.isMesh) {
        if (obj.name === 'wheel_fl' || obj.name === 'wheel_fr' || obj.name === 'wheel_rl' || obj.name === 'wheel_rr') {
          wheelNodes[obj.name] = obj;
        }
        if (obj.name === 'steering_wheel') {
          steeringNode = obj;
        }
        return;
      }

      obj.castShadow = true;
      obj.receiveShadow = true;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const nextMats = mats.map((m) => {
        const mName = m?.name || '';
        if (mName === 'Body_Color') return paintMat;
        if (mName === 'Glass_Gray') return glassMat;
        if (mName === 'Taillight_Glass' || obj.name === 'lights_red') return tailLightMat;
        if (mName === 'Projector_Glass' || obj.name === 'lights') return headLightMat;
        if (mName === 'metal_chrome' || mName === 'metal_gray') return rimMat;
        if (mName === 'brakes' || obj.name.includes('brake')) return caliperMat;
        if (mName === 'Carbon_Fiber') return carbonMat;
        const cloned = m.clone();
        if (envMap) cloned.envMap = envMap;
        return cloned;
      });
      obj.material = Array.isArray(obj.material) ? nextMats : nextMats[0];
    });

    // Reparent GLB wheels into cleanly oriented steerPivots & spinGroups grounded in carGroup
    for (const wName of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      const wNode = wheelNodes[wName];
      if (!wNode) continue;
      const steerPivot = new THREE.Group();
      steerPivot.position.set(
        wNode.position.x * MODEL_SCALE,
        wNode.position.y * MODEL_SCALE,
        wNode.position.z * MODEL_SCALE
      );
      const spinGroup = new THREE.Group();
      wNode.position.set(0, 0, 0);
      wNode.scale.setScalar(MODEL_SCALE);
      spinGroup.add(wNode);
      steerPivot.add(spinGroup);
      carGroup.add(steerPivot);

      spinWheels.push(spinGroup);
      if (wName === 'wheel_fl' || wName === 'wheel_fr') {
        frontSteerPivots.push(steerPivot);
      }
    }

    // Reparent GLB steering wheel cleanly into steeringWheelGroup so z-rotation steers flat & true
    if (steeringNode) {
      steeringNode.updateMatrixWorld(true);
      const alignPivot = new THREE.Group();
      alignPivot.scale.setScalar(MODEL_SCALE);
      // Tilt inner GLB steering assembly to face -Z flat toward the cockpit camera
      steeringNode.position.set(0, 0, 0);
      steeringNode.rotation.set(Math.PI / 2, 0, 0);
      alignPivot.add(steeringNode);
      steeringWheelGroup.add(alignPivot);
      steeringWheelGroup.position.set(-0.49, 1.13, -0.49);
    }

    bodySuspGroup.remove(fallbackMesh);
    bodySuspGroup.add(model);
    glbModel = model;
  }).catch(() => {});

  function layoutExhaustNozzles(carId) {
    if (carId === 'solaris-v10') {
      nozzles[0].nGroup.position.set(-0.14, 0.56, 3.05);
      nozzles[1].nGroup.position.set(0.14, 0.56, 3.05);
      nozzles.forEach((n) => n.nGroup.scale.setScalar(0.85));
    } else if (carId === 'hyperion-450') {
      nozzles[0].nGroup.position.set(0, 0.48, 3.08);
      nozzles[1].nGroup.position.set(0, 0.48, 3.08);
      nozzles[0].nGroup.scale.set(1.5, 1.5, 1.45);
      nozzles[1].nGroup.scale.set(0.95, 0.95, 1.65);
    } else {
      nozzles[0].nGroup.position.set(-0.82, 0.42, 3.05);
      nozzles[1].nGroup.position.set(0.82, 0.42, 3.05);
      nozzles.forEach((n) => n.nGroup.scale.setScalar(0.95));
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
        const travel = ((timeSec * 6.5 + r * 0.33 + n.phase * 0.2) % 1);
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
    paintMat.color.setHex(cfg.paintHex);
    accentMat.color.setHex(cfg.accentHex);
    accentMat.emissive.setHex(cfg.accentHex);
    caliperMat.color.setHex(cfg.caliperHex);
    rimMat.color.setHex(cfg.wheelHex || 0xe2e8f0);
    layoutExhaustNozzles(cfg.id);

    for (const [id, vGroup] of Object.entries(variantGroups)) {
      vGroup.visible = id === cfg.id;
    }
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
  };
}
