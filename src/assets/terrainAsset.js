import * as THREE from 'three';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';

// Dedicated biome scratch for ridgedTerrainHeight: callers (terrain ribbons,
// trees, mountain decor) hold their own biome/frame results across calls to
// this helper, so it must never write into a caller-visible scratch.
const _heightBiome = createBiomeResult();

/**
 * Multi-octave ridged geological elevation function with continuous 6-biome modulation
 * (Mountain Peaks, Carved Parallel Riverbank/Riverbed, Timberland Forest, Red-Rock Canyon,
 * Grand Valley, and Elevated Skyline Viaduct) — zero per-frame allocations!
 */
export function ridgedTerrainHeight(distFromRoad, s, sideSign = 1) {
  if (distFromRoad <= 2.2) return -0.18;

  const b = getHighwayBiomeAtDistanceInto(_heightBiome, s);
  const viaductDrop = b.viaductWeight;
  const valleyOpen = b.valleyWeight;
  const canyonSteep = b.canyonWeight;

  // River lateral signed distance from road shoulder boundary (distFromRoad = abs(x) - 19.35)
  const worldAbsOffset = 19.35 + distFromRoad;
  const xFromCenter = sideSign * worldAbsOffset;

  // Roadside drainage shoulder vs viaduct cliff drop
  let baseH;
  if (distFromRoad < 9.5) {
    const t = (distFromRoad - 2.2) / 7.3;
    const swale = -0.35 * Math.sin(t * Math.PI);
    const noise = Math.sin(s * 0.019 + sideSign) * 0.14;
    const viadShoulder = -t * 14.5 * viaductDrop;
    baseH = swale + noise * t + viadShoulder;
  } else {
    const d = distFromRoad - 9.5;
    const asymPhase = sideSign > 0 ? 1.85 : -1.15;

    const foothill =
      (Math.sin(s * 0.0029 + asymPhase) * 0.5 + 0.5) *
      (Math.cos(d * 0.011 + s * 0.0012) * 0.45 + 0.55) *
      Math.min(1, d / 48) *
      26;

    const ridgeRawA = 1.0 - Math.abs(Math.sin(s * 0.0019 + d * 0.0038 + asymPhase * 0.8));
    const ridgeRawB = 1.0 - Math.abs(Math.sin(s * 0.0041 - d * 0.0052 + sideSign * 2.1));
    const ridgeFactor = Math.pow(ridgeRawA, 1.85) * 0.68 + Math.pow(ridgeRawB, 2.2) * 0.32;

    const spur =
      Math.sin(s * 0.012 + d * 0.026 + sideSign * 1.4) *
      Math.cos(s * 0.0085 - d * 0.019) *
      Math.min(1, d / 26) *
      14;

    const terrace = Math.sin(d * 0.085 + s * 0.022) * 2.1 * Math.min(1, d / 16);

    const distGain = Math.pow(Math.min(d, 1080) / 1080, 1.08);
    // Biome sculpt scaling: valleys push peaks further out; canyons rise sharply close to road; viaduct drops near floor
    const valleyAtten = 1.0 - valleyOpen * Math.max(0, 1 - d / 210) * 0.78;
    const canyonWall = canyonSteep * (1.0 - Math.exp(-d / 28)) * (46 + distGain * 110);
    const farHorizonSil = Math.max(0, d - 160) * 0.15 * (0.55 + 0.45 * Math.sin(s * 0.0014 + sideSign * 2.1));
    const mountainMass = (ridgeFactor * (32 + distGain * 390) + foothill + spur + terrace + farHorizonSil) * valleyAtten;
    const viaductValleyFloor = -14.8 * viaductDrop * Math.exp(-d / 85);

    baseH = Math.max(-16.0, mountainMass + canyonWall + viaductValleyFloor - 0.8);
  }

  // Smoothly slope the near shoulder & carve natural riverbed so driver sees wide shimmering river alongside guardrails!
  if (b.riverPresence > 0.02 && Math.sign(b.riverCenterOffset) === sideSign) {
    const absRiverCenter = Math.abs(b.riverCenterOffset);
    const distFromRiver = Math.abs(xFromCenter - b.riverCenterOffset);
    const chHalf = b.riverHalfWidth;
    const bankOuter = chHalf + 20.0;
    // Gently slope from shoulder down toward water level (-2.6m) with zero visual berm
    if (worldAbsOffset < absRiverCenter - chHalf) {
      const shoulderToRiverT = Math.max(0, Math.min(1, distFromRoad / Math.max(4.0, absRiverCenter - chHalf - 19.35)));
      const slopeTarget = -0.35 - shoulderToRiverT * 2.35;
      baseH = THREE.MathUtils.lerp(baseH, slopeTarget, b.riverPresence * 0.96);
    }
    if (distFromRiver < bankOuter) {
      const bankT = Math.max(0, Math.min(1, (bankOuter - distFromRiver) / 20.0));
      const smoothBank = bankT * bankT * (3 - 2 * bankT);
      const bedDepth = distFromRiver < chHalf ? -6.2 : -2.45 * smoothBank;
      baseH = THREE.MathUtils.lerp(baseH, bedDepth, b.riverPresence * smoothBank);
    }
  }

  return baseH;
}

/**
 * Photorealistic Procedural Multi-Biome Mountain Terrain:
 * Analytical vertex normals (zero CPU computeVertexNormals), carved riverbeds,
 * and multi-texture Poly Haven PBR shader splatting (Grass / Cliff Rock / Pebbles / Sand / Snow).
 */
export function createTerrainAsset(scene, terrainPBR) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  // Kept separate from ridgedTerrainHeight's own biome scratch: updateRibbon
  // holds its biome across per-vertex ridgedTerrainHeight calls.
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainPBR.map,
    normalMap: terrainPBR.grassNor || terrainPBR.normalMap,
    normalScale: new THREE.Vector2(1.9, 1.9),
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.42,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  const snowThemeUniform = { value: 0.0 };
  const roadDistUniform = { value: 0.0 };

  // Custom GLSL detail splatting across vertex world UVs so close-up terrain looks ultra-sharp
  terrainMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassMap = { value: terrainPBR.grassMap };
    shader.uniforms.uCliffMap = { value: terrainPBR.cliffMap };
    shader.uniforms.uCliffNor = { value: terrainPBR.cliffNor || terrainPBR.normalMap };
    shader.uniforms.uPebbleMap = { value: terrainPBR.pebbleMap };
    shader.uniforms.uSandMap = { value: terrainPBR.sandMap };
    shader.uniforms.uSnowMap = { value: terrainPBR.snowMap };
    shader.uniforms.uSnowTheme = snowThemeUniform;
    shader.uniforms.uRoadDist = roadDistUniform;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSplat;\nvarying vec4 vSplat;\nvarying vec2 vTerUv;\nvarying vec3 vWorldPos;\nvarying vec3 vWorldNorm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = aSplat;\nvTerUv = uv;\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldNorm = normalize(mat3(modelMatrix) * objectNormal);');

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uGrassMap;
        uniform sampler2D uCliffMap;
        uniform sampler2D uCliffNor;
        uniform sampler2D uPebbleMap;
        uniform sampler2D uSandMap;
        uniform sampler2D uSnowMap;
        uniform float uSnowTheme;
        uniform float uRoadDist;
        varying vec4 vSplat;
        varying vec2 vTerUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;

        vec3 sampleTriplanarCliff(vec3 wp, vec3 wn, float scale) {
          vec3 blend = abs(wn);
          blend = pow(blend, vec3(3.0));
          blend /= max(0.001, blend.x + blend.y + blend.z);
          vec3 cx = texture2D(uCliffMap, wp.zy * scale).rgb;
          vec3 cy = texture2D(uCliffMap, wp.xz * scale).rgb;
          vec3 cz = texture2D(uCliffMap, wp.xy * scale).rgb;
          return cx * blend.x + cy * blend.y + cz * blend.z;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec4 spl = vSplat;
        // Anchor ALL triplanar/procedural terrain detail to world-space distance (uRoadDist - vWorldPos.z)
        // so mountains NEVER appear to swim or move along with the player car!
        vec3 wpScroll = vec3(vWorldPos.x, vWorldPos.y, uRoadDist - vWorldPos.z);
        vec2 fineUv = vTerUv * 4.2;
        vec2 macroUv = vTerUv * 0.55;
        float baseW = max(0.01, 1.0 - min(1.0, spl.x + spl.y + spl.z + spl.w));
        vec3 splatRgb = vec3(0.0);
        if (baseW > 0.02) {
          splatRgb += mix(texture2D(uGrassMap, fineUv).rgb, texture2D(uGrassMap, macroUv).rgb, 0.35) * baseW;
        }
        if (spl.x > 0.02) {
          vec3 triFine = sampleTriplanarCliff(wpScroll, vWorldNorm, 0.055);
          vec3 triMacro = sampleTriplanarCliff(wpScroll, vWorldNorm, 0.014);
          splatRgb += mix(triFine, triMacro, 0.38) * spl.x;
        }
        if (spl.y > 0.02) {
          splatRgb += texture2D(uPebbleMap, fineUv * 1.45).rgb * spl.y;
        }
        if (spl.z > 0.02) {
          splatRgb += texture2D(uSandMap, fineUv * 1.25).rgb * spl.z;
        }
        if (spl.w > 0.02) {
          vec3 snowFine = texture2D(uSnowMap, fineUv * 1.15).rgb;
          vec3 snowMacro = texture2D(uSnowMap, macroUv * 0.8).rgb;
          splatRgb += mix(snowFine, snowMacro, 0.42) * spl.w;
        }
        float normSum = max(0.01, baseW + spl.x + spl.y + spl.z + spl.w);
        splatRgb /= normSum;
        diffuseColor.rgb = mix(diffuseColor.rgb, splatRgb * 1.92, 0.78);
        if (uSnowTheme <= 0.5) {
          // Forza-inspired rich alpine meadow / golden hillside / granite cliff / distant snowcaps
          float meadowMacro = sin(wpScroll.x * 0.017 + wpScroll.z * 0.013) * cos(wpScroll.z * 0.021 - wpScroll.x * 0.011);
          float detailBreak = sin(wpScroll.x * 0.11 + wpScroll.z * 0.09) * 0.5 + 0.5;
          float upMask = smoothstep(0.22, 0.80, vWorldNorm.y);
          vec3 goldenMeadow = vec3(0.54, 0.58, 0.21);
          vec3 richAlpine = vec3(0.18, 0.36, 0.14);
          vec3 oliveSlope = vec3(0.32, 0.39, 0.16);
          vec3 meadowTint = mix(richAlpine, mix(oliveSlope, goldenMeadow, clamp(0.45 + 0.45 * meadowMacro, 0.0, 1.0)), 0.65);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.56 + meadowTint * 0.62, upMask * baseW * 0.52);
          diffuseColor.rgb *= (0.86 + 0.22 * detailBreak);
          // Crisp rock strata on steeper hillsides so slopes read as carved rock, never smooth brown clay
          float cliffMask = smoothstep(0.68, 0.26, vWorldNorm.y);
          float strata = 0.80 + 0.24 * sin(wpScroll.y * 0.62 + wpScroll.z * 0.045 + sin(wpScroll.x * 0.08) * 1.5);
          vec3 rockBreak = sampleTriplanarCliff(wpScroll, vWorldNorm, 0.048) * 1.55;
          diffuseColor.rgb = mix(diffuseColor.rgb, rockBreak * strata, cliffMask * 0.62);
          // Subtle sunlit snowcaps on high distant alpine ridges
          float peakSnow = smoothstep(70.0, 155.0, wpScroll.y) * smoothstep(0.16, 0.58, vWorldNorm.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.98), peakSnow * 0.88);
        }
        if (uSnowTheme > 0.5) {
          float snowMask = clamp(spl.w, 0.0, 1.0);
          float driftShade = 0.93 + 0.07 * sin(vTerUv.x * 16.0 + vTerUv.y * 9.0);
          vec3 pureSnow = mix(texture2D(uSnowMap, fineUv * 1.1).rgb, texture2D(uSnowMap, macroUv * 0.8).rgb, 0.4) * 1.88 * vec3(0.92, 0.96, 1.02) * driftShade;
          vec3 cliffTint = splatRgb * 1.65;
          diffuseColor.rgb = mix(cliffTint, pureSnow, snowMask);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float steepRock = smoothstep(0.68, 0.30, vWorldNorm.y);
        if (steepRock > 0.05) {
          vec3 cn = texture2D(uCliffNor, vTerUv * 3.8).rgb * 2.0 - 1.0;
          normal = normalize(normal + vec3(cn.xy * (0.95 * steepRock), 0.0));
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uSnowTheme > 0.5) {
          float iceNoise = sin(vTerUv.x * 48.0 + sin(vTerUv.y * 36.0)) * cos(vTerUv.y * 42.0);
          float snowGlint = smoothstep(0.35, 0.88, iceNoise) * clamp(vSplat.w, 0.0, 1.0);
          roughnessFactor = mix(0.92, 0.44, snowGlint);
        }`
      );
  };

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
    const normals = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const splats = new Float32Array(vertCount * 4);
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
    const normAttr = new THREE.BufferAttribute(normals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(colors, 3);
    colAttr.setUsage(THREE.DynamicDrawUsage);
    const splatAttr = new THREE.BufferAttribute(splats, 4);
    splatAttr.setUsage(THREE.DynamicDrawUsage);

    const uvAttr = new THREE.BufferAttribute(uvs, 2);
    uvAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', posAttr);
    geo.setAttribute('normal', normAttr);
    geo.setAttribute('color', colAttr);
    geo.setAttribute('aSplat', splatAttr);
    geo.setAttribute('uv', uvAttr);
    geo.setAttribute('uv1', uvAttr);
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);

    return { geo, posAttr, normAttr, colAttr, splatAttr, uvAttr, uvs, cols, sideSign };
  }

  const leftTerrain = createTerrainRibbon(-1);
  const rightTerrain = createTerrainRibbon(1);

  const colShoulderGravel = new THREE.Color(0xa6a092);
  const colValleyGrass = new THREE.Color(0x7c9c5c);
  const colMeadowDry = new THREE.Color(0x969b62);
  const colGraniteCliff = new THREE.Color(0x9196a0);
  const colCanyonRed = new THREE.Color(0xc07d5f);
  const colRiverBankSand = new THREE.Color(0xb8ad96);
  const colPeakSnow = new THREE.Color(0xf4f8fc);
  const colSnowShadow = new THREE.Color(0xd2e0ef);
  const colFrozenSoil = new THREE.Color(0x525b66);
  const tmpColor = new THREE.Color();

  function updateRibbon(ribbon, roadDistance, isSnow) {
    const { posAttr, normAttr, colAttr, splatAttr, uvs, cols, sideSign } = ribbon;
    const posArr = posAttr.array;
    const normArr = normAttr.array;
    const colArr = colAttr.array;
    const splatArr = splatAttr.array;

    for (let i = 0; i < SLICE_COUNT; i++) {
      const z = START_Z - i * SLICE_STEP;
      const f = getRoadFrameInto(_frame, roadDistance, z);
      const s = roadDistance - z;
      const b = getHighwayBiomeAtDistanceInto(_biome, s);
      const riverOnThisSide = b.riverPresence > 0.05 && Math.sign(b.riverCenterOffset) === sideSign;

      let prevH = -0.18;
      for (let j = 0; j < cols; j++) {
        const idx = i * cols + j;
        const pIdx = idx * 3;
        const spIdx = idx * 4;
        const uIdx = idx * 2;
        const d = LATERAL_STEPS[j];
        const lx = sideSign * (19.35 + d);
        let rawH = ridgedTerrainHeight(d, s, sideSign);
        if (isSnow && d >= 2.2 && d < 9.2 && b.viaductWeight < 0.35) {
          const bankArch = Math.sin(((d - 2.2) / 7.0) * Math.PI);
          const bankDrift = 0.78 + 0.22 * Math.sin(s * 0.045 + sideSign * 1.7);
          rawH += bankArch * bankDrift * 0.42 * (1 - b.viaductWeight);
        }
        const y = f.y + rawH;

        posArr[pIdx] = f.x + lx;
        posArr[pIdx + 1] = y;
        posArr[pIdx + 2] = z;

        uvs[uIdx] = d * 0.025;
        uvs[uIdx + 1] = -s * 0.025;

        const dStep = j > 0 ? Math.max(1, d - LATERAL_STEPS[j - 1]) : 3;
        const slope = Math.abs(rawH - prevH) / dStep;
        prevH = rawH;

        const dryMix = 0.5 + 0.5 * Math.sin(s * 0.008 + d * 0.02);
        const strataMix = 0.5 + 0.5 * Math.sin(rawH * 0.19 + s * 0.006);

        let wRock = 0;
        let wPebble = 0;
        let wSand = 0;
        let wSnow = 0;

        if (riverOnThisSide && Math.abs(lx - b.riverCenterOffset) < b.riverHalfWidth + 14.5) {
          const rDist = Math.abs(lx - b.riverCenterOffset);
          const bankFac = THREE.MathUtils.clamp(1 - Math.max(0, rDist - b.riverHalfWidth) / 14.5, 0, 1);
          wPebble = bankFac * b.riverPresence;
          wSand = (1 - bankFac) * 0.65 * b.riverPresence;
          tmpColor.copy(colRiverBankSand).lerp(colValleyGrass, 1 - bankFac * 0.85);
        } else if (d < 8.5) {
          wPebble = THREE.MathUtils.clamp(1 - d / 7.5, 0, 0.72);
          tmpColor.copy(colShoulderGravel).lerp(colValleyGrass, THREE.MathUtils.clamp((d - 2) / 6.5, 0, 1));
        } else if (slope > 0.42 || rawH > 46) {
          wRock = Math.min(1, 0.55 + (slope - 0.42) * 1.6);
          tmpColor.copy(colGraniteCliff).lerp(colCanyonRed, (b.canyonWeight * 0.65 + strataMix * 0.25));
        } else {
          wSand = b.canyonWeight * 0.45 + dryMix * 0.28;
          tmpColor.copy(colValleyGrass).lerp(colMeadowDry, dryMix * 0.65);
          if (b.canyonWeight > 0.2) {
            tmpColor.lerp(colCanyonRed, b.canyonWeight * 0.48);
          }
          if (slope > 0.24) {
            const rf = THREE.MathUtils.clamp((slope - 0.24) * 3.5, 0, 0.85);
            wRock = Math.max(wRock, rf);
            tmpColor.lerp(colGraniteCliff, rf);
          }
        }

        if (isSnow) {
          const snowDrift =
            0.5 +
            0.5 *
              Math.sin(s * 0.017 + d * 0.043 + sideSign) *
              Math.cos(s * 0.009 - d * 0.029);
          const cliffExpose = THREE.MathUtils.clamp((slope - 0.58) * 1.85, 0, 0.74);
          const bankTransition = d < 4.5 ? THREE.MathUtils.clamp((d - 1.5) / 3.0, 0.35, 0.96) : 1.0;
          const riverEdgeBare = riverOnThisSide && Math.abs(lx - b.riverCenterOffset) < b.riverHalfWidth + 4.0 ? 0.42 : 1.0;
          wSnow = Math.max(0.14, (0.96 - cliffExpose) * (0.82 + 0.18 * snowDrift) * bankTransition * riverEdgeBare);
          wRock = Math.max(wRock, cliffExpose * 0.92);
          if (d < 5.5) wPebble = Math.max(wPebble, (1.0 - wSnow) * 0.65);

          tmpColor.copy(colFrozenSoil).lerp(colGraniteCliff, wRock);
          tmpColor.lerp(colSnowShadow, wSnow * 0.45);
          tmpColor.lerp(colPeakSnow, wSnow * (0.65 + 0.35 * snowDrift));
        } else if (rawH > 95) {
          const snowAmt =
            THREE.MathUtils.clamp((rawH - 95) / 55, 0, 1) *
            (1 - THREE.MathUtils.clamp((slope - 0.55) * 2, 0, 0.7));
          wSnow = snowAmt * 0.85;
          tmpColor.lerp(colPeakSnow, wSnow);
        }

        colArr[pIdx] = tmpColor.r;
        colArr[pIdx + 1] = tmpColor.g;
        colArr[pIdx + 2] = tmpColor.b;

        splatArr[spIdx] = wRock;
        splatArr[spIdx + 1] = wPebble;
        splatArr[spIdx + 2] = wSand;
        splatArr[spIdx + 3] = wSnow;
      }
    }

    // Fast grid-neighbor finite-difference normals (0 extra height calls -> 3x faster CPU!)
    for (let i = 0; i < SLICE_COUNT; i++) {
      const iNext = i < SLICE_COUNT - 1 ? i + 1 : i;
      const iPrev = i > 0 ? i - 1 : i;
      const dzSpan = (iNext - iPrev) * SLICE_STEP || SLICE_STEP;
      for (let j = 0; j < cols; j++) {
        const jNext = j < cols - 1 ? j + 1 : j;
        const jPrev = j > 0 ? j - 1 : j;
        const dxSpan = (LATERAL_STEPS[jNext] - LATERAL_STEPS[jPrev]) * sideSign || sideSign;

        const pC = (i * cols + j) * 3;
        const yL = posArr[(i * cols + jPrev) * 3 + 1];
        const yR = posArr[(i * cols + jNext) * 3 + 1];
        const yF = posArr[(iNext * cols + j) * 3 + 1];
        const yB = posArr[(iPrev * cols + j) * 3 + 1];

        const dhDx = (yR - yL) / dxSpan;
        const dhDz = (yB - yF) / dzSpan;
        const nx = -dhDx;
        const ny = 1.0;
        const nz = -dhDz;
        const invL = 1.0 / Math.hypot(nx, ny, nz);
        normArr[pC] = nx * invL;
        normArr[pC + 1] = ny * invL;
        normArr[pC + 2] = nz * invL;
      }
    }

    posAttr.needsUpdate = true;
    normAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    splatAttr.needsUpdate = true;
    ribbon.uvAttr.needsUpdate = true;
  }

  function update(roadDistance, isSnow = false) {
    snowThemeUniform.value = isSnow ? 1.0 : 0.0;
    roadDistUniform.value = roadDistance;
    updateRibbon(leftTerrain, roadDistance, isSnow);
    updateRibbon(rightTerrain, roadDistance, isSnow);
  }

  update(0, false);

  return { update };
}
