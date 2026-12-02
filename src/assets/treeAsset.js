import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

/**
 * Full-detailed roadside vegetation system with textured furrowed bark,
 * angled branches, multi-cluster broadleaf oaks, tiered conifers, and shrubs.
 * Placed cleanly in the flat meadow corridor (x = ±19..±34) so every trunk sits on y = 0.
 */
export function createTreeAsset(scene, barkPBR) {
  const trunkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    normalMap: barkPBR.normalMap,
    roughness: 0.92,
  });

  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x264419, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x335721, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x3e6628, roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: 0x1e3814, roughness: 0.88 }),
  ];

  const leafGeo = new THREE.IcosahedronGeometry(1.0, 2);

  function buildBroadleafTree() {
    const group = new THREE.Group();
    const h = 4.2 + Math.random() * 2.4;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.44, h, 10), trunkMat);
    trunk.position.y = h / 2;
    trunk.castShadow = true;
    group.add(trunk);

    // 3 angled branches + 9 dense organic canopy clusters
    for (let b = 0; b < 3; b++) {
      const ang = (b * Math.PI * 2) / 3;
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.15, 2.2, 7), trunkMat);
      branch.position.set(Math.cos(ang) * 0.65, h * 0.78, Math.sin(ang) * 0.65);
      branch.rotation.z = -Math.cos(ang) * 0.55;
      branch.rotation.x = Math.sin(ang) * 0.55;
      group.add(branch);
    }

    for (let c = 0; c < 9; c++) {
      const fMat = foliageMats[c % foliageMats.length];
      const r = 1.2 + Math.random() * 0.95;
      const crown = new THREE.Mesh(leafGeo, fMat);
      crown.scale.set(r * 1.18, r * 0.82, r * 1.18);
      crown.position.set(
        (Math.random() - 0.5) * 2.4,
        h + 0.3 + (c % 3) * 0.85,
        (Math.random() - 0.5) * 2.4
      );
      crown.castShadow = true;
      crown.receiveShadow = true;
      group.add(crown);
    }
    return group;
  }

  function buildConiferTree() {
    const group = new THREE.Group();
    const h = 6.5 + Math.random() * 3.5;

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.38, h * 0.55, 8), trunkMat);
    trunk.position.y = h * 0.275;
    trunk.castShadow = true;
    group.add(trunk);

    const fMat = foliageMats[3];
    for (let tier = 0; tier < 4; tier++) {
      const radius = 2.6 - tier * 0.52;
      const tierH = 2.6 - tier * 0.3;
      const bough = new THREE.Mesh(new THREE.ConeGeometry(radius, tierH, 10), fMat);
      bough.position.y = h * 0.36 + tier * 1.45;
      bough.castShadow = true;
      bough.receiveShadow = true;
      group.add(bough);
    }
    return group;
  }

  function buildShrub() {
    const group = new THREE.Group();
    const fMat = foliageMats[Math.floor(Math.random() * 3)];
    for (let i = 0; i < 3; i++) {
      const bush = new THREE.Mesh(leafGeo, fMat);
      const r = 0.75 + Math.random() * 0.55;
      bush.scale.set(r * 1.2, r * 0.75, r * 1.2);
      bush.position.set((Math.random() - 0.5) * 1.1, r * 0.45, (Math.random() - 0.5) * 1.1);
      bush.castShadow = true;
      bush.receiveShadow = true;
      group.add(bush);
    }
    return group;
  }

  const TREE_COUNT = 175;
  const SPACING = 18;
  const TOTAL_SPAN = TREE_COUNT * SPACING;
  const trees = [];

  for (let i = 0; i < TREE_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const roll = Math.random();
    const tree = roll < 0.28 ? buildShrub() : roll < 0.64 ? buildBroadleafTree() : buildConiferTree();
    const xDist = roll < 0.28 ? 22.8 + Math.random() * 5 : 25.2 + Math.random() * 14;
    const offsetX = side * xDist;
    const z = -i * SPACING;
    tree.rotation.y = Math.random() * Math.PI * 2;
    tree.userData = { offsetX, z, whooshed: false };
    scene.add(tree);
    trees.push(tree);
  }

  function update(roadDistance, worldAdvance, speedRatio, playerLaneX, sound) {
    for (const tree of trees) {
      tree.userData.z += worldAdvance;
      if (!tree.userData.whooshed && tree.userData.z > 0) {
        tree.userData.whooshed = true;
        const pan = Math.max(-1, Math.min(1, (tree.userData.offsetX - playerLaneX) / 32));
        sound.playRoadsideWhoosh(pan, speedRatio * 0.72);
      }
      if (tree.userData.z > 280) {
        tree.userData.z -= TOTAL_SPAN;
        tree.userData.whooshed = false;
      }
      const f = getRoadFrame(roadDistance, tree.userData.z);
      tree.position.set(f.x + tree.userData.offsetX, f.y - 0.04, tree.userData.z);
    }
  }

  return { update };
}
