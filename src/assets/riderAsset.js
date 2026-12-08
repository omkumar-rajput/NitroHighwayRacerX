import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

const OUTFIT_STORAGE_KEY = 'nitrox_rider_outfits_v1';

export const RIDER_CHARACTERS = [
  {
    id: 'marco',
    name: 'Marco',
    role: 'Pro GT Driver',
    gender: 'male',
    defaultOutfit: { topHex: '#dc2626', bottomHex: '#1e293b', gear: 'none' },
  },
  {
    id: 'elena',
    name: 'Elena',
    role: 'Apex Specialist',
    gender: 'female',
    defaultOutfit: { topHex: '#2563eb', bottomHex: '#0f172a', gear: 'visor' },
  },
  {
    id: 'kenji',
    name: 'Kenji',
    role: 'Touge Drift King',
    gender: 'male',
    defaultOutfit: { topHex: '#f59e0b', bottomHex: '#18181b', gear: 'helmet' },
  },
  {
    id: 'zara',
    name: 'Zara',
    role: 'Night Hyper Racer',
    gender: 'female',
    defaultOutfit: { topHex: '#06b6d4', bottomHex: '#1e1b4b', gear: 'helmet' },
  },
];

function loadSavedOutfits() {
  try {
    const raw = localStorage.getItem(OUTFIT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveOutfits(map) {
  try {
    localStorage.setItem(OUTFIT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

function buildRacingHelmet(visorTint = 0x38bdf8) {
  const g = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    metalness: 0.45,
    roughness: 0.14,
    clearcoat: 1.0,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    emissive: visorTint,
    emissiveIntensity: 0.25,
    metalness: 0.9,
    roughness: 0.08,
    clearcoat: 1.0,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), shellMat);
  shell.scale.set(0.95, 1.04, 1.08);
  g.add(shell);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.178, 0.178, 0.095, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    visorMat
  );
  visor.position.set(0, 0.01, 0.015);
  g.add(visor);
  return { group: g, shellMat, visorMat, visorOnly: visor };
}

/**
 * 4-Character Showroom Driver System with:
 * - Per-character outfit customization persisted in `localStorage`
 * - Helmet / Racing Visor gear attachments
 * - Blended procedural idle + 4 synced multiplayer emotes (`wave`, `cheer`, `pump`, `salute`)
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
  let maleHeadAttach = null;
  let femaleHeadAttach = null;

  const outfitStore = loadSavedOutfits();
  let activeCharId = 'marco';
  let activeGender = 'male';
  let animTime = 0;

  let localEmote = { name: null, timer: 0, duration: 1.6 };
  const remoteRiderMap = new Map();

  function getCharacterById(id) {
    return RIDER_CHARACTERS.find((c) => c.id === id) || RIDER_CHARACTERS[0];
  }

  function getOutfit(charId = activeCharId) {
    const ch = getCharacterById(charId);
    return { ...ch.defaultOutfit, ...(outfitStore[ch.id] || {}) };
  }

  function applyOutfitToModel(root, headAttach, outfit, gender) {
    if (!root) return;
    const topCol = new THREE.Color(outfit.topHex || '#dc2626');
    const botCol = new THREE.Color(outfit.bottomHex || '#1e293b');

    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mn = (o.material.name || '').toLowerCase();
      if (gender === 'male') {
        if (mn.includes('casualsuit')) {
          o.material.color.copy(topCol);
        } else if (mn.includes('shoes')) {
          o.material.color.copy(botCol);
        }
      } else {
        if (mn.includes('halter_top')) {
          o.material.color.copy(topCol);
        } else if (mn.includes('wool_pants') || mn.includes('shoes')) {
          o.material.color.copy(botCol);
        }
      }
    });

    if (headAttach) {
      headAttach.shellMat.color.copy(topCol);
      headAttach.group.visible = outfit.gear === 'helmet' || outfit.gear === 'visor';
      headAttach.group.children[0].visible = outfit.gear === 'helmet'; // shell hidden when visor-only
      headAttach.visorOnly.visible = true;
    }
  }

  function setOutfit(charId, patch) {
    const ch = getCharacterById(charId);
    const merged = { ...getOutfit(ch.id), ...patch };
    outfitStore[ch.id] = merged;
    saveOutfits(outfitStore);
    if (ch.id === activeCharId) {
      applyOutfitToModel(
        ch.gender === 'male' ? maleRoot : femaleRoot,
        ch.gender === 'male' ? maleHeadAttach : femaleHeadAttach,
        merged,
        ch.gender
      );
    }
    return merged;
  }

  function setCharacter(charId) {
    const ch = getCharacterById(charId);
    activeCharId = ch.id;
    activeGender = ch.gender;
    maleHolder.visible = activeGender === 'male';
    femaleHolder.visible = activeGender === 'female';
    const outfit = getOutfit(ch.id);
    applyOutfitToModel(
      activeGender === 'male' ? maleRoot : femaleRoot,
      activeGender === 'male' ? maleHeadAttach : femaleHeadAttach,
      outfit,
      activeGender
    );
    return ch;
  }

  function setGender(gender) {
    if (gender === 'female') {
      const cur = getCharacterById(activeCharId);
      setCharacter(cur.gender === 'female' ? cur.id : 'elena');
    } else {
      const cur = getCharacterById(activeCharId);
      setCharacter(cur.gender === 'male' ? cur.id : 'marco');
    }
  }

  function triggerEmote(emoteName, remoteId = null) {
    if (remoteId) {
      const entry = remoteRiderMap.get(remoteId);
      if (entry) entry.emote = { name: emoteName, timer: 1.6, duration: 1.6 };
      return;
    }
    localEmote = { name: emoteName, timer: 1.6, duration: 1.6 };
  }

  function applyProceduralMotion(targetRoot, dt, phase, emoteState) {
    if (!targetRoot) return;
    let rotY = Math.sin(animTime * 0.9 + phase) * 0.08;
    let rotX = Math.sin(animTime * 1.8 + phase) * 0.025;
    let rotZ = 0;
    let posY = 0;

    if (emoteState && emoteState.timer > 0) {
      emoteState.timer = Math.max(0, emoteState.timer - dt);
      const p = 1 - emoteState.timer / emoteState.duration;
      const env = Math.sin(p * Math.PI);
      if (emoteState.name === 'wave') {
        rotZ = Math.sin(p * Math.PI * 5) * 0.14 * env;
        rotY += Math.sin(p * Math.PI * 2) * 0.22 * env;
      } else if (emoteState.name === 'cheer') {
        posY = Math.abs(Math.sin(p * Math.PI * 3)) * 0.24 * env;
        rotX = -0.1 * env;
      } else if (emoteState.name === 'pump') {
        posY = Math.abs(Math.sin(p * Math.PI * 4)) * 0.12 * env;
        rotY += Math.sin(p * Math.PI * 4) * 0.28 * env;
      } else if (emoteState.name === 'salute') {
        rotX = 0.14 * env;
        rotY = 0.0;
      }
    }

    targetRoot.rotation.set(rotX, rotY, rotZ);
    targetRoot.position.y = posY;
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
      emote: { name: null, timer: 0, duration: 1.6 },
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

  function loadNormalizedRider(url, targetHeight, holder, isMale, onLoaded) {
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

      const helmetRig = buildRacingHelmet(isMale ? 0xf59e0b : 0x38bdf8);
      helmetRig.group.position.set(0, targetHeight * 0.915, 0.03);
      helmetRig.group.scale.setScalar(1.22);
      helmetRig.group.visible = false;

      const animWrap = new THREE.Group();
      animWrap.add(model, helmetRig.group);
      holder.add(animWrap);
      onLoaded(animWrap, helmetRig);
    });
  }

  loadNormalizedRider('./assets/models/chars/male_rider.glb', 1.80 * 1.28, maleHolder, true, (wrap, rig) => {
    maleRoot = wrap;
    maleHeadAttach = rig;
    const ch = getCharacterById(activeCharId);
    if (ch.gender === 'male') applyOutfitToModel(wrap, rig, getOutfit(ch.id), 'male');
  });

  loadNormalizedRider('./assets/models/chars/female_rider.glb', 1.70 * 1.28, femaleHolder, false, (wrap, rig) => {
    femaleRoot = wrap;
    femaleHeadAttach = rig;
    const ch = getCharacterById(activeCharId);
    if (ch.gender === 'female') applyOutfitToModel(wrap, rig, getOutfit(ch.id), 'female');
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
    applyProceduralMotion(active, dt, 0, localEmote);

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
      applyProceduralMotion(clone, dt, i * 1.1, entry.emote);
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
    getOutfit,
    setOutfit,
    triggerEmote,
    updateShowcase,
    hide,
    characters: RIDER_CHARACTERS,
  };
}
