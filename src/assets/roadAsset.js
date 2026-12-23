import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';

/**
 * Generates a crisp Start/Finish Checkered banner canvas texture
 */
function createCheckeredBannerTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const cols = 16;
  const rows = 4;
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(col * cw, r * ch, cw, ch);
    }
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.fillRect(110, 34, 292, 60);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(110, 34, 292, 60);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH / START', 256, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates realistic green highway overhead exit & distance signboards
 */
function createHighwaySignTexture(topText, subText) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(26, 24, 96, 36);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('I-95 X', 74, 49);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(topText, 308, 78);

  ctx.fillStyle = '#d1fae5';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.fillText(subText, 256, 138);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a hollow chamfered arched concrete tunnel portal ring segment (width >40m, ceiling height 12.2m)
 * that smoothly follows curved road splines without obstructing lanes or high ramps.
 */
function createTunnelPortalGeometry() {
  const outerShape = new THREE.Shape();
  outerShape.moveTo(-22.2, -0.8);
  outerShape.lineTo(-22.2, 7.5);
  outerShape.quadraticCurveTo(-22.2, 14.5, 0, 14.8);
  outerShape.quadraticCurveTo(22.2, 14.5, 22.2, 7.5);
  outerShape.lineTo(22.2, -0.8);
  outerShape.lineTo(19.8, -0.8);
  outerShape.lineTo(19.8, 7.4);
  outerShape.quadraticCurveTo(19.8, 12.2, 0, 12.5);
  outerShape.quadraticCurveTo(-19.8, 12.2, -19.8, 7.4);
  outerShape.lineTo(-19.8, -0.8);
  outerShape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: 10.5,
    bevelEnabled: false,
    curveSegments: 10,
  });
  extrudeGeo.translate(0, 0, -5.25);
  return extrudeGeo;
}

/**
 * AAA Photorealistic Highway Asset:
 * - Curved 4-lane asphalt with PBR albedo, normal, roughness puddles & baked shoulder AO
 * - Raised concrete/painted curbs + dashed markings + reflective cat's-eye studs
 * - Overhead illuminated green highway gantries (audio whoosh preserved)
 * - Spline-following Ribbed Concrete Highway Tunnel with glowing ceiling light strips
 * - Overhead Concrete & Steel Highway Overpass Bridges with structural abutments
 * - Checkered Start/Finish Gantry for closed-circuit laps
 */
export function createRoadAsset(scene, asphaltPBR, concretePBR) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const puddleUniform = { value: 0.08 };
  const snowRoadUniform = { value: 0.0 };
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltPBR.map,
    normalMap: asphaltPBR.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: asphaltPBR.roughnessMap,
    aoMap: asphaltPBR.aoMap,
    aoMapIntensity: 0.94,
    roughness: 0.95,
    metalness: 0.02,
    envMapIntensity: 0.55,
  });
  roadMat.userData.dryRoughnessMap = asphaltPBR.roughnessMap;
  roadMat.userData.wetRoughnessMap = asphaltPBR.wetRoughnessMap || asphaltPBR.roughnessMap;
  roadMat.userData.puddleUniform = puddleUniform;
  roadMat.userData.snowUniform = snowRoadUniform;

  // High-frequency world-locked asphalt grain + organic repair variation + puddle/winter ice & snow shoulders
  if (asphaltPBR.detailDiff) {
    roadMat.onBeforeCompile = (shader) => {
      shader.uniforms.uDetailDiff = { value: asphaltPBR.detailDiff };
      shader.uniforms.uPuddle = puddleUniform;
      shader.uniforms.uSnowMode = snowRoadUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRoadWorldUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadWorldUv = uv;');

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uDetailDiff;
          uniform float uPuddle;
          uniform float uSnowMode;
          varying vec2 vRoadWorldUv;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 microUv = vec2(vRoadWorldUv.x * 11.5, vRoadWorldUv.y * 8.5);
          vec3 microTex = texture2D(uDetailDiff, microUv).rgb;
          float macroWave = sin(vRoadWorldUv.y * 1.3 + vRoadWorldUv.x * 6.2) * cos(vRoadWorldUv.y * 0.45 - vRoadWorldUv.x * 3.1);
          diffuseColor.rgb *= mix(vec3(1.0), microTex * 1.45, 0.42);
          diffuseColor.rgb *= (0.94 + 0.08 * macroWave);
          // Realistic subtle lane tire-wear polish tracks + bright dusty shoulders (Forza-style contrast)
          float laneTrack = abs(sin(vRoadWorldUv.x * 12.5663));
          float wearDark = smoothstep(0.68, 0.96, laneTrack) * 0.14;
          float shoulderDust = smoothstep(0.14, 0.02, min(vRoadWorldUv.x, 1.0 - vRoadWorldUv.x)) * 0.18;
          diffuseColor.rgb *= (1.0 - wearDark + shoulderDust);
          // Occasional darker tar repair patches to break up repeating asphalt tiling
          float patchNoise = sin(vRoadWorldUv.y * 2.4 + floor(vRoadWorldUv.x * 6.0) * 1.7) * cos(vRoadWorldUv.y * 0.9);
          float tarPatch = smoothstep(0.76, 0.92, patchNoise) * 0.16;
          diffuseColor.rgb *= (1.0 - tarPatch);
          // Slight sunlit daylight lift so tarmac reads clean dry grey instead of muddy black
          diffuseColor.rgb *= 1.16;
          // Wet tarmac darkens realistically as water fills surface pores
          diffuseColor.rgb *= mix(1.0, 0.56, clamp(uPuddle * 0.78, 0.0, 0.68));
          if (uSnowMode > 0.5) {
            float edgeDist = min(vRoadWorldUv.x, 1.0 - vRoadWorldUv.x);
            float edgeWobble = sin(vRoadWorldUv.y * 2.1 + vRoadWorldUv.x * 18.0) * 0.022 + cos(vRoadWorldUv.y * 5.3) * 0.012;
            float snowEdge = smoothstep(0.11 + edgeWobble, 0.022, edgeDist);
            float tireWear = smoothstep(0.45, 0.92, abs(sin(vRoadWorldUv.x * 25.1327)));
            float frostDust = smoothstep(0.42, 0.95, sin(vRoadWorldUv.y * 4.5 + vRoadWorldUv.x * 16.0) * 0.5 + 0.5) * (1.0 - tireWear * 0.78) * 0.14;
            vec3 winterSnowCol = vec3(0.83, 0.89, 0.95) * (0.94 + 0.06 * microTex.r);
            diffuseColor.rgb = mix(diffuseColor.rgb * 0.92, winterSnowCol, clamp(snowEdge * 0.9 + frostDust, 0.0, 0.92));
          }`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          float pudNoiseN = sin(vRoadWorldUv.y * 3.4 + sin(vRoadWorldUv.x * 9.0) * 1.4) * cos(vRoadWorldUv.x * 14.0 + vRoadWorldUv.y * 1.1);
          float puddleMaskN = smoothstep(0.28 - uPuddle * 0.68, 0.72, pudNoiseN) * smoothstep(0.06, 0.14, vRoadWorldUv.x) * smoothstep(0.94, 0.86, vRoadWorldUv.x);
          float wetFlatten = clamp(uPuddle * 0.55 + puddleMaskN * uPuddle * 0.95, 0.0, 0.96);
          if (wetFlatten > 0.01) {
            normal = normalize(mix(normal, normalize(vNormal), wetFlatten));
          }`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float pudNoise = sin(vRoadWorldUv.y * 3.4 + sin(vRoadWorldUv.x * 9.0) * 1.4) * cos(vRoadWorldUv.x * 14.0 + vRoadWorldUv.y * 1.1);
          float puddleMask = smoothstep(0.28 - uPuddle * 0.68, 0.72, pudNoise) * smoothstep(0.06, 0.14, vRoadWorldUv.x) * smoothstep(0.94, 0.86, vRoadWorldUv.x);
          roughnessFactor = mix(roughnessFactor, 0.11, clamp(puddleMask * uPuddle * 1.05, 0.0, 0.92));
          if (uSnowMode > 0.5) {
            float iceNoise = sin(vRoadWorldUv.y * 5.2 + vRoadWorldUv.x * 22.0) * cos(vRoadWorldUv.y * 2.7 - vRoadWorldUv.x * 11.0);
            float icePatch = smoothstep(0.42, 0.88, iceNoise) * smoothstep(0.08, 0.16, vRoadWorldUv.x) * smoothstep(0.92, 0.84, vRoadWorldUv.x);
            roughnessFactor = mix(roughnessFactor, 0.08, icePatch * 0.75);
          }`
        );
    };
  }

  const curbMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    color: 0xdbe0e6,
    roughness: 0.84,
  });

  const SLICE_COUNT = 180;
  const SLICE_STEP = 18;
  const START_Z = 270;
  const HALF_WIDTH = 19.0;

  function buildRoadRibbon(xMin, xMax, yOffset, uTileX, uTileZ, mat) {
    const vertCount = SLICE_COUNT * 2;
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const indices = [];

    for (let i = 0; i < SLICE_COUNT - 1; i++) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const normAttr = new THREE.BufferAttribute(normals, 3);
    normAttr.setUsage(THREE.DynamicDrawUsage);
    const uvAttr = new THREE.BufferAttribute(uvs, 2);
    uvAttr.setUsage(THREE.DynamicDrawUsage);

    geo.setAttribute('position', posAttr);
    geo.setAttribute('normal', normAttr);
    geo.setAttribute('uv', uvAttr);
    geo.setAttribute('uv1', uvAttr);
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);

    return { geo, posAttr, normAttr, uvAttr, xMin, xMax, yOffset, uTileX, uTileZ };
  }

  const asphaltRibbon = buildRoadRibbon(-HALF_WIDTH, HALF_WIDTH, 0, 1, 0.032, roadMat);
  const leftCurbRibbon = buildRoadRibbon(-19.55, -HALF_WIDTH, 0.08, 1, 0.08, curbMat);
  const rightCurbRibbon = buildRoadRibbon(HALF_WIDTH, 19.55, 0.08, 1, 0.08, curbMat);

  // Continuous gravel-to-grass transition skirts bridging the curb seam cleanly into terrain!
  const skirtMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    color: 0x6f685a,
    roughness: 0.96,
    metalness: 0.0,
    transparent: true,
    opacity: 0.92,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  skirtMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSkirtUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkirtUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSkirtUv;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float edgeFade = smoothstep(0.0, 0.18, vSkirtUv.x) * smoothstep(1.0, 0.22, vSkirtUv.x);
        float grit = 0.85 + 0.15 * sin(vSkirtUv.y * 42.0 + sin(vSkirtUv.x * 16.0) * 3.0);
        diffuseColor.rgb *= grit;
        diffuseColor.a *= edgeFade;`
      );
  };
  const leftSkirtRibbon = buildRoadRibbon(-25.5, -19.45, -0.06, 1, 0.05, skirtMat);
  const rightSkirtRibbon = buildRoadRibbon(19.45, 25.5, -0.06, 1, 0.05, skirtMat);

  function updateRibbon(ribbon, roadDistance) {
    const pos = ribbon.posAttr.array;
    const norm = ribbon.normAttr.array;
    const uv = ribbon.uvAttr.array;
    for (let i = 0; i < SLICE_COUNT; i++) {
      const z = START_Z - i * SLICE_STEP;
      const f = getRoadFrameInto(_frame, roadDistance, z);
      const s = roadDistance - z;
      const pIdx = i * 6;
      const uIdx = i * 4;

      pos[pIdx] = f.x + ribbon.xMin;
      pos[pIdx + 1] = f.y + ribbon.yOffset;
      pos[pIdx + 2] = z;

      pos[pIdx + 3] = f.x + ribbon.xMax;
      pos[pIdx + 4] = f.y + ribbon.yOffset;
      pos[pIdx + 5] = z;

      // Exact analytical spline normal (zero computeVertexNormals per frame!)
      const invN = 1.0 / Math.hypot(1.0, f.dyds);
      const ny = invN;
      const nz = f.dyds * invN;
      norm[pIdx] = 0;
      norm[pIdx + 1] = ny;
      norm[pIdx + 2] = nz;
      norm[pIdx + 3] = 0;
      norm[pIdx + 4] = ny;
      norm[pIdx + 5] = nz;

      const vCoord = -s * ribbon.uTileZ;
      uv[uIdx] = 0;
      uv[uIdx + 1] = vCoord;
      uv[uIdx + 2] = ribbon.uTileX;
      uv[uIdx + 3] = vCoord;
    }
    ribbon.posAttr.needsUpdate = true;
    ribbon.normAttr.needsUpdate = true;
    ribbon.uvAttr.needsUpdate = true;
  }

  // 1. Dashed Lane Dividers + Solid Outer Shoulder Lines + Reflective Studs
  const MARKER_COUNT = 540;
  const markerGeo = new THREE.BoxGeometry(0.28, 0.028, 7.2);
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x334155,
    emissiveIntensity: 0.25,
    roughness: 0.65,
  });
  const markerInst = new THREE.InstancedMesh(markerGeo, markerMat, MARKER_COUNT);
  markerInst.receiveShadow = true;
  markerInst.frustumCulled = false;
  scene.add(markerInst);

  const markerXOffsets = [-9.5, 0, 9.5, -18.2, 18.2];
  const MARKER_SPACING = 17;

  const STUD_COUNT = 320;
  const studGeo = new THREE.BoxGeometry(0.24, 0.05, 0.34);
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const studInst = new THREE.InstancedMesh(studGeo, studMat, STUD_COUNT);
  studInst.frustumCulled = false;
  scene.add(studInst);

  // 2. Green Highway Overhead Gantries
  const gantrySpan = 2600;
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.85,
    roughness: 0.32,
  });
  const signConfigs = [
    { top: 'RIVERSIDE EXPRESS 4 KM', sub: 'NORTHBOUND EXPRESSWAY · 4 LANES' },
    { top: 'ALPINE SUMMIT 5 KM', sub: 'CAUTION: CROSSWINDS & LANDSLIDES' },
    { top: 'SKYLINE VIADUCT AHEAD', sub: 'ELEVATED VALLEY EXPRESSWAY' },
    { top: 'CANYON TUNNEL 3 KM', sub: 'HEADLIGHTS RECOMMENDED' },
  ];
  const gantries = [];

  const gantryFrameGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.26, 0.34, 12.2, 8).translate(-20.2, 6.1, 0).toNonIndexed(),
    new THREE.CylinderGeometry(0.26, 0.34, 12.2, 8).translate(20.2, 6.1, 0).toNonIndexed(),
    new THREE.BoxGeometry(41.5, 0.65, 0.65).translate(0, 11.7, 0).toNonIndexed(),
  ], false);

  for (let i = 0; i < 4; i++) {
    const gg = new THREE.Group();
    const frameMesh = new THREE.Mesh(gantryFrameGeo, steelMat);
    frameMesh.castShadow = true;
    gg.add(frameMesh);

    const signMat = new THREE.MeshStandardMaterial({
      map: createHighwaySignTexture(signConfigs[i].top, signConfigs[i].sub),
      roughness: 0.45,
      emissive: 0x064e3b,
      emissiveIntensity: 0.25,
    });
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(15.5, 3.8, 0.25), signMat);
    signBoard.position.set(0, 10.6, 0.35);
    gg.add(signBoard);

    gg.userData = {
      z: -320 - i * (gantrySpan / 4),
      whooshed: false,
    };
    scene.add(gg);
    gantries.push(gg);
  }

  // 3. Spline-Synced Ribbed Concrete Highway Tunnel (14 arch rings forming a 145m tunnel)
  const TUNNEL_RING_COUNT = 14;
  const TUNNEL_RING_STEP = 10.5;
  const TUNNEL_CYCLE = 2400;
  const tunnelArchGeo = createTunnelPortalGeometry();
  const tunnelArchMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    color: 0x646e78,
    roughness: 0.86,
    metalness: 0.08,
  });
  const tunnelStripGeo = new THREE.BoxGeometry(1.1, 0.14, 7.8);
  const tunnelStripMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xfdba74,
    emissiveIntensity: 2.8,
  });

  const tunnelArchInst = new THREE.InstancedMesh(tunnelArchGeo, tunnelArchMat, TUNNEL_RING_COUNT);
  const tunnelLightLInst = new THREE.InstancedMesh(tunnelStripGeo, tunnelStripMat, TUNNEL_RING_COUNT);
  const tunnelLightRInst = new THREE.InstancedMesh(tunnelStripGeo, tunnelStripMat, TUNNEL_RING_COUNT);
  tunnelArchInst.castShadow = true;
  tunnelArchInst.receiveShadow = true;
  tunnelArchInst.frustumCulled = false;
  tunnelLightLInst.frustumCulled = false;
  tunnelLightRInst.frustumCulled = false;
  scene.add(tunnelArchInst, tunnelLightLInst, tunnelLightRInst);

  let tunnelAnchorZ = -1350;

  // 4. Overhead Highway Overpass Bridges (3 monumental concrete/steel viaduct crossings)
  const BRIDGE_COUNT = 3;
  const BRIDGE_SPAN = 2700;
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    color: 0x8f96a0,
    roughness: 0.84,
    metalness: 0.06,
  });
  // Detailed concrete box-girder overpass bridge with chamfered haunches, pier caps, recessed parapets & steel guard railing!
  const bridgeParts = [
    new THREE.BoxGeometry(58, 1.5, 9.6).translate(0, 12.25, 0),
    new THREE.BoxGeometry(58, 0.42, 10.2).translate(0, 13.05, 0),
    // Recessed soffit longitudinal box ribs underneath deck
    new THREE.BoxGeometry(56, 0.65, 1.4).translate(0, 11.2, -2.8),
    new THREE.BoxGeometry(56, 0.65, 1.4).translate(0, 11.2, 2.8),
    // Chamfered haunches flaring cleanly onto side piers
    new THREE.BoxGeometry(9.0, 1.2, 8.2).translate(-21.6, 11.1, 0),
    new THREE.BoxGeometry(9.0, 1.2, 8.2).translate(21.6, 11.1, 0),
    // Concrete side parapets + raised safety rails
    new THREE.BoxGeometry(58, 0.95, 0.48).translate(0, 13.7, 4.75),
    new THREE.BoxGeometry(58, 0.95, 0.48).translate(0, 13.7, -4.75),
    new THREE.BoxGeometry(58, 0.16, 0.22).translate(0, 14.55, 4.75),
    new THREE.BoxGeometry(58, 0.16, 0.22).translate(0, 14.55, -4.75),
    // Twin flared piers + cap beams + foundations
    new THREE.BoxGeometry(2.6, 11.2, 6.2).translate(-22.2, 5.2, 0),
    new THREE.BoxGeometry(2.6, 11.2, 6.2).translate(22.2, 5.2, 0),
    new THREE.BoxGeometry(3.8, 0.95, 7.6).translate(-22.2, 10.65, 0),
    new THREE.BoxGeometry(3.8, 0.95, 7.6).translate(22.2, 10.65, 0),
    // Railing verticals along front & back fascia
    ...[-24, -18, -12, -6, 0, 6, 12, 18, 24].flatMap((rx) => [
      new THREE.BoxGeometry(0.18, 0.8, 0.18).translate(rx, 14.25, 4.75),
      new THREE.BoxGeometry(0.18, 0.8, 0.18).translate(rx, 14.25, -4.75),
    ]),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  const mergedOverpassGeo = mergeGeometries(bridgeParts, false);

  const bridges = [];
  for (let i = 0; i < BRIDGE_COUNT; i++) {
    const bg = new THREE.Group();
    const bm = new THREE.Mesh(mergedOverpassGeo, bridgeConcreteMat);
    bm.castShadow = true;
    bm.receiveShadow = true;
    bg.add(bm);

    bg.userData = { z: -640 - i * (BRIDGE_SPAN / BRIDGE_COUNT), whooshed: false };
    scene.add(bg);
    bridges.push(bg);
  }

  // 5. Elevated Highway Viaduct Piers & Cross-Beams in Viaduct Biome Stretches
  const VIADUCT_PIER_COUNT = 54;
  const viaductPierGeo = new THREE.BoxGeometry(3.2, 24, 3.2);
  const viaductDeckGeo = new THREE.BoxGeometry(40.2, 2.1, 4.4);
  const viaductPierInst = new THREE.InstancedMesh(viaductPierGeo, bridgeConcreteMat, VIADUCT_PIER_COUNT * 2);
  const viaductDeckInst = new THREE.InstancedMesh(viaductDeckGeo, bridgeConcreteMat, VIADUCT_PIER_COUNT);
  viaductPierInst.receiveShadow = true;
  viaductPierInst.frustumCulled = false;
  viaductDeckInst.receiveShadow = true;
  viaductDeckInst.frustumCulled = false;
  scene.add(viaductPierInst, viaductDeckInst);

  const dummy = new THREE.Object3D();

  function update(roadDistance, worldAdvance, speedRatio, sound, isSnow = false) {
    snowRoadUniform.value = isSnow ? 1.0 : 0.0;
    curbMat.color.setHex(isSnow ? 0xeaf2fa : 0xdbe0e6);
    updateRibbon(asphaltRibbon, roadDistance);
    updateRibbon(leftCurbRibbon, roadDistance);
    updateRibbon(rightCurbRibbon, roadDistance);
    updateRibbon(leftSkirtRibbon, roadDistance);
    updateRibbon(rightSkirtRibbon, roadDistance);

    const baseMarkerS = Math.floor(roadDistance / MARKER_SPACING) * MARKER_SPACING;
    let mIdx = 0;
    for (let row = -10; row < 98 && mIdx < MARKER_COUNT - 5; row++) {
      const s = baseMarkerS + row * MARKER_SPACING;
      const z = roadDistance - s;
      if (z < -2650 || z > 260) continue;
      const f = getRoadFrameInto(_frame, roadDistance, z);

      for (let laneIdx = 0; laneIdx < markerXOffsets.length; laneIdx++) {
        const isEdge = laneIdx >= 3;
        dummy.position.set(f.x + markerXOffsets[laneIdx], f.y + 0.04, z);
        dummy.rotation.set(0, f.yaw, 0);
        dummy.scale.set(isEdge ? 1.15 : 1, 1, isEdge ? 2.45 : 1);
        dummy.updateMatrix();
        markerInst.setMatrixAt(mIdx++, dummy.matrix);
      }
    }
    markerInst.count = mIdx;
    markerInst.instanceMatrix.needsUpdate = true;

    const studSpacing = 22;
    const baseStudS = Math.floor(roadDistance / studSpacing) * studSpacing;
    let sIdx = 0;
    for (let row = -8; row < 98 && sIdx < STUD_COUNT - 3; row++) {
      const s = baseStudS + row * studSpacing;
      const z = roadDistance - s;
      if (z < -2500 || z > 250) continue;
      const f = getRoadFrameInto(_frame, roadDistance, z);
      for (const lx of [-9.5, 0, 9.5]) {
        dummy.position.set(f.x + lx, f.y + 0.05, z);
        dummy.rotation.set(0, f.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        studInst.setMatrixAt(sIdx++, dummy.matrix);
      }
    }
    studInst.count = sIdx;
    studInst.instanceMatrix.needsUpdate = true;

    for (const g of gantries) {
      g.userData.z += worldAdvance;
      if (g.userData.z > 200) {
        g.userData.z -= gantrySpan;
        g.userData.whooshed = false;
      }
      if (sound && !g.userData.whooshed && g.userData.z > -2 && g.userData.z < 12) {
        g.userData.whooshed = true;
        sound.playGantryWhoosh(speedRatio);
      }
      const f = getRoadFrameInto(_frame, roadDistance, g.userData.z);
      g.position.set(f.x, f.y, g.userData.z);
      g.rotation.y = f.yaw;
    }

    // Ribbed Concrete Tunnel synchronized smoothly to curve & grade
    tunnelAnchorZ += worldAdvance;
    if (tunnelAnchorZ > 320) tunnelAnchorZ -= TUNNEL_CYCLE;
    for (let i = 0; i < TUNNEL_RING_COUNT; i++) {
      const rz = tunnelAnchorZ - i * TUNNEL_RING_STEP;
      const f = getRoadFrameInto(_frame, roadDistance, rz);
      dummy.position.set(f.x, f.y, rz);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tunnelArchInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(f.x - 10.5, f.y + 11.4, rz);
      dummy.updateMatrix();
      tunnelLightLInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(f.x + 10.5, f.y + 11.4, rz);
      dummy.updateMatrix();
      tunnelLightRInst.setMatrixAt(i, dummy.matrix);
    }
    tunnelArchInst.instanceMatrix.needsUpdate = true;
    tunnelLightLInst.instanceMatrix.needsUpdate = true;
    tunnelLightRInst.instanceMatrix.needsUpdate = true;

    // Overpass Bridges
    for (const br of bridges) {
      br.userData.z += worldAdvance;
      if (br.userData.z > 220) {
        br.userData.z -= BRIDGE_SPAN;
        br.userData.whooshed = false;
      }
      if (sound && !br.userData.whooshed && br.userData.z > -2 && br.userData.z < 12) {
        br.userData.whooshed = true;
        sound.playGantryWhoosh(Math.min(1, speedRatio * 1.1));
      }
      const f = getRoadFrameInto(_frame, roadDistance, br.userData.z);
      br.position.set(f.x, f.y, br.userData.z);
      br.rotation.y = f.yaw;
    }

    // Structural Viaduct Support Piers & Box Beams on Elevated Biome Stretches
    const viaductStep = 65;
    const baseViaductS = Math.floor(roadDistance / viaductStep) * viaductStep;
    let vpIdx = 0;
    let vdIdx = 0;
    for (let row = -3; row < 48 && vdIdx < VIADUCT_PIER_COUNT; row++) {
      const s = baseViaductS + row * viaductStep;
      const z = roadDistance - s;
      if (z < -2600 || z > 220) continue;
      const b = getHighwayBiomeAtDistanceInto(_biome, s);
      if (b.viaductWeight < 0.26) continue;
      const f = getRoadFrameInto(_frame, roadDistance, z);

      dummy.position.set(f.x, f.y - 1.32, z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      viaductDeckInst.setMatrixAt(vdIdx++, dummy.matrix);

      for (const px of [-14.5, 14.5]) {
        if (vpIdx < VIADUCT_PIER_COUNT * 2) {
          dummy.position.set(f.x + px, f.y - 13.0, z);
          dummy.rotation.set(0, f.yaw, 0);
          dummy.updateMatrix();
          viaductPierInst.setMatrixAt(vpIdx++, dummy.matrix);
        }
      }
    }
    viaductDeckInst.count = vdIdx;
    viaductDeckInst.instanceMatrix.needsUpdate = true;
    viaductPierInst.count = vpIdx;
    viaductPierInst.instanceMatrix.needsUpdate = true;
  }

  return { roadMat, update };
}
