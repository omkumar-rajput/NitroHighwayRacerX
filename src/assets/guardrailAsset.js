import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

/**
 * Curve-aligned galvanized steel W-beam highway guardrails with I-beam posts,
 * offset spacer blocks, and retroreflective orange tabs.
 */
export function createGuardrailAsset(scene) {
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xa1aab5,
    metalness: 0.82,
    roughness: 0.28,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.78,
    roughness: 0.36,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });

  const SEG_LEN = 20;
  const SEG_COUNT = 150;
  const TOTAL_SPAN = SEG_LEN * SEG_COUNT;

  const upperRibGeo = new THREE.BoxGeometry(0.14, 0.15, SEG_LEN + 0.35);
  const lowerRibGeo = new THREE.BoxGeometry(0.14, 0.15, SEG_LEN + 0.35);
  const postGeo = new THREE.BoxGeometry(0.18, 1.0, 0.18);
  const spacerGeo = new THREE.BoxGeometry(0.22, 0.28, 0.22);
  const reflectorGeo = new THREE.BoxGeometry(0.08, 0.12, 0.22);

  const segments = [];

  for (let i = 0; i < SEG_COUNT; i++) {
    const z = 48 - i * SEG_LEN;
    for (const side of [-14.7, 14.7]) {
      const group = new THREE.Group();
      const inward = side < 0 ? 1 : -1;

      const topRail = new THREE.Mesh(upperRibGeo, steelMat);
      topRail.position.set(inward * 0.16, 0.82, 0);
      topRail.receiveShadow = true;
      group.add(topRail);

      const botRail = new THREE.Mesh(lowerRibGeo, steelMat);
      botRail.position.set(inward * 0.16, 0.62, 0);
      botRail.receiveShadow = true;
      group.add(botRail);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(0, 0.5, 0);
      group.add(post);

      const spacer = new THREE.Mesh(spacerGeo, postMat);
      spacer.position.set(inward * 0.08, 0.72, 0);
      group.add(spacer);

      const refl = new THREE.Mesh(reflectorGeo, reflectorMat);
      refl.position.set(inward * 0.24, 0.88, 0);
      group.add(refl);

      group.userData = { side, z };
      scene.add(group);
      segments.push(group);
    }
  }

  function update(roadDistance, worldAdvance) {
    for (const seg of segments) {
      seg.userData.z += worldAdvance;
      if (seg.userData.z > 60) {
        seg.userData.z -= TOTAL_SPAN;
      }
      const f = getRoadFrame(roadDistance, seg.userData.z);
      seg.position.set(f.x + seg.userData.side, f.y - seg.userData.side * f.bank, seg.userData.z);
      seg.rotation.set(f.pitch, f.yaw, -f.bank);
    }
  }

  return { update };
}
