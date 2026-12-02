import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/**
 * Six AAA Cinematic Lighting, Atmospheric Scattering & Weather Environments:
 * - Sunny Afternoon (default crisp daylight)
 * - Golden Sunset (low solar scatter + warm amber rims)
 * - Cloudy Overcast (soft diffused sky + slate storm haze)
 * - Rainstorm (wet puddle reflection boost + mist + storm sky)
 * - Night Highway (moonlight + sodium/LED streetlights + vibrant neon contrast)
 * - Alpine Snowfall (crisp overcast winter sky + snow ground reflection)
 */
export const ENVIRONMENT_MODES = [
  {
    name: '☀ SUNNY AFTERNOON',
    elevation: 28,
    azimuth: 145,
    turbidity: 4.5,
    rayleigh: 1.55,
    mieCoefficient: 0.004,
    mieDirectionalG: 0.82,
    sunColor: 0xfff5e4,
    sunInt: 1.85,
    hemiSky: 0x8bb6ed,
    hemiGround: 0x3b4232,
    hemiInt: 0.62,
    fogColor: 0x8db2d1,
    fogDensity: 0.00058,
    exposure: 0.86,
    bloomStr: 0.16,
    envIntensity: 0.26,
    roadRoughness: 0.96,
    roadMetalness: 0.02,
    puddleFactor: 0.06,
    cloudColor: 0xf8fafc,
    cloudOpacity: 0.74,
    warmth: 0.02,
    isNightLight: false,
    isRain: false,
    isSnow: false,
  },
  {
    name: '🌅 GOLDEN SUNSET',
    elevation: 6.5,
    azimuth: 172,
    turbidity: 8.8,
    rayleigh: 3.1,
    mieCoefficient: 0.011,
    mieDirectionalG: 0.89,
    sunColor: 0xff9e54,
    sunInt: 2.05,
    hemiSky: 0xd98360,
    hemiGround: 0x2f2536,
    hemiInt: 0.58,
    fogColor: 0xb6715f,
    fogDensity: 0.00068,
    exposure: 0.86,
    bloomStr: 0.26,
    envIntensity: 0.34,
    roadRoughness: 0.88,
    roadMetalness: 0.05,
    puddleFactor: 0.14,
    cloudColor: 0xfdba8c,
    cloudOpacity: 0.72,
    warmth: 0.08,
    isNightLight: true,
    isRain: false,
    isSnow: false,
  },
  {
    name: '☁ CLOUDY OVERCAST',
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
    hemiInt: 0.76,
    fogColor: 0x82909e,
    fogDensity: 0.00095,
    exposure: 0.82,
    bloomStr: 0.12,
    envIntensity: 0.24,
    roadRoughness: 0.76,
    roadMetalness: 0.08,
    puddleFactor: 0.32,
    cloudColor: 0xcbd5e1,
    cloudOpacity: 0.9,
    warmth: -0.03,
    isNightLight: false,
    isRain: false,
    isSnow: false,
  },
  {
    name: '⛈ RAINSTORM',
    elevation: 18,
    azimuth: 132,
    turbidity: 16.5,
    rayleigh: 0.55,
    mieCoefficient: 0.032,
    mieDirectionalG: 0.62,
    sunColor: 0x9ab0ca,
    sunInt: 0.95,
    hemiSky: 0x586980,
    hemiGround: 0x1a222d,
    hemiInt: 0.68,
    fogColor: 0x3e4d5f,
    fogDensity: 0.00135,
    exposure: 0.88,
    bloomStr: 0.32,
    envIntensity: 0.32,
    roadRoughness: 0.38,
    roadMetalness: 0.22,
    puddleFactor: 0.88,
    cloudColor: 0x526072,
    cloudOpacity: 0.95,
    warmth: -0.05,
    isNightLight: true,
    isRain: true,
    isSnow: false,
  },
  {
    name: '🌙 NIGHT HIGHWAY',
    elevation: -2.8,
    azimuth: 165,
    turbidity: 1.2,
    rayleigh: 0.25,
    mieCoefficient: 0.002,
    mieDirectionalG: 0.72,
    sunColor: 0x8ea9e6,
    sunInt: 0.78,
    hemiSky: 0x263962,
    hemiGround: 0x0b101b,
    hemiInt: 0.54,
    fogColor: 0x0b1325,
    fogDensity: 0.00115,
    exposure: 0.96,
    bloomStr: 0.42,
    envIntensity: 0.38,
    roadRoughness: 0.64,
    roadMetalness: 0.12,
    puddleFactor: 0.26,
    cloudColor: 0x1e293b,
    cloudOpacity: 0.62,
    warmth: -0.05,
    isNightLight: true,
    isRain: false,
    isSnow: false,
  },
  {
    name: '❄ SNOWFALL',
    elevation: 22,
    azimuth: 138,
    turbidity: 11.5,
    rayleigh: 1.05,
    mieCoefficient: 0.025,
    mieDirectionalG: 0.72,
    sunColor: 0xedf6ff,
    sunInt: 1.32,
    hemiSky: 0xbcd0e6,
    hemiGround: 0x73869c,
    hemiInt: 0.82,
    fogColor: 0xaec1d6,
    fogDensity: 0.00125,
    exposure: 0.8,
    bloomStr: 0.14,
    envIntensity: 0.22,
    roadRoughness: 0.72,
    roadMetalness: 0.08,
    puddleFactor: 0.24,
    cloudColor: 0xe2e8f0,
    cloudOpacity: 0.88,
    warmth: -0.04,
    isNightLight: false,
    isRain: false,
    isSnow: true,
  },
];

export function createLightingSystem(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(12000);
  scene.add(sky);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  let envRT = null;
  let activeMode = ENVIRONMENT_MODES[0];

  const hemiLight = new THREE.HemisphereLight(0x9ec5f8, 0x3b4232, 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.85);
  sunLight.position.set(42, 72, -30);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -46;
  sunLight.shadow.camera.right = 46;
  sunLight.shadow.camera.top = 95;
  sunLight.shadow.camera.bottom = -55;
  sunLight.shadow.camera.near = 6;
  sunLight.shadow.camera.far = 260;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.026;
  sunLight.target.position.set(0, 0, -45);
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunVec = new THREE.Vector3();
  const shadowSunOffset = new THREE.Vector3(36, 62, 18);

  function applyMode(mode, bloomPass, roadMat, lampBulbMat, cloudMat, headSpotLights) {
    activeMode = mode;

    const uniforms = sky.material.uniforms;
    uniforms.turbidity.value = mode.turbidity;
    uniforms.rayleigh.value = mode.rayleigh;
    uniforms.mieCoefficient.value = mode.mieCoefficient;
    uniforms.mieDirectionalG.value = mode.mieDirectionalG;

    const phi = THREE.MathUtils.degToRad(90 - mode.elevation);
    const theta = THREE.MathUtils.degToRad(mode.azimuth);
    sunVec.setFromSphericalCoords(1, phi, theta);
    uniforms.sunPosition.value.copy(sunVec);

    if (envRT) envRT.dispose();
    envRT = pmremGenerator.fromScene(sky, 0.035);
    scene.environment = envRT.texture;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = mode.envIntensity ?? 1.0;
    }

    // Keep shadow directional light above horizon even in night mode for crisp moonlit shadows
    const dirElev = Math.max(mode.elevation, 20);
    const dirPhi = THREE.MathUtils.degToRad(90 - dirElev);
    const dirVec = new THREE.Vector3().setFromSphericalCoords(95, dirPhi, theta);
    shadowSunOffset.copy(dirVec);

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
        sl.intensity = mode.isNightLight ? 16 : 0;
      });
    }

    if (roadMat) {
      roadMat.roughness = mode.roadRoughness;
      roadMat.metalness = mode.roadMetalness;
      roadMat.envMapIntensity = 0.28 + (mode.puddleFactor ?? 0.08) * 0.75;
      if (roadMat.userData.dryRoughnessMap && roadMat.userData.wetRoughnessMap) {
        const useWet = (mode.puddleFactor ?? 0) > 0.35 || mode.isRain;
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

  function updateShadowTarget(carX) {
    sunLight.target.position.set(carX, 0, -45);
    sunLight.position.set(
      carX + shadowSunOffset.x,
      shadowSunOffset.y,
      -45 + shadowSunOffset.z
    );
  }

  function getEnvMap() {
    return envRT ? envRT.texture : null;
  }

  function getCurrentMode() {
    return activeMode;
  }

  return {
    applyMode,
    updateQuality,
    updateShadowTarget,
    getEnvMap,
    getCurrentMode,
  };
}
