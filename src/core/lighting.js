import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

export const ENVIRONMENT_MODES = [
  {
    name: '☀ CLEAR DAY',
    isRain: false,
    isSnow: false,
    isNightLight: false,
    elevation: 42,
    azimuth: 38,
    turbidity: 2.0,
    rayleigh: 1.35,
    mieCoeff: 0.0014,
    mieDirG: 0.75,
    fogColor: 0x6fa8dc,
    fogDensity: 0.00058,
    sunColor: 0xfff8eb,
    sunIntensity: 3.1,
    hemiSky: 0x7ec0ee,
    hemiGround: 0x3b4d2b,
    hemiIntensity: 0.78,
    headlights: 0.35,
    streetlights: 0.12,
    roadRoughness: 0.74,
    roadMetalness: 0.06,
    cloudOpacity: 0.76,
    exposure: 0.80,
    bloomStrength: 0.20,
  },
  {
    name: '🌅 GOLDEN SUNSET',
    isRain: false,
    isSnow: false,
    isNightLight: true,
    elevation: 7.5,
    azimuth: 118,
    turbidity: 6.2,
    rayleigh: 2.3,
    mieCoeff: 0.0032,
    mieDirG: 0.78,
    fogColor: 0xc26e5a,
    fogDensity: 0.00066,
    sunColor: 0xff9a52,
    sunIntensity: 2.6,
    hemiSky: 0xffa87a,
    hemiGround: 0x261e24,
    hemiIntensity: 0.70,
    headlights: 4.5,
    streetlights: 2.0,
    roadRoughness: 0.62,
    roadMetalness: 0.14,
    cloudOpacity: 0.55,
    exposure: 0.82,
    bloomStrength: 0.28,
  },
  {
    name: '🌙 MIDNIGHT NEON',
    isRain: false,
    isSnow: false,
    isNightLight: true,
    elevation: -3.5,
    azimuth: 35,
    turbidity: 2.0,
    rayleigh: 0.35,
    mieCoeff: 0.002,
    mieDirG: 0.75,
    fogColor: 0x060a14,
    fogDensity: 0.00092,
    sunColor: 0x7088b8,
    sunIntensity: 0.42,
    hemiSky: 0x1e293b,
    hemiGround: 0x090d16,
    hemiIntensity: 0.40,
    headlights: 11.5,
    streetlights: 3.6,
    roadRoughness: 0.6,
    roadMetalness: 0.15,
    cloudOpacity: 0.16,
    exposure: 1.06,
    bloomStrength: 0.48,
  },
  {
    name: '⛈ RAINSTORM',
    isRain: true,
    isSnow: false,
    isNightLight: true,
    elevation: -1.5,
    azimuth: 30,
    turbidity: 9.0,
    rayleigh: 0.45,
    mieCoeff: 0.002,
    mieDirG: 0.7,
    fogColor: 0x1f2937,
    fogDensity: 0.00098,
    sunColor: 0x94a3b8,
    sunIntensity: 0.85,
    hemiSky: 0x475569,
    hemiGround: 0x111827,
    hemiIntensity: 0.82,
    headlights: 10.5,
    streetlights: 3.4,
    roadRoughness: 0.16,
    roadMetalness: 0.36,
    cloudOpacity: 0.85,
    exposure: 0.94,
    bloomStrength: 0.36,
  },
  {
    name: '❄️ SNOWFALL',
    isRain: false,
    isSnow: true,
    isNightLight: true,
    elevation: 18,
    azimuth: 62,
    turbidity: 5.0,
    rayleigh: 0.8,
    mieCoeff: 0.004,
    mieDirG: 0.68,
    fogColor: 0xcbe0f0,
    fogDensity: 0.00088,
    sunColor: 0xe2f1ff,
    sunIntensity: 1.75,
    hemiSky: 0xdbeafe,
    hemiGround: 0x64748b,
    hemiIntensity: 0.92,
    headlights: 6.2,
    streetlights: 2.2,
    roadRoughness: 0.32,
    roadMetalness: 0.24,
    cloudOpacity: 0.9,
    exposure: 0.88,
    bloomStrength: 0.26,
  },
];

/**
 * Physical Atmospheric Sky, PMREM HDR IBL, and 4096px Soft Shadow Sun Rig.
 */
export function createLightingSystem(scene, renderer) {
  const sky = new Sky();
  sky.scale.setScalar(12000);
  scene.add(sky);

  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b4d2b, 0.88);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff8eb, 2.9);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 480;
  sunLight.shadow.camera.left = -65;
  sunLight.shadow.camera.right = 65;
  sunLight.shadow.camera.top = 160;
  sunLight.shadow.camera.bottom = -45;
  sunLight.shadow.bias = -0.00035;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  let envRT = null;
  const sunVec = new THREE.Vector3();

  function applyMode(mode, bloomPass, roadMat, lampBulbMat, cloudMat, headSpotLights) {
    const u = sky.material.uniforms;
    u['turbidity'].value = mode.turbidity;
    u['rayleigh'].value = mode.rayleigh;
    u['mieCoefficient'].value = mode.mieCoeff;
    u['mieDirectionalG'].value = mode.mieDirG;

    const phi = THREE.MathUtils.degToRad(90 - mode.elevation);
    const theta = THREE.MathUtils.degToRad(mode.azimuth);
    sunVec.setFromSphericalCoords(1, phi, theta);
    u['sunPosition'].value.copy(sunVec);

    if (envRT) envRT.dispose();
    envRT = pmremGenerator.fromScene(sky, 0.04);
    scene.environment = envRT.texture;

    sunLight.position.copy(sunVec).multiplyScalar(200);
    sunLight.color.setHex(mode.sunColor);
    sunLight.intensity = mode.sunIntensity;

    hemiLight.color.setHex(mode.hemiSky);
    hemiLight.groundColor.setHex(mode.hemiGround);
    hemiLight.intensity = mode.hemiIntensity;

    scene.fog.color.setHex(mode.fogColor);
    scene.fog.density = mode.fogDensity;

    for (const spot of headSpotLights) {
      spot.intensity = mode.headlights;
    }

    if (roadMat) {
      roadMat.roughness = mode.roadRoughness;
      roadMat.metalness = mode.roadMetalness;
    }
    if (lampBulbMat) lampBulbMat.emissiveIntensity = mode.streetlights;
    if (cloudMat) cloudMat.opacity = mode.cloudOpacity;

    renderer.toneMappingExposure = mode.exposure;
    bloomPass.strength = mode.bloomStrength;
  }

  function updateShadowTarget(carX) {
    sunLight.target.position.set(carX, 0, -55);
    sunLight.target.updateMatrixWorld();
  }

  return {
    applyMode,
    updateShadowTarget,
  };
}
