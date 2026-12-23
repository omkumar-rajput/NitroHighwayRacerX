import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getRoadFrameInto, createRoadFrame } from '../core/roadSpline.js';

function normalizeForMerge(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

/**
 * Builds a sleek modern galvanized highway cobra-head pole + curved arm + beveled LED housing
 * facing inward along +X (mirror/rotate 180° for the opposite side of the carriageway).
 * Zero Victorian brackets, zero flat blue L-boxes, single merged InstancedMesh!
 */
function buildHighwayPoleGeometry() {
  const parts = [];

  // Tapered octagonal galvanized mast shaft (0.8m plinth -> 9.6m collar)
  const shaft = new THREE.CylinderGeometry(0.105, 0.195, 9.2, 8);
  shaft.translate(0, 5.2, 0);
  parts.push(normalizeForMerge(shaft));

  // Decorative collar flange near base & top mast cap
  const baseFlange = new THREE.CylinderGeometry(0.28, 0.30, 0.14, 8);
  baseFlange.translate(0, 0.88, 0);
  parts.push(normalizeForMerge(baseFlange));

  const topCap = new THREE.CylinderGeometry(0.115, 0.13, 0.18, 8);
  topCap.translate(0, 9.85, 0);
  parts.push(normalizeForMerge(topCap));

  // Smooth sweeping cantilevered arm arching out over the shoulder/outer lane
  const armCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.0, 9.55, 0),
    new THREE.Vector3(1.15, 10.65, 0),
    new THREE.Vector3(3.85, 10.82, 0)
  );
  const arm = new THREE.TubeGeometry(armCurve, 10, 0.072, 6, false);
  parts.push(normalizeForMerge(arm));

  // Sleek tapered cobra-head LED luminaire body with stepped rear heatsink collar
  const neck = new THREE.BoxGeometry(0.46, 0.16, 0.28);
  neck.translate(3.82, 10.82, 0);
  parts.push(normalizeForMerge(neck));

  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.0, 0.0);
  bodyShape.lineTo(1.22, -0.02);
  bodyShape.quadraticCurveTo(1.36, 0.02, 1.32, 0.13);
  bodyShape.quadraticCurveTo(1.0, 0.24, 0.18, 0.22);
  bodyShape.lineTo(0.0, 0.14);
  bodyShape.closePath();

  const head = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
    curveSegments: 6,
  });
  head.translate(3.92, 10.72, -0.24);
  parts.push(normalizeForMerge(head));

  return mergeGeometries(parts, false);
}

/**
 * Curve-aligned modern galvanized highway cobra-head LED streetlights.
 * Only 3 draw calls total (concrete plinths, steel pole+arm+head, LED lenses)
 * plus 4 pooled dynamic road light pools for dark/rain conditions.
 */
export function createStreetlightAsset(scene, concretePBR) {
  const _frame = createRoadFrame();

  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3ad,
    metalness: 0.72,
    roughness: 0.42,
    envMapIntensity: 0.85,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    map: concretePBR.map,
    normalMap: concretePBR.normalMap,
    color: 0xbac0c8,
    roughness: 0.88,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8ed,
    emissive: 0xffdca8,
    emissiveIntensity: 0.18,
    roughness: 0.16,
  });

  const POLE_SPACING = 110;
  const PAIR_COUNT = 28;
  const TOTAL_POLE_COUNT = PAIR_COUNT * 2;
  const TOTAL_SPAN = POLE_SPACING * PAIR_COUNT;
  const poles = [];

  const plinthGeo = new THREE.CylinderGeometry(0.36, 0.44, 0.92, 8);
  plinthGeo.translate(0, 0.36, 0);
  const plinthInst = new THREE.InstancedMesh(plinthGeo, baseMat, TOTAL_POLE_COUNT);

  const poleGeo = buildHighwayPoleGeometry();
  const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, TOTAL_POLE_COUNT);
  poleInst.castShadow = true;
  poleInst.receiveShadow = true;

  const bulbGeo = new THREE.BoxGeometry(0.92, 0.055, 0.34);
  bulbGeo.translate(4.56, 10.69, 0);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, TOTAL_POLE_COUNT);

  for (const inst of [plinthInst, poleInst, bulbInst]) {
    inst.frustumCulled = false;
    scene.add(inst);
  }

  for (let i = 0; i < PAIR_COUNT; i++) {
    const z = -i * POLE_SPACING;
    for (const side of [-21.6, 21.6]) {
      poles.push({
        side,
        inward: side < 0 ? 1 : -1,
        z,
        whooshed: false,
        x: side,
        y: 0,
      });
    }
  }

  const dummy = new THREE.Object3D();

  const poolLights = [];
  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xffcf87, 0, 72, 1.45);
    scene.add(pl);
    poolLights.push(pl);
  }

  function update(roadDistance, worldAdvance, speedRatio, sound, isDarkOrRain) {
    for (let idx = 0; idx < poles.length; idx++) {
      const pole = poles[idx];
      pole.z += worldAdvance;
      if (!pole.whooshed && pole.z > 0) {
        pole.whooshed = true;
        sound.playRoadsideWhoosh(pole.side < 0 ? -0.75 : 0.75, speedRatio * 0.8);
      }
      if (pole.z > 280) {
        pole.z -= TOTAL_SPAN;
        pole.whooshed = false;
      }
      const f = getRoadFrameInto(_frame, roadDistance, pole.z);
      pole.x = f.x + pole.side;
      pole.y = f.y;

      dummy.position.set(pole.x, pole.y - 0.12, pole.z);
      // Left side (inward=+1) points arm along +X; right side rotates 180° around Y to point along -X
      dummy.rotation.set(0, f.yaw + (pole.inward > 0 ? 0 : Math.PI), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();

      plinthInst.setMatrixAt(idx, dummy.matrix);
      poleInst.setMatrixAt(idx, dummy.matrix);
      bulbInst.setMatrixAt(idx, dummy.matrix);
    }

    plinthInst.instanceMatrix.needsUpdate = true;
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;

    const intensity = isDarkOrRain ? 210 : 0;
    let assigned = 0;
    for (const pole of poles) {
      if (assigned >= poolLights.length) break;
      if (pole.z <= 20 && pole.z > -380) {
        poolLights[assigned].position.set(pole.x + pole.inward * 4.5, pole.y + 10.2, pole.z);
        poolLights[assigned].intensity = intensity;
        assigned++;
      }
    }
    for (let i = assigned; i < poolLights.length; i++) {
      poolLights[i].intensity = 0;
    }
  }

  return { lampBulbMat, update };
}
