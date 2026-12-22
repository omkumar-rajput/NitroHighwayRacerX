import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');
const envLoader = new GLTFLoader();
envLoader.setDRACOLoader(dracoLoader);

/**
 * AAA Parallel River, Shoreline Stones, Natural Riverbanks & Steel Truss Crossing Bridges:
 * - Flows naturally along the Endless Highway in Riverside, Valley, and Viaduct biome zones
 * - Custom GLSL water surface with dual scrolling wave normals, Fresnel sky reflections,
 *   sun specular glints, shallow-to-deep color absorption & riverbank white foam
 * - Photogrammetry Poly Haven river rocks & crossing bridges with concrete abutments
 */
export function createRiverAsset(scene, concretePBR) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const SLICE_COUNT = 112;
  const SLICE_STEP = 34;
  const START_Z = 280;
  const WATER_DEPTH = -2.6;

  const vertCount = SLICE_COUNT * 2;
  const positions = new Float32Array(vertCount * 3);
  const edgeAttrs = new Float32Array(vertCount * 2); // x = [-1..1] across channel, y = presence [0..1]
  const sAttrs = new Float32Array(vertCount); // world distance s for zero-swim flow UVs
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
  const edgeAttr = new THREE.BufferAttribute(edgeAttrs, 2);
  edgeAttr.setUsage(THREE.DynamicDrawUsage);
  const sAttr = new THREE.BufferAttribute(sAttrs, 1);
  sAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('position', posAttr);
  geo.setAttribute('aEdge', edgeAttr);
  geo.setAttribute('aDistS', sAttr);
  geo.setIndex(indices);

  const waterUniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
      uSunColor: { value: new THREE.Color(0xfff1d6) },
      uSkyHorizon: { value: new THREE.Color(0x9dc2de) },
      uSkyZenith: { value: new THREE.Color(0x3b6fa8) },
      uDeepColor: { value: new THREE.Color(0x0b3640) },
      uShallowColor: { value: new THREE.Color(0x27736e) },
      uIceFactor: { value: 0.0 },
    },
  ]);

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    fog: true,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute vec2 aEdge;
      attribute float aDistS;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vEdge;
      varying float vDistS;
      #include <fog_pars_vertex>
      void main() {
        vEdge = aEdge;
        vDistS = aDistS;
        vec3 p = position;
        float swell = sin(aDistS * 0.14 - uTime * 2.2) * cos(p.x * 0.25 + uTime * 1.4) * 0.08 * aEdge.y;
        p.y += swell;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        vWorldPos = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uIceFactor;
      varying vec3 vWorldPos;
      varying vec2 vEdge;
      varying float vDistS;
      #include <fog_pars_fragment>

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float waterWaveHeight(vec2 uv) {
        float h = noise2(uv * 1.4 + vec2(0.0, uTime * 0.95)) * 0.52;
        h += noise2(uv * 3.1 + vec2(uTime * 0.28, -uTime * 1.35)) * 0.30;
        h += noise2(uv * 7.4 - vec2(uTime * 0.45, uTime * 1.9)) * 0.18;
        return h;
      }

      void main() {
        if (vEdge.y < 0.03) discard;

        vec2 flowUV = vec2(vWorldPos.x * 0.22, vDistS * 0.19);
        float eps = 0.08;
        float hC = waterWaveHeight(flowUV);
        float hX = waterWaveHeight(flowUV + vec2(eps, 0.0));
        float hZ = waterWaveHeight(flowUV + vec2(0.0, eps));
        vec3 N = normalize(vec3((hC - hX) * 0.48, 1.0, (hC - hZ) * 0.48));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float NoV = max(0.04, dot(N, V));
        float fresnel = pow(1.0 - NoV, 3.6);
        fresnel = clamp(0.08 + fresnel * 0.46, 0.08, 0.56);

        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 0.85 + 0.16, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, skyGrad) * 0.30;

        float edgeAbs = abs(vEdge.x);
        float depthFac = smoothstep(1.0, 0.25, edgeAbs);
        vec3 bodyCol = mix(uShallowColor, uDeepColor, depthFac);

        // Crisp sun specular sparkle path along waves
        vec3 H = normalize(uSunDir + V);
        float specSharp = pow(max(0.0, dot(N, H)), 180.0) * 1.15;
        float specBroad = pow(max(0.0, dot(N, H)), 32.0) * 0.10;

        // Subtle animated shoreline foam ripple near gravelly banks
        float foamNoise = noise2(vec2(vWorldPos.x * 0.72, vDistS * 0.52 + uTime * 0.7));
        float shoreFoam = smoothstep(0.84, 0.99, edgeAbs) * smoothstep(0.42, 0.78, foamNoise);

        vec3 col = mix(bodyCol, skyRefl, fresnel);
        col += uSunColor * (specSharp + specBroad);
        col = mix(col, vec3(0.82, 0.89, 0.92) * max(0.22, uSkyHorizon.g + 0.15), shoreFoam * 0.42);

        if (uIceFactor > 0.05) {
          float iceShelf = smoothstep(0.42, 0.94, edgeAbs + (foamNoise - 0.5) * 0.35);
          vec3 iceCol = mix(vec3(0.76, 0.85, 0.93), vec3(0.92, 0.96, 1.0), foamNoise);
          col = mix(col, iceCol, iceShelf * uIceFactor);
        }

        float alpha = clamp(vEdge.y * smoothstep(1.06, 0.82, edgeAbs), 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
        #include <fog_fragment>
      }
    `,
  });

  const waterMesh = new THREE.Mesh(geo, waterMat);
  waterMesh.frustumCulled = false;
  scene.add(waterMesh);

  // River Arch & Truss Crossing Bridges spanning parallel river channel
  const bridgeGroup = new THREE.Group();
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    color: 0x9ca3af,
    roughness: 0.85,
  });
  const bridgeSteelMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.78,
    roughness: 0.34,
  });

  function prepGeo(geo, x = 0, y = 0, z = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.translate(x, y, z);
    for (const k of Object.keys(g.attributes)) {
      if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    return g;
  }

  // Build merged river bridge geometry once (2 draw calls per bridge instead of 37 = saves 70 draw calls!)
  const bridgeConcreteParts = [prepGeo(new THREE.BoxGeometry(76, 1.0, 9.6), 0, 3.8, 0)];
  const bridgeSteelParts = [];
  for (const sz of [-4.2, 4.2]) {
    bridgeConcreteParts.push(prepGeo(new THREE.BoxGeometry(76, 1.0, 0.44), 0, 4.7, sz));
    for (let seg = -7; seg <= 7; seg++) {
      const px = seg * 4.5;
      const archY = 4.2 + Math.cos((seg / 7.5) * Math.PI * 0.5) * 8.2;
      const h = Math.max(0.6, archY - 4.0);
      bridgeSteelParts.push(prepGeo(new THREE.BoxGeometry(0.35, h, 0.35), px, 4.0 + h * 0.5, sz));
    }
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-35, 3.9, sz),
      new THREE.Vector3(-17, 10.4, sz),
      new THREE.Vector3(0, 12.6, sz),
      new THREE.Vector3(17, 10.4, sz),
      new THREE.Vector3(35, 3.9, sz),
    ]);
    bridgeSteelParts.push(prepGeo(new THREE.TubeGeometry(archCurve, 22, 0.32, 6, false)));
  }
  for (const ax of [-32.5, 32.5]) {
    bridgeConcreteParts.push(prepGeo(new THREE.BoxGeometry(4.8, 9.5, 10.2), ax, -0.5, 0));
  }
  const mergedBridgeConcreteGeo = mergeGeometries(bridgeConcreteParts, false);
  const mergedBridgeSteelGeo = mergeGeometries(bridgeSteelParts, false);

  const riverBridges = [];
  const BRIDGE_CYCLE = 2600;
  for (let i = 0; i < 2; i++) {
    const bg = new THREE.Group();
    const concreteMesh = new THREE.Mesh(mergedBridgeConcreteGeo, bridgeConcreteMat);
    concreteMesh.castShadow = true;
    concreteMesh.receiveShadow = true;
    const steelMesh = new THREE.Mesh(mergedBridgeSteelGeo, bridgeSteelMat);
    steelMesh.castShadow = true;
    bg.add(concreteMesh, steelMesh);
    bg.visible = false;
    scene.add(bg);
    riverBridges.push({ group: bg, sPos: 420 + i * (BRIDGE_CYCLE / 2) });
  }

  // Instanced Shoreline River Stones loaded from Poly Haven GLB (near-field budget: 28 insts vs 160 = -460k tris!)
  const ROCK_INST_COUNT = 28;
  let rockInstMesh = null;
  envLoader.load('./assets/models/env/boulder_01.glb', (gltf) => {
    let foundGeo = null;
    let foundMat = null;
    gltf.scene.traverse((o) => {
      if (o.isMesh && !foundGeo) {
        foundGeo = o.geometry;
        foundMat = o.material.clone();
      }
    });
    if (foundGeo && foundMat) {
      foundMat.color.setHex(0x88847d);
      foundMat.roughness = 0.9;
      foundMat.envMapIntensity = 0.48;
      rockInstMesh = new THREE.InstancedMesh(foundGeo, foundMat, ROCK_INST_COUNT);
      rockInstMesh.receiveShadow = true;
      rockInstMesh.castShadow = false;
      rockInstMesh.frustumCulled = false;
      scene.add(rockInstMesh);
    }
  });

  const rockDummy = new THREE.Object3D();

  function syncLighting(mode) {
    if (!mode) return;
    waterUniforms.uSunColor.value.setHex(mode.sunColor);
    waterUniforms.uSkyHorizon.value.setHex(mode.fogColor);
    waterUniforms.uSkyZenith.value.setHex(mode.hemiSky);
    const phi = THREE.MathUtils.degToRad(90 - Math.max(8, mode.elevation));
    const theta = THREE.MathUtils.degToRad(mode.azimuth);
    waterUniforms.uSunDir.value.setFromSphericalCoords(1, phi, theta).normalize();

    waterUniforms.uIceFactor.value = mode.isSnow ? 0.36 : 0.0;
    if (mode.isNightLight && !mode.isRain && mode.elevation < 0) {
      waterUniforms.uDeepColor.value.setHex(0x050e1c);
      waterUniforms.uShallowColor.value.setHex(0x10283d);
    } else if (mode.isSnow) {
      waterUniforms.uDeepColor.value.setHex(0x0c2134);
      waterUniforms.uShallowColor.value.setHex(0x2f5c73);
    } else if (mode.isRain) {
      waterUniforms.uDeepColor.value.setHex(0x11252e);
      waterUniforms.uShallowColor.value.setHex(0x23464b);
    } else {
      waterUniforms.uDeepColor.value.setHex(0x041b24);
      waterUniforms.uShallowColor.value.setHex(0x0e444a);
    }
  }

  function update(roadDistance, elapsedSec, lightingMode) {
    waterUniforms.uTime.value = elapsedSec;
    if (lightingMode) syncLighting(lightingMode);

    const posArr = posAttr.array;
    const edgeArr = edgeAttr.array;
    const sArr = sAttr.array;

    for (let i = 0; i < SLICE_COUNT; i++) {
      const z = START_Z - i * SLICE_STEP;
      const s = roadDistance - z;
      const f = getRoadFrameInto(_frame, roadDistance, z);
      const b = getHighwayBiomeAtDistanceInto(_biome, s);

      const pres = b.riverPresence;
      const halfW = b.riverHalfWidth * 1.12;
      const cx = f.x + b.riverCenterOffset;
      const wy = pres > 0.02 ? f.y + WATER_DEPTH : f.y - 26;

      const i6 = i * 6;
      const i4 = i * 4;
      const i2 = i * 2;

      posArr[i6] = cx - halfW;
      posArr[i6 + 1] = wy;
      posArr[i6 + 2] = z;

      posArr[i6 + 3] = cx + halfW;
      posArr[i6 + 4] = wy;
      posArr[i6 + 5] = z;

      edgeArr[i4] = -1.0;
      edgeArr[i4 + 1] = pres;
      edgeArr[i4 + 2] = 1.0;
      edgeArr[i4 + 3] = pres;

      sArr[i2] = s;
      sArr[i2 + 1] = s;
    }

    posAttr.needsUpdate = true;
    edgeAttr.needsUpdate = true;
    sAttr.needsUpdate = true;

    // Update river crossing arch bridges
    for (const br of riverBridges) {
      while (roadDistance - br.sPos > 220) {
        br.sPos += BRIDGE_CYCLE;
      }
      const bz = roadDistance - br.sPos;
      if (bz > -3200 && bz < 200) {
        const b = getHighwayBiomeAtDistanceInto(_biome, br.sPos);
        if (b.riverPresence > 0.45) {
          const f = getRoadFrameInto(_frame, roadDistance, bz);
          br.group.visible = true;
          br.group.position.set(f.x + b.riverCenterOffset, f.y + WATER_DEPTH + 1.2, bz);
          br.group.rotation.y = f.yaw * 0.45;
        } else {
          br.group.visible = false;
        }
      } else {
        br.group.visible = false;
      }
    }

    // Update instanced riverbank stones & mossy boulders (near camera <= 680m for tight triangle budget)
    if (rockInstMesh) {
      const step = 48;
      const baseS = Math.floor(roadDistance / step) * step;
      let rIdx = 0;
      for (let row = -2; row < 20 && rIdx < ROCK_INST_COUNT; row++) {
        const rs = baseS + row * step;
        const z = roadDistance - rs;
        if (z < -680 || z > 120) continue;
        const b = getHighwayBiomeAtDistanceInto(_biome, rs);
        if (b.riverPresence < 0.2) continue;

        const f = getRoadFrameInto(_frame, roadDistance, z);
        const side = (Math.floor(rs / step) & 1) === 0 ? -1 : 1;
        const jitter = Math.sin(rs * 0.13) * 2.2;
        const rx = f.x + b.riverCenterOffset + side * (b.riverHalfWidth * 0.96 + jitter);
        const ry = f.y + WATER_DEPTH + 0.15;
        const sc = (2.2 + 1.6 * Math.abs(Math.sin(rs * 0.07))) * Math.min(1, b.riverPresence * 1.4);

        rockDummy.position.set(rx, ry, z);
        rockDummy.rotation.set(0, rs * 0.41, 0);
        rockDummy.scale.set(sc, sc * 0.72, sc * 0.9);
        rockDummy.updateMatrix();
        rockInstMesh.setMatrixAt(rIdx++, rockDummy.matrix);
      }
      rockInstMesh.count = rIdx;
      rockInstMesh.instanceMatrix.needsUpdate = true;
    }
  }

  update(0, 0, null);

  return { update, syncLighting };
}
