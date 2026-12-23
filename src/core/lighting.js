import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { CSM } from 'three/addons/csm/CSM.js';
import { setAssetProofCsm, recordLoadedHdri } from './assetProof.js';

/**
 * Six AAA Cinematic Lighting & Weather Environments backed by Real 1K PolyHaven CC0 Sky HDRIs:
 * - Authentic photographic cloudscapes, sun coronas, golden sunsets, overcast storm skies & starlight
 * - Real equirectangular HDR environment maps feeding reflections across clearcoat cars, glass & wet tarmac
 */
export const ENVIRONMENT_MODES = [
  {
    name: '☀ SUNNY AFTERNOON',
    hdrUrl: './assets/hdr/sunny.hdr',
    bgIntensity: 0.92,
    elevation: 32,
    azimuth: 145,
    turbidity: 4.0,
    rayleigh: 1.5,
    mieCoefficient: 0.004,
    mieDirectionalG: 0.82,
    sunColor: 0xfff2dc,
    sunInt: 2.38,
    hemiSky: 0xa3c9f5,
    hemiGround: 0x6b7054,
    hemiInt: 0.92,
    fogColor: 0xb7d0ea,
    fogDensity: 0.00058,
    exposure: 0.94,
    bloomStr: 0.14,
    envIntensity: 1.06,
    roadRoughness: 0.92,
    roadMetalness: 0.04,
    puddleFactor: 0.08,
    cloudColor: 0xfbfdff,
    cloudOpacity: 0.16,
    warmth: 0.045,
    grade: { contrast: 1.08, saturation: 1.14, shadowTint: [0.92, 0.96, 1.06], highlightTint: [1.06, 1.02, 0.93] },
    isNightLight: false,
    isRain: false,
    isSnow: false,
  },
  {
    name: '🌅 GOLDEN SUNSET',
    hdrUrl: './assets/hdr/sunset.hdr',
    bgIntensity: 0.95,
    elevation: 6.5,
    azimuth: 172,
    turbidity: 8.8,
    rayleigh: 3.1,
    mieCoefficient: 0.011,
    mieDirectionalG: 0.89,
    sunColor: 0xffa65e,
    sunInt: 2.42,
    hemiSky: 0xeb9b72,
    hemiGround: 0x3b2c3d,
    hemiInt: 0.68,
    fogColor: 0xd4967c,
    fogDensity: 0.00062,
    exposure: 0.96,
    bloomStr: 0.22,
    envIntensity: 1.12,
    roadRoughness: 0.84,
    roadMetalness: 0.06,
    puddleFactor: 0.16,
    cloudColor: 0xfecba4,
    cloudOpacity: 0.2,
    warmth: 0.085,
    grade: { contrast: 1.09, saturation: 1.16, shadowTint: [0.92, 0.9, 1.08], highlightTint: [1.1, 1.0, 0.88] },
    isNightLight: true,
    isRain: false,
    isSnow: false,
  },
  {
    name: '☁ CLOUDY OVERCAST',
    hdrUrl: './assets/hdr/cloudy.hdr',
    bgIntensity: 0.88,
    elevation: 36,
    azimuth: 118,
    turbidity: 14.0,
    rayleigh: 0.85,
    mieCoefficient: 0.022,
    mieDirectionalG: 0.64,
    sunColor: 0xdbe4ef,
    sunInt: 1.15,
    hemiSky: 0x9aa8b8,
    hemiGround: 0x383e46,
    hemiInt: 0.72,
    fogColor: 0x8e9ba8,
    fogDensity: 0.00072,
    exposure: 0.88,
    bloomStr: 0.12,
    envIntensity: 0.82,
    roadRoughness: 0.74,
    roadMetalness: 0.08,
    puddleFactor: 0.34,
    cloudColor: 0xcbd5e1,
    cloudOpacity: 0.2,
    warmth: -0.03,
    grade: { contrast: 1.03, saturation: 0.94, shadowTint: [0.96, 0.98, 1.02], highlightTint: [0.98, 0.99, 1.01] },
    isNightLight: false,
    isRain: false,
    isSnow: false,
  },
  {
    name: '⛈ RAINSTORM',
    hdrUrl: './assets/hdr/rain.hdr',
    bgIntensity: 0.88,
    elevation: 18,
    azimuth: 132,
    turbidity: 16.5,
    rayleigh: 0.55,
    mieCoefficient: 0.032,
    mieDirectionalG: 0.62,
    sunColor: 0x9ab0ca,
    sunInt: 1.05,
    hemiSky: 0x586980,
    hemiGround: 0x1a222d,
    hemiInt: 0.65,
    fogColor: 0x455466,
    fogDensity: 0.00098,
    exposure: 0.92,
    bloomStr: 0.3,
    envIntensity: 0.92,
    roadRoughness: 0.36,
    roadMetalness: 0.22,
    puddleFactor: 0.9,
    cloudColor: 0x526072,
    cloudOpacity: 0.24,
    warmth: -0.05,
    grade: { contrast: 1.07, saturation: 0.95, shadowTint: [0.9, 0.96, 1.06], highlightTint: [0.96, 1.0, 1.05] },
    isNightLight: true,
    isRain: true,
    isSnow: false,
  },
  {
    name: '🌙 NIGHT HIGHWAY',
    hdrUrl: './assets/hdr/night.hdr',
    bgIntensity: 0.44,
    elevation: -2.8,
    azimuth: 165,
    turbidity: 1.2,
    rayleigh: 0.25,
    mieCoefficient: 0.002,
    mieDirectionalG: 0.72,
    sunColor: 0x8ea9e6,
    sunInt: 0.58,
    hemiSky: 0x1e325c,
    hemiGround: 0x080c16,
    hemiInt: 0.36,
    fogColor: 0x070d1a,
    fogDensity: 0.00072,
    exposure: 0.9,
    bloomStr: 0.42,
    envIntensity: 0.85,
    roadRoughness: 0.56,
    roadMetalness: 0.16,
    puddleFactor: 0.28,
    cloudColor: 0x1e293b,
    cloudOpacity: 0.15,
    grade: { contrast: 1.08, saturation: 1.06, shadowTint: [0.92, 0.96, 1.08], highlightTint: [1.04, 1.0, 0.95] },
    warmth: -0.04,
    isNightLight: true,
    isRain: false,
    isSnow: false,
  },
  {
    name: '❄ SNOWFALL',
    hdrUrl: './assets/hdr/snow.hdr',
    bgIntensity: 0.94,
    elevation: 24,
    azimuth: 138,
    turbidity: 10.5,
    rayleigh: 1.05,
    mieCoefficient: 0.022,
    mieDirectionalG: 0.72,
    sunColor: 0xeef6ff,
    sunInt: 1.48,
    hemiSky: 0xb8cee4,
    hemiGround: 0x5c6e80,
    hemiInt: 0.85,
    fogColor: 0xb1c3d5,
    fogDensity: 0.00084,
    exposure: 0.88,
    bloomStr: 0.12,
    envIntensity: 0.88,
    roadRoughness: 0.56,
    roadMetalness: 0.12,
    puddleFactor: 0.32,
    cloudColor: 0xe2e8f0,
    cloudOpacity: 0.22,
    warmth: -0.03,
    grade: { contrast: 1.03, saturation: 0.94, shadowTint: [0.96, 0.98, 1.02], highlightTint: [0.98, 0.99, 1.01] },
    isNightLight: false,
    isRain: false,
    isSnow: true,
  },
];

export function createLightingSystem(scene, renderer, camera = null) {
  // Fast analytical Sky fallback used only during first ~150ms before PolyHaven HDR completes loading
  const fallbackSky = new Sky();
  fallbackSky.scale.setScalar(12000);
  scene.add(fallbackSky);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const rgbeLoader = new RGBELoader();
  const hdrCache = new Map();
  let activeMode = ENVIRONMENT_MODES[0];
  let requestSerial = 0;
  let hdrLoaded = false;

  const hemiLight = new THREE.HemisphereLight(0x8db8ee, 0x3b4232, 0.56);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.9);
  sunLight.position.set(42, 72, -30);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -38;
  sunLight.shadow.camera.right = 38;
  sunLight.shadow.camera.top = 82;
  sunLight.shadow.camera.bottom = -32;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 230;
  sunLight.shadow.bias = -0.0009;
  sunLight.shadow.normalBias = 0.055;
  sunLight.target.position.set(0, 0, -35);
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Automotive showroom studio key/rim rig (active only in lobby garage showcase)
  const studioGroup = new THREE.Group();
  const studioKey = new THREE.SpotLight(0xfff8ed, 4.2, 34, Math.PI / 4, 0.65, 1.0);
  studioKey.position.set(-8.5, 9.2, 8.5);
  studioKey.target.position.set(-0.5, 0.7, 0);
  const studioRim = new THREE.SpotLight(0x7dd3fc, 2.8, 32, Math.PI / 4, 0.75, 1.0);
  studioRim.position.set(8.5, 6.2, -9.0);
  studioRim.target.position.set(0, 0.9, 0);

  // Subtle automotive turntable showroom glass reflection ring under lobby vehicle & rider
  const studioPadMat = new THREE.MeshPhysicalMaterial({
    color: 0x050912,
    roughness: 0.16,
    metalness: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: true,
    opacity: 0.36,
    envMapIntensity: 1.25,
  });
  const studioPad = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 0.006, 48), studioPadMat);
  studioPad.position.set(-0.5, 0.004, 0);
  studioPad.receiveShadow = true;
  const studioRimRing = new THREE.Mesh(
    new THREE.RingGeometry(5.12, 5.24, 64),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, side: THREE.DoubleSide })
  );
  studioRimRing.rotation.x = -Math.PI / 2;
  studioRimRing.position.set(-0.5, 0.01, 0);

  // Step 5a — dark garage enclosure for the menu scene (studioGroup is only
  // visible in the lobby showcase): a dark reflective floor that covers the
  // highway under the turntable and a dark backdrop wall that hides the
  // daytime world behind it. Race world is untouched — this group is hidden
  // the moment a race starts.
  const garageFloor = new THREE.Mesh(
    new THREE.CircleGeometry(34, 48),
    new THREE.MeshStandardMaterial({
      color: 0x0a0e15,
      metalness: 0.35,
      roughness: 0.5,
      envMapIntensity: 0.35,
    })
  );
  garageFloor.rotation.x = -Math.PI / 2;
  garageFloor.position.set(-0.5, 0.085, 0);
  garageFloor.receiveShadow = true;
  const garageWall = new THREE.Mesh(
    new THREE.CylinderGeometry(34, 34, 44, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x05070c, side: THREE.BackSide })
  );
  garageWall.position.set(-0.5, 18, 0);
  studioGroup.add(studioKey, studioKey.target, studioRim, studioRim.target, studioPad, studioRimRing, garageFloor, garageWall);
  scene.add(studioGroup);

  const sunVec = new THREE.Vector3();
  const shadowSunOffset = new THREE.Vector3(36, 62, 18);

  // Real 4-Cascade Cascaded Shadow Maps (CSM.js) — active strictly on EXTREME & 4K NATIVE with HD Pack
  let csm = null;
  let csmActive = false;
  let csmFrameTick = 0;

  function enableCSM(enable, preset = null) {
    if (!enable || !camera) {
      if (csm) {
        csm.lights.forEach((l) => { l.visible = false; l.castShadow = false; });
        csmActive = false;
      }
      sunLight.visible = true;
      sunLight.castShadow = !preset || preset.shadowMapSize >= 512;
      setAssetProofCsm({ enabled: false, cascades: 0, mapSize: preset?.shadowMapSize || 1024, maxFar: 230 });
      return;
    }
    const mapSize = preset?.id === 'ULTRA_4K' ? 2048 : 1024;
    const maxFar = preset?.id === 'ULTRA_4K' ? 620 : 440;
    if (!csm) {
      csm = new CSM({
        maxFar,
        cascades: 4,
        mode: 'practical',
        parent: scene,
        shadowMapSize: mapSize,
        lightDirection: new THREE.Vector3(-0.42, -0.78, 0.45).normalize(),
        camera,
        lightIntensity: activeMode.sunInt * 0.85,
        shadowBias: -0.0005,
        lightNear: 1,
        lightFar: 1200,
      });
      csm.fade = true;
    }
    csm.lights.forEach((l) => {
      l.visible = true;
      l.castShadow = true;
      l.color.setHex(activeMode.sunColor);
      l.intensity = activeMode.sunInt * 0.82;
    });
    sunLight.castShadow = false; // CSM owns shadows when active — no double shadow pass!
    sunLight.visible = false;
    csmActive = true;
    setAssetProofCsm({ enabled: true, cascades: 4, mapSize, maxFar });
  }

  function setupCsmMaterial(mat) {
    if (csm && mat) {
      try { csm.setupMaterial(mat); } catch { /* safe on custom shaders */ }
    }
  }

  function updateCSM() {
    if (!csm || !csmActive) return;
    csmFrameTick++;
    csm.lightDirection.copy(shadowSunOffset).negate().normalize();
    csm.update();
    // Throttle far cascades (indices 2 & 3) every 3 frames for cool MacBook FPS
    if (csm.lights.length >= 4) {
      csm.lights[2].shadow.autoUpdate = csmFrameTick % 2 === 0;
      csm.lights[3].shadow.autoUpdate = csmFrameTick % 4 === 0;
    }
  }

  function loadHdrEntry(url) {
    if (!hdrCache.has(url)) {
      const p = rgbeLoader.loadAsync(url).then((tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        const envRT = pmremGenerator.fromEquirectangular(tex);
        return { bgTex: tex, envTex: envRT.texture, envRT };
      });
      hdrCache.set(url, p);
    }
    return hdrCache.get(url);
  }

  function applyMode(mode, bloomPass, roadMat, lampBulbMat, cloudMat, headSpotLights) {
    activeMode = mode;
    const token = ++requestSerial;

    // Update fallback Sky parameters immediately
    const uniforms = fallbackSky.material.uniforms;
    uniforms.turbidity.value = mode.turbidity;
    uniforms.rayleigh.value = mode.rayleigh;
    uniforms.mieCoefficient.value = mode.mieCoefficient;
    uniforms.mieDirectionalG.value = mode.mieDirectionalG;
    const phi = THREE.MathUtils.degToRad(90 - mode.elevation);
    const theta = THREE.MathUtils.degToRad(mode.azimuth);
    sunVec.setFromSphericalCoords(1, phi, theta);
    uniforms.sunPosition.value.copy(sunVec);

    // Base Core HDRIs ALWAYS load on LOW–ULTRA (and as instant boot fallback on EXTREME/4K before HD Pack switches in)
    loadHdrEntry(mode.hdrUrl)
      .then((entry) => {
        if (token !== requestSerial) return;
        hdrLoaded = true;
        fallbackSky.visible = false;
        scene.background = entry.bgTex;
        scene.environment = entry.envTex;
        recordLoadedHdri(mode.name, '1K Core', mode.hdrUrl.split('/').pop());
        if ('backgroundIntensity' in scene) {
          scene.backgroundIntensity = mode.bgIntensity ?? 0.92;
        }
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = mode.envIntensity ?? 0.9;
        }
      })
      .catch(() => {
        fallbackSky.visible = true;
      });

    const dirElev = Math.max(mode.elevation, 20);
    const dirPhi = THREE.MathUtils.degToRad(90 - dirElev);
    shadowSunOffset.setFromSphericalCoords(95, dirPhi, theta);

    sunLight.color.setHex(mode.sunColor);
    sunLight.intensity = mode.sunInt;
    hemiLight.color.setHex(mode.hemiSky);
    hemiLight.groundColor.setHex(mode.hemiGround);
    hemiLight.intensity = mode.hemiInt;

    if (scene.fog) {
      scene.fog.color.setHex(mode.fogColor);
      scene.fog.density = mode.fogDensity;
    }

    if (headSpotLights && headSpotLights.length) {
      headSpotLights.forEach((sl) => {
        sl.intensity = mode.isNightLight ? 240 : 0;
      });
    }

    if (roadMat) {
      roadMat.roughness = mode.roadRoughness;
      roadMat.metalness = mode.roadMetalness;
      roadMat.envMapIntensity = 0.5 + (mode.puddleFactor ?? 0.08) * 1.1;
      if (roadMat.userData.puddleUniform) {
        roadMat.userData.puddleUniform.value = mode.puddleFactor ?? 0.08;
      }
      if (roadMat.userData.dryRoughnessMap && roadMat.userData.wetRoughnessMap) {
        const useWet = (mode.puddleFactor ?? 0) > 0.3 || mode.isRain;
        roadMat.roughnessMap = useWet
          ? roadMat.userData.wetRoughnessMap
          : roadMat.userData.dryRoughnessMap;
      }
    }

    if (lampBulbMat) {
      lampBulbMat.emissive.setHex(mode.isNightLight ? 0xffbb66 : 0x555555);
      lampBulbMat.emissiveIntensity = mode.isNightLight ? 3.2 : 0.15;
    }

    if (cloudMat) {
      cloudMat.color.setHex(mode.cloudColor);
      cloudMat.opacity = mode.cloudOpacity;
    }

    renderer.toneMappingExposure = mode.exposure;
    if (bloomPass) {
      bloomPass.strength = mode.bloomStr;
    }
  }

  // Quietly warm-cache remaining 5 HDR skyboxes so pressing 'T' switches instantaneously
  setTimeout(() => {
    for (const m of ENVIRONMENT_MODES) {
      loadHdrEntry(m.hdrUrl).catch(() => {});
    }
  }, 1200);

  function updateQuality(preset) {
    if (!preset) return;
    if (sunLight.shadow.mapSize.x !== preset.shadowMapSize) {
      sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    sunLight.castShadow = preset.shadowMapSize >= 512;
  }

  function setShowcaseMode(enabled, centerX = 0, groundY = 0, useExternalShowroom = false) {
    // When the Stage 1 enclosed showroom hall is active, keep the legacy flat
    // disc/cylinder enclosure hidden and suppress outdoor sun/hemi so the
    // showroom's own calibrated lighting rig owns the look cleanly.
    studioGroup.visible = Boolean(enabled) && !useExternalShowroom;
    fallbackSky.visible = enabled ? false : !hdrLoaded;
    sunLight.visible = !enabled;
    hemiLight.visible = !enabled;
    if (enabled && !useExternalShowroom) {
      studioGroup.position.set(centerX, groundY, 0);
    }
  }

  let lobbyHdrSerial = 0;
  function applyLobbyHdr(hdrUrl, envIntensity = 1.1) {
    const token = ++lobbyHdrSerial;
    loadHdrEntry(hdrUrl)
      .then((entry) => {
        if (token !== lobbyHdrSerial) return;
        scene.environment = entry.envTex;
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = envIntensity;
        }
      })
      .catch(() => {});
  }

  function updateShadowTarget(carX) {
    // Texel-snap shadow frustum center to eliminate shadow edge swimming while moving
    const frustumW = 76;
    const texelSize = frustumW / Math.max(512, sunLight.shadow.mapSize.x);
    const snappedX = Math.round(carX / texelSize) * texelSize;
    sunLight.target.position.set(snappedX, 0, -35);
    sunLight.position.set(
      snappedX + shadowSunOffset.x,
      shadowSunOffset.y,
      -35 + shadowSunOffset.z
    );
  }

  function getEnvMap() {
    return scene.environment || null;
  }

  function getCurrentMode() {
    return activeMode;
  }

  function applyExternalHdrTexture(bgTex, envIntensity = 1.08, slotLabel = '4K HDR') {
    if (!bgTex) return;
    requestSerial++;
    const envRT = pmremGenerator.fromEquirectangular(bgTex);
    hdrLoaded = true;
    fallbackSky.visible = false;
    scene.background = bgTex;
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) scene.environmentIntensity = envIntensity;
    if ('backgroundIntensity' in scene) scene.backgroundIntensity = activeMode.bgIntensity ?? 0.96;
    return () => envRT.dispose();
  }

  return {
    applyMode,
    applyLobbyHdr,
    applyExternalHdrTexture,
    enableCSM,
    setupCsmMaterial,
    updateCSM,
    updateQuality,
    updateShadowTarget,
    setShowcaseMode,
    getEnvMap,
    getCurrentMode,
  };
}
