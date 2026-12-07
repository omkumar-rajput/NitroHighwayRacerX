import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

/**
 * Photorealistic Adult Male & Female Racing Drivers (Showroom Showcase):
 * Scaled at 1.28x real-world height (`male = 2.304m`, `female = 2.176m`) to match
 * the unified `1.28x` automotive fleet scale, grounded to exact `y = 0.000`,
 * playing natural `Idle` breathing animations.
 */
export function createRiderAsset(scene) {
  const riderGroup = new THREE.Group();
  riderGroup.visible = false;
  scene.add(riderGroup);

  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.68, 24), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  riderGroup.add(shadowDisc);

  const maleHolder = new THREE.Group();
  const femaleHolder = new THREE.Group();
  femaleHolder.visible = false;
  riderGroup.add(maleHolder, femaleHolder);

  let maleRoot = null;
  let femaleRoot = null;
  const remoteRiderMap = new Map(); // id -> { group, shadowDisc, maleClone, femaleClone, gender }

  function createRemoteSlot(id) {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 24), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);
    scene.add(group);
    const entry = { group, maleClone: null, femaleClone: null, gender: 'male' };
    remoteRiderMap.set(id, entry);
    return entry;
  }

  function syncSlotMesh(entry) {
    if (entry.gender === 'male') {
      if (!entry.maleClone && maleRoot) {
        entry.maleClone = maleRoot.clone(true);
        entry.group.add(entry.maleClone);
      }
      if (entry.maleClone) entry.maleClone.visible = true;
      if (entry.femaleClone) entry.femaleClone.visible = false;
    } else {
      if (!entry.femaleClone && femaleRoot) {
        entry.femaleClone = femaleRoot.clone(true);
        entry.group.add(entry.femaleClone);
      }
      if (entry.femaleClone) entry.femaleClone.visible = true;
      if (entry.maleClone) entry.maleClone.visible = false;
    }
  }

  function loadNormalizedRider(url, targetHeight, holder, onLoaded) {
    loader.load(url, (gltf) => {
      const model = gltf.scene;
      model.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(model);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      const s = targetHeight / Math.max(0.01, sz.y);
      model.scale.setScalar(s);
      model.updateMatrixWorld(true);

      const sBox = new THREE.Box3().setFromObject(model);
      const c = new THREE.Vector3();
      sBox.getCenter(c);
      model.position.x -= c.x;
      model.position.z -= c.z;
      model.position.y -= sBox.min.y;

      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = false;
          if (o.material) {
            const mn = (o.material.name || '').toLowerCase();
            const on = (o.name || '').toLowerCase();
            const isAlphaCard =
              mn.includes('eyelash') || mn.includes('eyebrow') || mn.includes('bob') || mn.includes('short') ||
              on.includes('eyelash') || on.includes('eyebrow') || on.includes('hair') || on.includes('bob') || on.includes('short');
            o.material.side = THREE.DoubleSide;
            o.material.transparent = false;
            o.material.depthWrite = true;
            o.material.alphaTest = isAlphaCard ? 0.38 : 0.0;
            o.material.envMapIntensity = 1.05;
            if (mn.includes('high-poly') || on.includes('high-poly')) {
              o.material.roughness = 0.08;
            }
          }
        }
      });

      holder.add(model);
      onLoaded(model);
    });
  }

  loadNormalizedRider('./assets/models/chars/male_rider.glb', 1.80 * 1.28, maleHolder, (m) => {
    maleRoot = m;
  });

  loadNormalizedRider('./assets/models/chars/female_rider.glb', 1.70 * 1.28, femaleHolder, (m) => {
    femaleRoot = m;
  });

  let activeGender = 'male';
  let animTime = 0;

  function setGender(gender) {
    activeGender = gender === 'female' ? 'female' : 'male';
    maleHolder.visible = activeGender === 'male';
    femaleHolder.visible = activeGender === 'female';
  }

  function updateShowcase(frame, dt, localOffsetX = -2.65, remoteSlots = []) {
    animTime += dt;
    riderGroup.visible = true;

    riderGroup.position.set(frame.x + localOffsetX, frame.y, 0.55);
    // Face rider cleanly forward-right (+Z/+X) toward the showroom camera
    riderGroup.rotation.set(frame.pitch, frame.yaw + Math.PI * 0.88, 0);

    const active = activeGender === 'male' ? maleRoot : femaleRoot;
    if (active) {
      active.rotation.y = Math.sin(animTime * 0.8) * 0.06;
    }

    const activeIds = new Set(remoteSlots.map((s) => s.id));
    for (const [id, entry] of remoteRiderMap.entries()) {
      if (!activeIds.has(id)) {
        scene.remove(entry.group);
        remoteRiderMap.delete(id);
      }
    }

    for (let i = 0; i < remoteSlots.length; i++) {
      const slot = remoteSlots[i];
      const entry = remoteRiderMap.get(slot.id) || createRemoteSlot(slot.id);
      entry.gender = slot.gender === 'female' ? 'female' : 'male';
      syncSlotMesh(entry);
      entry.group.visible = true;
      entry.group.position.set(frame.x + slot.offsetX, frame.y, slot.offsetZ ?? 0.55);
      entry.group.rotation.set(frame.pitch, frame.yaw + Math.PI * 0.88, 0);
      const clone = entry.gender === 'male' ? entry.maleClone : entry.femaleClone;
      if (clone) {
        clone.rotation.y = Math.sin(animTime * 0.8 + i * 1.1) * 0.06;
      }
    }
  }

  function hide() {
    riderGroup.visible = false;
    for (const entry of remoteRiderMap.values()) {
      entry.group.visible = false;
    }
  }

  return { setGender, updateShowcase, hide };
}
