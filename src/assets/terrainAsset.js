import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

const SLICE_COUNT = 82;
const SLICE_STEP = 40; // covers +300 to -2980m (360° mountain scenery in Garage)
const START_Z = 300;

// Non-uniform lateral offsets from road edge (14.4m out to 880m) for crisp roadside detail
const LATERAL_STEPS = [
  0, 4, 9, 16, 26, 40, 60, 88, 125, 175, 240, 320, 420, 550, 700, 880,
];

export function ridgedTerrainHeight(distFromRoad, s, sideSign) {
  if (distFromRoad <= 0.1) return -0.08;

  const hillRamp = Math.min(1, Math.pow(distFromRoad / 80, 1.3));
  const mountainRamp = Math.min(1, Math.pow(Math.max(0, distFromRoad - 55) / 220, 1.25));

  const xCoord = sideSign * (20 + distFromRoad);
  const r1 = 1.0 - Math.abs(Math.sin(xCoord * 0.0082 + 0.6) * Math.cos(s * 0.0038));
  const r2 = 1.0 - Math.abs(Math.sin(xCoord * 0.0185 + 1.5) * Math.sin(s * 0.0078 + 0.9));
  const r3 = 1.0 - Math.abs(Math.cos(xCoord * 0.041 + 2.1) * Math.cos(s * 0.015 + 1.4));

  const rolling = (Math.sin(xCoord * 0.025) * Math.cos(s * 0.011) * 0.5 + 0.5) * 14 * hillRamp;
  const ridgeBase = Math.pow(r1 * 0.65 + r2 * 0.35, 2.2) * 225 * mountainRamp;
  const crags = Math.pow(r3, 2.0) * 38 * mountainRamp;

  return rolling + ridgeBase + crags;
}

/**
 * Creates a continuous 3D curve-hugging valley & mountain terrain system.
 * Both left & right mountain valleys trace the 3D highway centerline with zero gaps.
 */
export function createTerrainAsset(scene, terrainTextures) {
  terrainTextures.map.repeat.set(1, 1);
  terrainTextures.normalMap.repeat.set(1, 1);

  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTextures.map,
    normalMap: terrainTextures.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  const cMeadow = new THREE.Color(0x3a5c28);
  const cAlpine = new THREE.Color(0x2d4624);
  const cGranite = new THREE.Color(0x5b5752);
  const cSnow = new THREE.Color(0xe8eef5);
  const tmpColor = new THREE.Color();

  const cols = LATERAL_STEPS.length;
  const rows = SLICE_COUNT + 1;

  function createSideRibbon(sideSign) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(rows * cols * 3);
    const col = new Float32Array(rows * cols * 3);
    const uv = new Float32Array(rows * cols * 2);
    const idx = [];

    for (let r = 0; r < SLICE_COUNT; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        if (sideSign > 0) {
          idx.push(a, b, d, b, e, d);
        } else {
          idx.push(a, d, b, b, d, e);
        }
      }
    }

    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);

    const mesh = new THREE.Mesh(geo, terrainMat);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { geo, pos, col, uv, sideSign };
  }

  const leftSide = createSideRibbon(-1);
  const rightSide = createSideRibbon(1);

  let frameSkip = 0;

  function updateSide(side, roadDistance, snapZ, isSnow) {
    const { pos, col, uv, sideSign } = side;

    for (let r = 0; r < rows; r++) {
      const z = START_Z + snapZ - r * SLICE_STEP;
      const s = roadDistance - z;
      const f = getRoadFrame(roadDistance, z);

      for (let c = 0; c < cols; c++) {
        const dist = LATERAL_STEPS[c];
        const lx = sideSign * (19.4 + dist);
        const h = ridgedTerrainHeight(dist, s, sideSign);
        const bankY = dist < 12 ? -sideSign * 19.0 * f.bank : 0;

        const vIdx = (r * cols + c) * 3;
        const uIdx = (r * cols + c) * 2;

        pos[vIdx] = f.x + lx;
        pos[vIdx + 1] = f.y + h + bankY;
        pos[vIdx + 2] = z;

        uv[uIdx] = dist / 24;
        uv[uIdx + 1] = s / 28;

        if (isSnow) {
          tmpColor.copy(h < 22 ? cMeadow : cGranite).lerp(cSnow, h < 12 ? 0.72 : 0.92);
        } else if (h < 18) {
          tmpColor.copy(cMeadow).lerp(cAlpine, (Math.max(0, h) / 18) * 0.55);
        } else if (h < 68) {
          tmpColor.copy(cAlpine).lerp(cGranite, (h - 18) / 50);
        } else if (h < 125) {
          tmpColor.copy(cGranite).lerp(cSnow, ((h - 68) / 57) * 0.35);
        } else {
          tmpColor.copy(cGranite).lerp(cSnow, Math.min(1, 0.35 + (h - 125) / 55));
        }

        col[vIdx] = tmpColor.r;
        col[vIdx + 1] = tmpColor.g;
        col[vIdx + 2] = tmpColor.b;
      }
    }

    side.geo.attributes.position.needsUpdate = true;
    side.geo.attributes.color.needsUpdate = true;
    side.geo.attributes.uv.needsUpdate = true;
    if (frameSkip % 12 === 0) {
      side.geo.computeVertexNormals();
    }
  }

  function update(roadDistance, isSnow = false) {
    const snapZ = roadDistance % SLICE_STEP;
    frameSkip++;
    updateSide(leftSide, roadDistance, snapZ, isSnow);
    updateSide(rightSide, roadDistance, snapZ, isSnow);
  }

  return { update };
}
