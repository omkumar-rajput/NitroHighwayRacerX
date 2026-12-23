import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import {
  getRoadFrameInto,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../core/roadSpline.js';
import { ridgedTerrainHeight } from '../core/terrainMath.js';
import { getHd4kBaseUrl } from '../core/assetLoader.js';
import { isStructurePlacementValid } from '../core/worldPlacement.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');
const envLoader = new GLTFLoader();
envLoader.setDRACOLoader(dracoLoader);

/**
 * Generates a realistic 4-legged tapered high-voltage steel lattice transmission tower
 * using merged BoxGeometry struts & cross-arms cleanly in a single InstancedMesh draw call.
 */
function buildLatticePylonGeometry() {
  const parts = [];
  const H = 28;
  const baseSpread = 2.6;
  const topSpread = 0.72;

  const pushBox = (w, h, d, x, y, z, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    if (rz) g.rotateZ(rz);
    g.translate(x, y, z);
    parts.push(g);
  };

  // 4 slanted corner legs + 4 deep concrete foundation pedestals (prevents floating!)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const dx = sx * (baseSpread - topSpread);
      const dz = sz * (baseSpread - topSpread);
      const len = Math.sqrt(H * H + dx * dx + dz * dz);
      const rx = -sz * 0.068;
      const rz = sx * 0.068;
      pushBox(0.28, len, 0.28, sx * (baseSpread + topSpread) * 0.5, H * 0.5, sz * (baseSpread + topSpread) * 0.5, rx, rz);
      pushBox(1.15, 6.4, 1.15, sx * baseSpread, -2.4, sz * baseSpread);
    }
  }

  // Horizontal ring girts + diagonal X-bracing on all 4 faces
  for (let tier = 0; tier < 5; tier++) {
    const t0 = tier / 5;
    const t1 = (tier + 1) / 5;
    const y0 = t0 * 22.5;
    const y1 = t1 * 22.5;
    const ym = (y0 + y1) * 0.5;
    const sp0 = baseSpread + (topSpread - baseSpread) * t0;
    const sp1 = baseSpread + (topSpread - baseSpread) * t1;
    const spm = (sp0 + sp1) * 0.5;
    const diagLen = Math.hypot(sp0 + sp1, y1 - y0);
    const diagAng = Math.atan2(sp0 + sp1, y1 - y0);
    pushBox(sp1 * 2, 0.18, 0.18, 0, y1, -sp1);
    pushBox(sp1 * 2, 0.18, 0.18, 0, y1, sp1);
    pushBox(0.18, 0.18, sp1 * 2, -sp1, y1, 0);
    pushBox(0.18, 0.18, sp1 * 2, sp1, y1, 0);
    // X-braces front/back & left/right
    pushBox(0.12, diagLen, 0.12, 0, ym, spm, 0, diagAng);
    pushBox(0.12, diagLen, 0.12, 0, ym, spm, 0, -diagAng);
    pushBox(0.12, diagLen, 0.12, 0, ym, -spm, 0, diagAng);
    pushBox(0.12, diagLen, 0.12, 0, ym, -spm, 0, -diagAng);
    pushBox(0.12, diagLen, 0.12, spm, ym, 0, diagAng, 0);
    pushBox(0.12, diagLen, 0.12, spm, ym, 0, -diagAng, 0);
    pushBox(0.12, diagLen, 0.12, -spm, ym, 0, diagAng, 0);
    pushBox(0.12, diagLen, 0.12, -spm, ym, 0, -diagAng, 0);
  }

  // Twin cross-arm truss assemblies + hanging ceramic insulator strings + peak ground wire mast
  pushBox(13.0, 0.34, 0.48, 0, 21.5, 0);
  pushBox(10.0, 0.30, 0.42, 0, 25.4, 0);
  pushBox(0.28, 4.4, 0.28, 0, 27.4, 0);
  for (const ix of [-5.8, -4.2, 4.2, 5.8]) {
    pushBox(0.26, 1.35, 0.26, ix, 20.65, 0);
  }
  for (const ix of [-4.4, 4.4]) {
    pushBox(0.24, 1.25, 0.24, ix, 24.6, 0);
  }

  // Merge non-indexed geometries cleanly
  let totalVerts = 0;
  const nonIndexed = parts.map((p) => {
    const ni = p.index ? p.toNonIndexed() : p;
    totalVerts += ni.attributes.position.count;
    return ni;
  });

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    const pArr = g.attributes.position.array;
    const nArr = g.attributes.normal.array;
    pos.set(pArr, offset * 3);
    norm.set(nArr, offset * 3);
    offset += g.attributes.position.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  return merged;
}

/**
 * Sculpted multi-octave craggy granite boulder geometry replacing low-poly dodecahedrons.
 */
function buildCraggyBoulderGeometry() {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const strata = Math.sin(x * 3.1 + y * 2.4) * Math.cos(z * 2.9 - x * 1.7) * 0.24;
    const chip = Math.sin(y * 7.2 + z * 5.8) * 0.1;
    const flatten = y < 0 ? 0.72 : 1.0;
    const r = 1.0 + strata + chip;
    pos.setXYZ(i, x * r, y * r * flatten, z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Advanced AAA Valley & Mountain World Dressing:
 * - Pitched-roof Alpine Mountain Chalets & Warm Night Windows
 * - Steel 4-Legged Lattice High-Voltage Transmission Towers
 * - Peak Aviation Beacon Towers
 * - Craggy Sculpted Granite Cliff Boulders & Scree
 * - Frothy Cliff Waterfalls, Distant Skyline & Active Mountain Landslides
 */
export function createMountainDecorAsset(scene, glowTexture) {
  // Per-frame scratch results for the road helpers (zero-alloc hot loops).
  const _frame = createRoadFrame();
  const _biome = createBiomeResult();
  const dummy = new THREE.Object3D();

  // 1. Multi-Part Alpine Timber Chalets & Stone Foundations (textured bark/siding + wide pitched eaves + chimney!)
  const hdBaseM = getHd4kBaseUrl();
  const mTexLoader = new THREE.TextureLoader();
  const woodDiff = mTexLoader.load(hdBaseM ? `${hdBaseM}/pbr/bark_brown_02/bark_brown_02_4k_diffuse.jpg` : './assets/pbr/bark_diff.jpg');
  woodDiff.wrapS = woodDiff.wrapT = THREE.RepeatWrapping;
  woodDiff.colorSpace = THREE.SRGBColorSpace;
  const VILLAGE_COUNT = 120;
  const chaletGeo = new THREE.BoxGeometry(3.2, 5.4, 3.6);
  const chaletMat = new THREE.MeshStandardMaterial({
    map: woodDiff,
    color: 0x8b6f55,
    emissive: 0xffb347,
    emissiveIntensity: 0.08,
    roughness: 0.86,
  });
  const chaletInst = new THREE.InstancedMesh(chaletGeo, chaletMat, VILLAGE_COUNT);
  chaletInst.castShadow = false;
  chaletInst.frustumCulled = false;
  scene.add(chaletInst);

  // Overhanging gabled alpine roof + chimney merged into one InstancedMesh!
  const roofCone = new THREE.ConeGeometry(3.1, 1.85, 4).toNonIndexed();
  roofCone.rotateY(Math.PI / 4);
  const chimney = new THREE.BoxGeometry(0.45, 1.6, 0.45).translate(0.9, 0.8, 0.4).toNonIndexed();
  const roofGeo = new THREE.BufferGeometry();
  const rPos = new Float32Array((roofCone.attributes.position.count + chimney.attributes.position.count) * 3);
  const rNor = new Float32Array((roofCone.attributes.normal.count + chimney.attributes.normal.count) * 3);
  rPos.set(roofCone.attributes.position.array, 0);
  rPos.set(chimney.attributes.position.array, roofCone.attributes.position.array.length);
  rNor.set(roofCone.attributes.normal.array, 0);
  rNor.set(chimney.attributes.normal.array, roofCone.attributes.normal.array.length);
  roofGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  roofGeo.setAttribute('normal', new THREE.BufferAttribute(rNor, 3));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x45261b, roughness: 0.85 });
  const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, VILLAGE_COUNT);
  roofInst.frustumCulled = false;
  scene.add(roofInst);

  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  const winInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.72, 2.9), winMat, VILLAGE_COUNT);
  winInst.frustumCulled = false;
  scene.add(winInst);

  const villages = [];
  const VILLAGE_SPAN = 2800;
  for (let i = 0; i < VILLAGE_COUNT; i++) {
    const sideSign = i % 2 === 0 ? -1 : 1;
    const distFromRoad = 44 + Math.random() * 145;
    const z = 180 - (i / VILLAGE_COUNT) * VILLAGE_SPAN;
    villages.push({
      sideSign,
      distFromRoad,
      z,
      yaw: Math.random() * Math.PI,
      scale: 0.9 + Math.random() * 1.05,
    });
  }

  // 2. Peak Aviation Towers with Blinking Red Beacons (2 InstancedMeshes instead of 28 draw calls!)
  const TOWER_COUNT = 14;
  const TOWER_SPAN = 2800;
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.82, roughness: 0.34 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const towerMastGeo = new THREE.CylinderGeometry(0.22, 0.72, 28, 8);
  towerMastGeo.translate(0, 14, 0);
  const towerMastInst = new THREE.InstancedMesh(towerMastGeo, towerMat, TOWER_COUNT);
  towerMastInst.frustumCulled = false;
  const towerStrobeInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.95, 8, 8), beaconMat, TOWER_COUNT);
  towerStrobeInst.frustumCulled = false;
  scene.add(towerMastInst, towerStrobeInst);
  const towers = [];
  for (let i = 0; i < TOWER_COUNT; i++) {
    towers.push({
      sideSign: i % 2 === 0 ? -1 : 1,
      distFromRoad: 175 + Math.random() * 165,
      z: -120 - i * (TOWER_SPAN / TOWER_COUNT),
    });
  }

  // 3. Detailed 4-Legged Steel Lattice Transmission Towers + Sagged Overhead Conductors
  const PYLON_CORRIDOR_COUNT = 10; // 10 pylons per side (left -1, right +1) with connected sagged cables
  const PYLON_SPACING = 320;
  const PYLON_SPAN = PYLON_CORRIDOR_COUNT * PYLON_SPACING;
  const pylonGeo = buildLatticePylonGeometry();
  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x8f98a2,
    metalness: 0.78,
    roughness: 0.42,
    envMapIntensity: 0.85,
  });
  const pylonInst = new THREE.InstancedMesh(pylonGeo, pylonMat, PYLON_CORRIDOR_COUNT * 2);
  pylonInst.castShadow = false;
  pylonInst.frustumCulled = false;
  scene.add(pylonInst);

  // Sagged catenary powerline ribbon segments connecting pylon cross-arms
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.88 });
  const wireGroup = new THREE.Group();
  scene.add(wireGroup);

  // Single merged dynamic catenary powerline mesh (1 draw call instead of 36 + zero per-frame allocations!)
  const WIRE_SEGS = 8;
  const WIRE_VERTS_PER_SPAN = (WIRE_SEGS + 1) * 2;
  const wireRibbons = [];
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    for (let p = 0; p < PYLON_CORRIDOR_COUNT - 1; p++) {
      for (const armX of [-4.8, 4.8]) {
        wireRibbons.push({ sideIdx, pIdx: p, armX, spanIdx: wireRibbons.length });
      }
    }
  }
  const wireTotalPos = new Float32Array(wireRibbons.length * WIRE_VERTS_PER_SPAN * 3);
  const wireIndices = [];
  for (let w = 0; w < wireRibbons.length; w++) {
    const vOff = w * WIRE_VERTS_PER_SPAN;
    for (let i = 0; i < WIRE_SEGS; i++) {
      const a = vOff + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      wireIndices.push(a, c, b, b, c, d);
    }
  }
  const mergedWireGeo = new THREE.BufferGeometry();
  const mergedWirePosAttr = new THREE.BufferAttribute(wireTotalPos, 3);
  mergedWirePosAttr.setUsage(THREE.DynamicDrawUsage);
  mergedWireGeo.setAttribute('position', mergedWirePosAttr);
  mergedWireGeo.setIndex(wireIndices);
  const mergedWireMesh = new THREE.Mesh(mergedWireGeo, wireMat);
  mergedWireMesh.frustumCulled = false;
  wireGroup.add(mergedWireMesh);
  const _sideSorted0 = new Array(PYLON_CORRIDOR_COUNT);
  const _sideSorted1 = new Array(PYLON_CORRIDOR_COUNT);

  const pylons = [];
  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const sideSign = sIdx === 0 ? -1 : 1;
    const baseDist = sideSign < 0 ? 58 : 66;
    for (let i = 0; i < PYLON_CORRIDOR_COUNT; i++) {
      pylons.push({
        sideIdx: sIdx,
        sideSign,
        order: i,
        distFromRoad: baseDist,
        z: 180 - i * PYLON_SPACING,
        wx: 0,
        wy: 0,
      });
    }
  }

  // 4. Sculpted Craggy Cliff Outcrops & Boulders (compact polycount budget — replaces 390k tris of far boulders!)
  const ROCK_COUNT = 48;
  const ROCK_SPAN = 2200;
  const craggyGeo = buildCraggyBoulderGeometry();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x635d55,
    roughness: 0.94,
    metalness: 0.03,
  });
  let rockInst = new THREE.InstancedMesh(craggyGeo, rockMat, ROCK_COUNT);
  rockInst.castShadow = false;
  rockInst.receiveShadow = true;
  rockInst.frustumCulled = false;
  scene.add(rockInst);

  if (hdBaseM) {
    envLoader.load(`${hdBaseM}/lods/rock_07_lod0.glb`, (gltf) => {
      let g = null;
      let m = null;
      gltf.scene.traverse((o) => {
        if (o.isMesh && !g) {
          g = o.geometry;
          m = o.material.clone();
        }
      });
      if (g && m) {
        scene.remove(rockInst);
        rockInst = new THREE.InstancedMesh(g, m, ROCK_COUNT);
        rockInst.castShadow = false;
        rockInst.receiveShadow = true;
        rockInst.frustumCulled = false;
        scene.add(rockInst);
      }
    });
  }

  const rocks = [];
  for (let i = 0; i < ROCK_COUNT; i++) {
    rocks.push({
      sideSign: i % 2 === 0 ? -1 : 1,
      distFromRoad: 7.5 + Math.random() * 34,
      z: 200 - (i / ROCK_COUNT) * ROCK_SPAN,
      sx: 0.85 + Math.random() * 0.9,
      sy: 0.72 + Math.random() * 0.68,
      sz: 0.85 + Math.random() * 0.9,
      rx: (Math.random() - 0.5) * 0.2,
      ry: Math.random() * Math.PI * 2,
    });
  }

  // 5. Distant Valley Skyline Silhouettes (only prominent in Open Valley & Viaduct biomes!)
  const SKYLINE_COUNT = 42;
  const SKYLINE_SPAN = 3400;
  const skylineGeo = new THREE.BoxGeometry(11, 1, 11);
  const skylineMat = new THREE.MeshStandardMaterial({
    color: 0x262f3d,
    emissive: 0xffd180,
    emissiveIntensity: 0.04,
    roughness: 0.72,
    metalness: 0.28,
  });
  const skylineInst = new THREE.InstancedMesh(skylineGeo, skylineMat, SKYLINE_COUNT);
  skylineInst.frustumCulled = false;
  scene.add(skylineInst);

  const skylines = [];
  for (let i = 0; i < SKYLINE_COUNT; i++) {
    skylines.push({
      sideSign: i % 3 === 0 ? -1 : 1,
      distFromRoad: 235 + Math.random() * 270,
      z: 100 - (i / SKYLINE_COUNT) * SKYLINE_SPAN,
      height: 18 + Math.random() * 62,
      width: 0.8 + Math.random() * 1.4,
    });
  }

  // 6. Animated Flowing Cliff Waterfalls + Spray Mist (custom GLSL whitewater cascade)
  const FALL_COUNT = 6;
  const FALL_SPAN = 2800;
  const fallUniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { uTime: { value: 0 }, uSnowTint: { value: 0 } },
  ]);
  const fallMat = new THREE.ShaderMaterial({
    uniforms: fallUniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSnowTint;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        float xMid = abs(vUv.x - 0.5) * 2.0;
        float edgeFade = 1.0 - smoothstep(0.45, 1.0, xMid);
        float s1 = sin(vUv.x * 26.0 + sin(vUv.y * 8.0 + uTime * 3.5) * 1.6) * 0.5 + 0.5;
        float s2 = sin(vUv.y * 32.0 + uTime * 9.5 + vUv.x * 14.0) * 0.5 + 0.5;
        float s3 = cos(vUv.y * 15.0 + uTime * 6.2 - vUv.x * 9.0) * 0.5 + 0.5;
        float stream = s1 * 0.45 + s2 * 0.35 + s3 * 0.2;
        float foam = smoothstep(0.32, 0.85, stream);
        float bottomSpray = smoothstep(0.24, 0.0, vUv.y);
        float topFade = smoothstep(1.0, 0.86, vUv.y);
        vec3 waterCol = mix(vec3(0.28, 0.44, 0.52), vec3(0.76, 0.85, 0.90), clamp(foam * 0.72 + bottomSpray * 0.5, 0.0, 0.82));
        waterCol *= mix(1.0, 0.82, uSnowTint);
        float alpha = edgeFade * topFade * clamp(0.18 + foam * 0.34 + bottomSpray * 0.22, 0.0, 0.52);
        gl_FragColor = vec4(waterCol, alpha);
        #include <fog_fragment>
      }
    `,
  });
  const waterfalls = [];
  for (let i = 0; i < FALL_COUNT; i++) {
    const sideSign = i % 2 === 0 ? 1 : -1;
    const wfGroup = new THREE.Group();
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 42), fallMat);
    wfGroup.add(fall);
    if (glowTexture) {
      const mist = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xc8dce8,
          transparent: true,
          opacity: 0.26,
          depthWrite: false,
        })
      );
      mist.scale.set(14, 10, 1);
      mist.position.y = -20;
      wfGroup.add(mist);
    }
    wfGroup.userData = {
      sideSign,
      distFromRoad: 78 + Math.random() * 44,
      z: -240 - i * (FALL_SPAN / FALL_COUNT),
    };
    scene.add(wfGroup);
    waterfalls.push(wfGroup);
  }

  // 7. Live Random Landslides & Rockslides
  const BOULDER_COUNT = 22;
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x6b645c,
    roughness: 0.92,
  });
  const boulders = [];

  for (let i = 0; i < BOULDER_COUNT; i++) {
    const mesh = new THREE.Mesh(craggyGeo, boulderMat);
    const scale = 1.0 + Math.random() * 1.45;
    mesh.scale.set(scale * 1.15, scale * 0.9, scale);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);

    let dust = null;
    if (glowTexture) {
      dust = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0x7b7164,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      dust.visible = false;
      scene.add(dust);
    }

    boulders.push({
      mesh,
      dust,
      active: false,
      sideSign: i % 2 === 0 ? -1 : 1,
      distFromRoad: 65,
      z: -600,
      yOffset: 0,
      velDown: 0,
      velIn: 0,
      rotSpeedX: (Math.random() - 0.5) * 6,
      rotSpeedZ: (Math.random() - 0.5) * 6,
      scale,
      settledTimer: 0,
    });
  }

  envLoader.load(hdBaseM ? `${hdBaseM}/lods/rock_09_lod0.glb` : './assets/models/env/boulder_01.glb', (gltf) => {
    let bGeo = null;
    let bMat = null;
    gltf.scene.traverse((o) => {
      if (o.isMesh && !bGeo) {
        bGeo = o.geometry;
        bMat = o.material;
      }
    });
    if (bGeo && bMat) {
      for (const b of boulders) {
        b.mesh.geometry = bGeo;
        b.mesh.material = bMat;
        b.mesh.scale.set(b.scale * 1.4, b.scale * 1.15, b.scale * 1.35);
      }
    }
  });

  let landslideCooldown = 2.5;
  let timeAcc = 0;

  function triggerLandslide() {
    const sideSign = Math.random() < 0.5 ? -1 : 1;
    const baseZ = -320 - Math.random() * 380;
    let spawned = 0;

    for (const b of boulders) {
      if (b.active) continue;
      b.active = true;
      b.sideSign = sideSign;
      b.distFromRoad = 55 + Math.random() * 55;
      b.z = baseZ + (Math.random() - 0.5) * 28;
      b.yOffset = 8 + Math.random() * 12;
      b.velDown = 0;
      b.velIn = 14 + Math.random() * 16;
      b.settledTimer = 0;
      b.mesh.visible = true;
      if (b.dust) {
        b.dust.visible = true;
        b.dust.material.opacity = 0.55;
      }

      spawned++;
      if (spawned >= 6) break;
    }

    return spawned > 0;
  }

  function update(roadDistance, worldAdvance, dt, isNightLight, isSnow) {
    timeAcc += dt;
    const beaconBlink = Math.sin(timeAcc * 5.2) > 0;

    const nightBoost = isNightLight ? 1.0 : 0.08;
    chaletMat.emissiveIntensity = isNightLight ? 0.65 : 0.04;
    skylineMat.emissiveIntensity = isNightLight ? 0.42 : 0.02;
    roofMat.color.setHex(isSnow ? 0xdbeafe : 0x452b1f);
    winInst.visible = isNightLight;
    beaconMat.color.setHex(beaconBlink ? 0xff2222 : 0x550000);
    boulderMat.color.setHex(isSnow ? 0x94a3b8 : 0x6b645c);
    rockMat.color.setHex(isSnow ? 0x94a3b8 : 0x5c5852);

    // 1. Multi-part Alpine Timber Chalets (authoritative worldPlacement clearance + 5.5m sunken retaining foundation!)
    let vIdx = 0;
    for (let i = 0; i < VILLAGE_COUNT; i++) {
      const v = villages[i];
      v.z += worldAdvance;
      if (v.z > 280) v.z -= VILLAGE_SPAN;

      const s = roadDistance - v.z;
      const check = isStructurePlacementValid(v.distFromRoad, s, v.sideSign, 8, 16, 4.0);
      if (!check.ok) continue;
      const lx = v.sideSign * (19.55 + v.distFromRoad);
      const minH = check.fp.hMin;
      const f = getRoadFrameInto(_frame, roadDistance, v.z);

      // Foundation box is 5.2m tall centered at minH - 1.3 * scale -> extends -3.9*scale below turf!
      dummy.position.set(f.x + lx, f.y + minH - 1.3 * v.scale, v.z);
      dummy.rotation.set(0, v.yaw + f.yaw, 0);
      dummy.scale.setScalar(v.scale);
      dummy.updateMatrix();
      chaletInst.setMatrixAt(vIdx, dummy.matrix);

      dummy.position.set(f.x + lx, f.y + minH + 1.9 * v.scale, v.z);
      dummy.updateMatrix();
      roofInst.setMatrixAt(vIdx, dummy.matrix);

      if (isNightLight) {
        dummy.position.set(f.x + lx, f.y + minH + 0.72 * v.scale, v.z);
        dummy.updateMatrix();
        winInst.setMatrixAt(vIdx, dummy.matrix);
      }
      vIdx++;
    }
    chaletInst.count = vIdx;
    roofInst.count = vIdx;
    winInst.count = isNightLight ? vIdx : 0;
    chaletInst.instanceMatrix.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    if (isNightLight) winInst.instanceMatrix.needsUpdate = true;

    // 2. Peak Aviation Towers (2 InstancedMeshes)
    const showStrobes = beaconBlink || nightBoost > 0.5;
    towerStrobeInst.visible = showStrobes;
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      t.z += worldAdvance;
      if (t.z > 280) t.z -= TOWER_SPAN;
      const s = roadDistance - t.z;
      const f = getRoadFrameInto(_frame, roadDistance, t.z);
      const terrainH = ridgedTerrainHeight(t.distFromRoad, s, t.sideSign);
      const tx = f.x + t.sideSign * (19.4 + t.distFromRoad);
      const ty = f.y + terrainH - 2.2;
      dummy.position.set(tx, ty, t.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      towerMastInst.setMatrixAt(i, dummy.matrix);
      if (showStrobes) {
        dummy.position.set(tx, ty + 28.5, t.z);
        dummy.updateMatrix();
        towerStrobeInst.setMatrixAt(i, dummy.matrix);
      }
    }
    towerMastInst.instanceMatrix.needsUpdate = true;
    if (showStrobes) towerStrobeInst.instanceMatrix.needsUpdate = true;

    // 3. 4-Legged Lattice Pylons + Catenary Conductor Cables
    for (let i = 0; i < pylons.length; i++) {
      const p = pylons[i];
      p.z += worldAdvance;
      if (p.z > 260) p.z -= PYLON_SPAN;
      const s = roadDistance - p.z;
      const f = getRoadFrameInto(_frame, roadDistance, p.z);
      const bio = getHighwayBiomeAtDistanceInto(_biome, s);
      let pylonDist = p.distFromRoad;
      if (bio.riverPresence > 0.12 && Math.sign(bio.riverCenterOffset) === p.sideSign) {
        const riverOuter = Math.abs(bio.riverCenterOffset) + bio.riverHalfWidth - 19.4 + 14;
        if (pylonDist < riverOuter) pylonDist = Math.max(pylonDist, riverOuter);
      }
      const th = ridgedTerrainHeight(pylonDist, s, p.sideSign);
      p.wx = f.x + p.sideSign * (19.4 + pylonDist);
      p.wy = f.y + th - 2.4;
      p.yaw = f.yaw;
      dummy.position.set(p.wx, p.wy, p.z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pylonInst.setMatrixAt(i, dummy.matrix);
    }
    pylonInst.instanceMatrix.needsUpdate = true;

    // Zero-alloc pre-sorted side lists driving ONE merged power-line mesh (saves 35 draw calls + 36 GC allocs/frame!)
    for (let i = 0; i < PYLON_CORRIDOR_COUNT; i++) {
      _sideSorted0[i] = pylons[i];
      _sideSorted1[i] = pylons[PYLON_CORRIDOR_COUNT + i];
    }
    _sideSorted0.sort((p1, p2) => p2.z - p1.z);
    _sideSorted1.sort((p1, p2) => p2.z - p1.z);
    const arr = mergedWirePosAttr.array;
    for (const wr of wireRibbons) {
      const sideList = wr.sideIdx === 0 ? _sideSorted0 : _sideSorted1;
      const a = sideList[wr.pIdx];
      const b = sideList[wr.pIdx + 1];
      const baseFloat = wr.spanIdx * WIRE_VERTS_PER_SPAN * 3;
      if (!a || !b || Math.abs(a.z - b.z) > PYLON_SPACING * 1.45) {
        arr.fill(0, baseFloat, baseFloat + WIRE_VERTS_PER_SPAN * 3);
        continue;
      }
      const cosA = Math.cos(a.yaw || 0);
      const cosB = Math.cos(b.yaw || 0);
      const ax = a.wx + wr.armX * cosA;
      const ay = a.wy + 21.4;
      const az = a.z;
      const bx = b.wx + wr.armX * cosB;
      const by = b.wy + 21.4;
      const bz = b.z;
      for (let k = 0; k <= WIRE_SEGS; k++) {
        const u = k / WIRE_SEGS;
        const sag = Math.sin(u * Math.PI) * 5.2;
        const wx = ax + (bx - ax) * u;
        const wy = ay + (by - ay) * u - sag;
        const wz = az + (bz - az) * u;
        const idx6 = baseFloat + k * 6;
        arr[idx6] = wx - 0.045;
        arr[idx6 + 1] = wy;
        arr[idx6 + 2] = wz;
        arr[idx6 + 3] = wx + 0.045;
        arr[idx6 + 4] = wy;
        arr[idx6 + 5] = wz;
      }
    }
    mergedWirePosAttr.needsUpdate = true;

    // 4. Photogrammetry Cliff Outcrops & Boulders (skip river water & viaduct open drop)
    let rkIdx = 0;
    for (let i = 0; i < ROCK_COUNT; i++) {
      const r = rocks[i];
      r.z += worldAdvance;
      if (r.z > 240) r.z -= ROCK_SPAN;
      const s = roadDistance - r.z;
      const bio = getHighwayBiomeAtDistanceInto(_biome, s);
      const lx = r.sideSign * (19.5 + r.distFromRoad);
      if (bio.riverPresence > 0.25 && Math.sign(bio.riverCenterOffset) === r.sideSign) {
        if (Math.abs(lx - bio.riverCenterOffset) < bio.riverHalfWidth + 4) continue;
      }
      if (bio.viaductWeight > 0.45 && r.distFromRoad < 32) continue;

      const f = getRoadFrameInto(_frame, roadDistance, r.z);
      const th = ridgedTerrainHeight(r.distFromRoad, s, r.sideSign);
      const th2 = ridgedTerrainHeight(Math.max(3, r.distFromRoad - 5), s, r.sideSign);
      dummy.position.set(f.x + lx, f.y + Math.min(th, th2) - r.sy * 0.72, r.z);
      dummy.rotation.set(r.rx, r.ry, r.sideSign * -0.18);
      dummy.scale.set(r.sx, r.sy, r.sz);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rkIdx++, dummy.matrix);
    }
    rockInst.count = rkIdx;
    rockInst.instanceMatrix.needsUpdate = true;

    // 5. Distant Skyline Silhouettes (Valley & Viaduct Horizons)
    let skIdx = 0;
    for (let i = 0; i < SKYLINE_COUNT; i++) {
      const sk = skylines[i];
      sk.z += worldAdvance * 0.72;
      if (sk.z > 280) sk.z -= SKYLINE_SPAN;
      const s = roadDistance - sk.z;
      const bio = getHighwayBiomeAtDistanceInto(_biome, s);
      if (bio.valleyWeight + bio.viaductWeight < 0.22) continue;

      const f = getRoadFrameInto(_frame, roadDistance, sk.z);
      const th = ridgedTerrainHeight(sk.distFromRoad, s, sk.sideSign) * 0.32;
      dummy.position.set(f.x + sk.sideSign * (24 + sk.distFromRoad), f.y + th + sk.height * 0.35, sk.z);
      dummy.rotation.set(0, f.yaw, 0);
      dummy.scale.set(sk.width, sk.height, sk.width);
      dummy.updateMatrix();
      skylineInst.setMatrixAt(skIdx++, dummy.matrix);
    }
    skylineInst.count = skIdx;
    skylineInst.instanceMatrix.needsUpdate = true;

    // 6. Animated GLSL Cliff Waterfalls
    fallUniforms.uTime.value = timeAcc;
    fallUniforms.uSnowTint.value = isSnow ? 1.0 : 0.0;
    for (const wf of waterfalls) {
      wf.userData.z += worldAdvance;
      if (wf.userData.z > 280) wf.userData.z -= FALL_SPAN;
      const z = wf.userData.z;
      const s = roadDistance - z;
      const bio = getHighwayBiomeAtDistanceInto(_biome, s);
      // Only show cliff waterfalls recessed along genuine steep canyon faces (never bright white streaks over grass!)
      if (bio.canyonWeight < 0.35 || bio.valleyWeight > 0.5) {
        wf.visible = false;
        continue;
      }
      wf.visible = true;
      const f = getRoadFrameInto(_frame, roadDistance, z);
      const terrainH = ridgedTerrainHeight(wf.userData.distFromRoad * 0.55, s, wf.userData.sideSign);
      wf.position.set(
        f.x + wf.userData.sideSign * (19.4 + wf.userData.distFromRoad),
        f.y + terrainH + 22,
        z
      );
      wf.rotation.y = f.yaw - wf.userData.sideSign * 0.7;
      wf.rotation.z = wf.userData.sideSign * 0.35;
    }

    // 7. Periodic Landslides & Rockslides
    landslideCooldown -= dt;
    let rockslideTriggered = false;
    if (landslideCooldown <= 0) {
      landslideCooldown = 5.5 + Math.random() * 5.0;
      rockslideTriggered = triggerLandslide();
    }

    for (const b of boulders) {
      if (!b.active) continue;
      b.z += worldAdvance;
      if (b.z > 160) {
        b.active = false;
        b.mesh.visible = false;
        if (b.dust) b.dust.visible = false;
        continue;
      }

      const s = roadDistance - b.z;
      const f = getRoadFrameInto(_frame, roadDistance, b.z);

      if (b.distFromRoad > 2.2) {
        b.distFromRoad = Math.max(2.2, b.distFromRoad - b.velIn * dt);
        b.velDown += 24 * dt;
        b.yOffset -= b.velDown * dt;
        if (b.yOffset < 0) {
          b.yOffset = 0;
          b.velDown = -b.velDown * 0.42;
        }
        b.mesh.rotation.x += b.rotSpeedX * dt;
        b.mesh.rotation.z += b.rotSpeedZ * dt;
      } else {
        b.settledTimer += dt;
        b.yOffset = 0;
      }

      const terrainH = ridgedTerrainHeight(b.distFromRoad, s, b.sideSign);
      const bx = f.x + b.sideSign * (19.4 + b.distFromRoad);
      const by = f.y + Math.max(0.2, terrainH) + b.yOffset + b.scale * 0.45;
      b.mesh.position.set(bx, by, b.z);

      if (b.dust) {
        const dustAlpha = b.distFromRoad > 2.4 ? 0.45 : Math.max(0, 0.45 - b.settledTimer * 0.28);
        b.dust.position.set(bx, by + 1.8, b.z);
        const dScale = 5.5 + (65 - b.distFromRoad) * 0.08;
        b.dust.scale.set(dScale, dScale, 1);
        b.dust.material.opacity = dustAlpha;
      }
    }

    return { rockslideTriggered };
  }

  return { update };
}
