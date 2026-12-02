import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

/**
 * Multi-octave ridged geological elevation function.
 * Produces highway drainage ditches, undulating grassy foothills, stratified rock benches,
 * and towering atmospheric alpine/canyon ridges extending >1.1km from the expressway.
 */
export function ridgedTerrainHeight(distFromRoad, s, sideSign = 1) {
  if (distFromRoad <= 2.4) return -0.18;

  // Gentle roadside drainage swale right beyond guardrail
  if (distFromRoad < 9.5) {
    const t = (distFromRoad - 2.4) / 7.1;
    const swale = -0.35 * Math.sin(t * Math.PI);
    const noise = Math.sin(s * 0.019 + sideSign) * 0.14;
    return swale + noise * t;
  }

  const d = distFromRoad - 9.5;
  const asymPhase = sideSign > 0 ? 1.85 : -1.15;

  // Low-frequency valley foothills
  const foothill =
    (Math.sin(s * 0.0029 + asymPhase) * 0.5 + 0.5) *
    (Math.cos(d * 0.011 + s * 0.0012) * 0.45 + 0.55) *
    Math.min(1, d / 90) *
    34;

  // Primary ridged mountain spine (sharp folded ridges via 1 - |sin|)
  const ridgeRawA = 1.0 - Math.abs(Math.sin(s * 0.0019 + d * 0.0038 + asymPhase * 0.8));
  const ridgeRawB = 1.0 - Math.abs(Math.sin(s * 0.0041 - d * 0.0052 + sideSign * 2.1));
  const ridgeFactor = Math.pow(ridgeRawA, 1.85) * 0.68 + Math.pow(ridgeRawB, 2.2) * 0.32;

  // Medium-detail spurs & rocky gullies
  const spur =
    Math.sin(s * 0.0105 + d * 0.022 + sideSign * 1.4) *
    Math.cos(s * 0.0074 - d * 0.017) *
    Math.min(1, d / 60) *
    16;

  // Micro rocky stratification terraces
  const terrace = Math.sin(d * 0.075 + s * 0.018) * 1.65 * Math.min(1, d / 28);

  // Elevation ramp: gentle near road, majestic distant peaks up to ~320m
  const distGain = Math.pow(Math.min(d, 1080) / 1080, 1.12);
  const mountainMass = ridgeFactor * (26 + distGain * 290);

  return Math.max(-0.55, foothill + mountainMass + spur + terrace - 0.8);
}

/**
 * Photorealistic Procedural Multi-Biome Mountain Terrain:
 * Dense lateral profiles along the curved road spline with slope-aware
 * granite cliffs, meadow grass, dusty roadside gravel, and seasonal alpine snow.
 */
export function createTerrainAsset(scene, terrainPBR) {
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainPBR.map,
    normalMap: terrainPBR.normalMap,
    normalScale: new THREE.Vector2(1.45, 1.45),
    roughness: 0.93,
    metalness: 0.02,
    envMapIntensity: 0.42,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const SLICE_COUNT = 104;
  const SLICE_STEP = 38;
  const START_Z = 320;
  const LATERAL_STEPS = [
    0, 3.2, 7.5, 13, 21, 32, 46, 65, 90, 122, 162, 212, 275, 355, 455, 575, 720, 895, 1120,
  ];

  function createTerrainRibbon(sideSign) {
    const cols = LATERAL_STEPS.length;
    const vertCount = SLICE_COUNT * cols;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i < SLICE_COUNT - 1; i++) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = (i + 1) * cols + j;
        const c = (i + 1) * cols + (j + 1);
        const d = i * cols + (j + 1);
        if (sideSign > 0) {
          indices.push(a, b, d, b, c, d);
        } else {
          indices.push(a, d, b, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('uv1', geo.attributes.uv);
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);

    return { geo, posAttr, colAttr, uvs, cols, sideSign };
  }

  const leftTerrain = createTerrainRibbon(-1);
  const rightTerrain = createTerrainRibbon(1);

  // Naturalistic temperate-canyon & alpine palette
  const colShoulderGravel = new THREE.Color(0x6e6a61);
  const colValleyGrass = new THREE.Color(0x3a5a32);
  const colMeadowDry = new THREE.Color(0x5b6639);
  const colGraniteCliff = new THREE.Color(0x52565e);
  const colWarmSlate = new THREE.Color(0x695e55);
  const colPeakSnow = new THREE.Color(0xeef5fc);
  const tmpColor = new THREE.Color();

  function updateRibbon(ribbon, roadDistance, isSnow) {
    const { geo, posAttr, colAttr, uvs, cols, sideSign } = ribbon;
    const posArr = posAttr.array;
    const colArr = colAttr.array;

    for (let i = 0; i < SLICE_COUNT; i++) {
      const z = START_Z - i * SLICE_STEP;
      const f = getRoadFrame(roadDistance, z);
      const s = roadDistance - z;

      let prevH = -0.18;
      for (let j = 0; j < cols; j++) {
        const idx = i * cols + j;
        const pIdx = idx * 3;
        const uIdx = idx * 2;
        const d = LATERAL_STEPS[j];
        const lx = sideSign * (19.35 + d);
        const rawH = ridgedTerrainHeight(d, s, sideSign);
        const y = f.y + rawH;

        posArr[pIdx] = f.x + lx;
        posArr[pIdx + 1] = y;
        posArr[pIdx + 2] = z;

        uvs[uIdx] = d * 0.022;
        uvs[uIdx + 1] = -s * 0.022;

        const dStep = j > 0 ? Math.max(1, d - LATERAL_STEPS[j - 1]) : 3;
        const slope = Math.abs(rawH - prevH) / dStep;
        prevH = rawH;

        const dryMix = 0.5 + 0.5 * Math.sin(s * 0.008 + d * 0.02);
        const strataMix = 0.5 + 0.5 * Math.sin(rawH * 0.19 + s * 0.006);

        if (d < 8.5) {
          tmpColor.copy(colShoulderGravel).lerp(colValleyGrass, THREE.MathUtils.clamp((d - 2) / 6.5, 0, 1));
        } else if (slope > 0.44 || rawH > 48) {
          // Steep granite & warm sedimentary rock strata
          tmpColor.copy(colGraniteCliff).lerp(colWarmSlate, strataMix * 0.52);
        } else {
          // Rolling coastal hills & dry grass blend
          tmpColor.copy(colValleyGrass).lerp(colMeadowDry, dryMix * 0.65);
          if (slope > 0.25) {
            tmpColor.lerp(colGraniteCliff, THREE.MathUtils.clamp((slope - 0.25) * 3.5, 0, 0.8));
          }
        }

        // Subtle Alpine Snowcap at high elevation OR full Winter Blanket in Snowfall mode
        if (isSnow) {
          const cliffExpose = THREE.MathUtils.clamp((slope - 0.48) * 2.1, 0, 0.65);
          tmpColor.lerp(colPeakSnow, 0.92 - cliffExpose);
        } else if (rawH > 95) {
          const snowAmt = THREE.MathUtils.clamp((rawH - 95) / 55, 0, 1) * (1 - THREE.MathUtils.clamp((slope - 0.55) * 2, 0, 0.7));
          tmpColor.lerp(colPeakSnow, snowAmt * 0.85);
        }

        colArr[pIdx] = tmpColor.r;
        colArr[pIdx + 1] = tmpColor.g;
        colArr[pIdx + 2] = tmpColor.b;
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  function update(roadDistance, isSnow = false) {
    updateRibbon(leftTerrain, roadDistance, isSnow);
    updateRibbon(rightTerrain, roadDistance, isSnow);
  }

  update(0, false);

  return { update };
}
