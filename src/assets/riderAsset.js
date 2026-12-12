import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

export const RIDER_CHARACTERS = [
  {
    id: 'marco',
    name: 'Marco',
    role: 'Pro GT Driver',
    gender: 'male',
  },
  {
    id: 'elena',
    name: 'Elena',
    role: 'Apex Specialist',
    gender: 'female',
  },
];

/**
 * 2-Character Showroom Driver System (Marco & Elena) with:
 * - Subtle procedural idle animation
 * - Premium Showroom Turntable Platform
 */
export function createRiderAsset(scene) {
  const riderGroup = new THREE.Group();
  riderGroup.visible = false;
  scene.add(riderGroup);

  // Premium Showroom Turntable Platform (centered on car + rider showcase)
  const turntableGroup = new THREE.Group();
  turntableGroup.visible = false;
  scene.add(turntableGroup);

  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.82,
    roughness: 0.26,
    envMapIntensity: 1.3,
  });
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.85, 0.16, 48), deckMat);
  deck.position.y = 0.04;
  deck.receiveShadow = true;
  turntableGroup.add(deck);

  const rimGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const rimRing = new THREE.Mesh(new THREE.RingGeometry(5.52, 5.74, 64), rimGlowMat);
  rimRing.rotation.x = -Math.PI / 2;
  rimRing.position.y = 0.125;
  turntableGroup.add(rimRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(4.1, 4.18, 64),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.48 })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.126;
  turntableGroup.add(innerRing);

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

  let activeCharId = 'marco';
  let activeGender = 'male';
  let animTime = 0;

  const remoteRiderMap = new Map();

  function getCharacterById(id) {
    return RIDER_CHARACTERS.find((c) => c.id === id) || RIDER_CHARACTERS[0];
  }

  function setCharacter(charId) {
    const ch = getCharacterById(charId);
    activeCharId = ch.id;
    activeGender = ch.gender;
    maleHolder.visible = activeGender === 'male';
    femaleHolder.visible = activeGender === 'female';
    return ch;
  }

  function setGender(gender) {
    setCharacter(gender === 'female' ? 'elena' : 'marco');
  }

  function applyProceduralMotion(targetRoot, phase) {
    if (!targetRoot) return;
    const rotY = Math.sin(animTime * 0.9 + phase) * 0.08;
    const rotX = Math.sin(animTime * 1.8 + phase) * 0.025;
    targetRoot.rotation.set(rotX, rotY, 0);
    targetRoot.position.y = 0;
  }

  function createRemoteSlot(id) {
    const group = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.68, 24), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);
    scene.add(group);
    const entry = {
      group,
      maleClone: null,
      femaleClone: null,
      gender: 'male',
    };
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
            o.material = o.material.clone();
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

      const animWrap = new THREE.Group();
      animWrap.add(model);
      holder.add(animWrap);
      onLoaded(animWrap);
    });
  }

  loadNormalizedRider('./assets/models/chars/male_rider.glb', 1.80 * 1.28, maleHolder, (wrap) => {
    maleRoot = wrap;
  });

  loadNormalizedRider('./assets/models/chars/female_rider.glb', 1.70 * 1.28, femaleHolder, (wrap) => {
    femaleRoot = wrap;
  });

  function updateShowcase(frame, dt, localOffsetX = -2.65, remoteSlots = []) {
    animTime += dt;
    riderGroup.visible = true;
    turntableGroup.visible = true;
    turntableGroup.position.set(frame.x - 0.55, frame.y - 0.09, 0.15);
    turntableGroup.rotation.set(frame.pitch, frame.yaw + animTime * 0.12, 0);

    riderGroup.position.set(frame.x + localOffsetX, frame.y, 0.55);
    riderGroup.rotation.set(frame.pitch, frame.yaw + Math.PI * 0.88, 0);

    const active = activeGender === 'male' ? maleRoot : femaleRoot;
    applyProceduralMotion(active, 0);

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
      applyProceduralMotion(clone, i * 1.1);
    }
  }

  function hide() {
    riderGroup.visible = false;
    turntableGroup.visible = false;
    for (const entry of remoteRiderMap.values()) {
      entry.group.visible = false;
    }
  }

  return {
    setGender,
    setCharacter,
    updateShowcase,
    hide,
    characters: RIDER_CHARACTERS,
  };
}
