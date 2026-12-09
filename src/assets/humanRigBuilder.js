import * as THREE from 'three';

export const HAIR_STYLES = [
  { id: 'short_crop', label: 'Short Crop', gender: 'both' },
  { id: 'slick_back', label: 'Slick Back', gender: 'both' },
  { id: 'spikes', label: 'Spikes', gender: 'both' },
  { id: 'buzz', label: 'Buzz Cut', gender: 'both' },
  { id: 'bob', label: 'Sleek Bob', gender: 'both' },
  { id: 'pixie', label: 'Pixie Cut', gender: 'both' },
  { id: 'long_straight', label: 'Long Straight', gender: 'both' },
  { id: 'braids', label: 'Long Braids', gender: 'both' },
  { id: 'high_ponytail', label: 'High Ponytail', gender: 'both' },
  { id: 'twin_tails', label: 'Twin Tails', gender: 'both' },
  { id: 'curly_afro', label: 'Curly Afro', gender: 'both' },
  { id: 'bun', label: 'Top Bun', gender: 'both' },
];

export const TOP_STYLES = ['tshirt', 'crop_top', 'hoodie', 'tank', 'polo', 'turtleneck'];
export const BOTTOM_STYLES = ['jeans', 'joggers', 'cargo', 'track_pants'];
export const SHOE_STYLES = ['sneakers', 'racing_boots', 'high_tops', 'combat_boots'];
export const JACKET_SUIT_STYLES = [
  { id: 'none', label: 'None (Top Only)', isSuit: false },
  { id: 'leather_jacket', label: 'Leather Jacket', isSuit: false },
  { id: 'track_jacket', label: 'Track Jacket', isSuit: false },
  { id: 'bomber_jacket', label: 'Bomber Jacket', isSuit: false },
  { id: 'tech_vest', label: 'Tech Vest', isSuit: false },
  { id: 'f1_suit', label: 'F1 Pro Suit', isSuit: true },
  { id: 'rally_suit', label: 'Rally Suit', isSuit: true },
  { id: 'cyber_suit', label: 'Cyber Nitro Suit', isSuit: true },
];
export const HEADGEAR_STYLES = ['none', 'cap', 'beanie', 'helmet', 'bandana', 'visor', 'headband'];
export const SKIN_TONES = ['#f5d0b5', '#ecc39e', '#d8a37c', '#c68b59', '#b3754a', '#7c4b32'];
export const FINISH_TYPES = ['matte', 'leather', 'denim', 'neon', 'carbon'];

function makeClothMat(hex, finish = 'matte', isAccent = false) {
  const col = new THREE.Color(hex || '#334155');
  if (finish === 'leather') {
    return new THREE.MeshPhysicalMaterial({
      color: col,
      roughness: 0.34,
      metalness: 0.12,
      clearcoat: 0.45,
      clearcoatRoughness: 0.3,
    });
  }
  if (finish === 'denim') {
    return new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.88,
      metalness: 0.04,
    });
  }
  if (finish === 'neon') {
    return new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: isAccent ? 0.85 : 0.42,
      roughness: 0.25,
      metalness: 0.2,
    });
  }
  if (finish === 'carbon') {
    return new THREE.MeshPhysicalMaterial({
      color: col.clone().multiplyScalar(0.55),
      roughness: 0.26,
      metalness: 0.55,
      clearcoat: 0.7,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: col,
    roughness: 0.68,
    metalness: 0.08,
  });
}

function clearGroup(g) {
  while (g.children.length > 0) {
    g.remove(g.children[0]);
  }
}

/**
 * Builds an articulated 18-joint human rig with swappable 3D hair, face, tops, bottoms,
 * shoes, jackets/racing suits, headgear, and accessories.
 */
export function createArticulatedHumanRig(profile) {
  const root = new THREE.Group();

  const isFemale = profile.gender === 'female';
  const heightScale = profile.heightScale || (isFemale ? 0.96 : 1.03);
  const shoulderW = isFemale ? 0.165 : 0.205;
  const hipW = isFemale ? 0.105 : 0.095;
  const chestW = isFemale ? 0.145 : 0.175;
  const waistW = isFemale ? 0.105 : 0.14;

  // Joint hierarchy
  const hips = new THREE.Group();
  hips.position.set(0, 0.96 * heightScale, 0);
  root.add(hips);

  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const chest = new THREE.Group();
  chest.position.set(0, 0.22 * heightScale, 0);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.position.set(0, 0.25 * heightScale, 0);
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.09, 0);
  neck.add(head);

  // Arms
  const shoulderL = new THREE.Group();
  shoulderL.position.set(-shoulderW, 0.21 * heightScale, 0);
  const shoulderR = new THREE.Group();
  shoulderR.position.set(shoulderW, 0.21 * heightScale, 0);
  chest.add(shoulderL, shoulderR);

  const upperArmL = new THREE.Group();
  const upperArmR = new THREE.Group();
  shoulderL.add(upperArmL);
  shoulderR.add(upperArmR);

  const forearmL = new THREE.Group();
  forearmL.position.set(0, -0.27 * heightScale, 0);
  const forearmR = new THREE.Group();
  forearmR.position.set(0, -0.27 * heightScale, 0);
  upperArmL.add(forearmL);
  upperArmR.add(forearmR);

  const handL = new THREE.Group();
  handL.position.set(0, -0.25 * heightScale, 0);
  const handR = new THREE.Group();
  handR.position.set(0, -0.25 * heightScale, 0);
  forearmL.add(handL);
  forearmR.add(handR);

  // Legs
  const thighL = new THREE.Group();
  thighL.position.set(-hipW, -0.04, 0);
  const thighR = new THREE.Group();
  thighR.position.set(hipW, -0.04, 0);
  hips.add(thighL, thighR);

  const shinL = new THREE.Group();
  shinL.position.set(0, -0.43 * heightScale, 0);
  const shinR = new THREE.Group();
  shinR.position.set(0, -0.43 * heightScale, 0);
  thighL.add(shinL);
  thighR.add(shinR);

  const footL = new THREE.Group();
  footL.position.set(0, -0.41 * heightScale, 0);
  const footR = new THREE.Group();
  footR.position.set(0, -0.41 * heightScale, 0);
  shinL.add(footL);
  shinR.add(footR);

  // Sub-groups for swappable outfit meshes
  const pelvisSlot = new THREE.Group();
  const torsoSlot = new THREE.Group();
  const upperArmLSlot = new THREE.Group();
  const upperArmRSlot = new THREE.Group();
  const forearmLSlot = new THREE.Group();
  const forearmRSlot = new THREE.Group();
  const handLSlot = new THREE.Group();
  const handRSlot = new THREE.Group();
  const thighLSlot = new THREE.Group();
  const thighRSlot = new THREE.Group();
  const shinLSlot = new THREE.Group();
  const shinRSlot = new THREE.Group();
  const footLSlot = new THREE.Group();
  const footRSlot = new THREE.Group();
  const headSlot = new THREE.Group();
  const hairSlot = new THREE.Group();
  const hairTailL = new THREE.Group();
  const hairTailR = new THREE.Group();
  const headgearSlot = new THREE.Group();
  const faceAccSlot = new THREE.Group();
  const neckAccSlot = new THREE.Group();
  const wristAccSlot = new THREE.Group();

  hips.add(pelvisSlot);
  chest.add(torsoSlot, neckAccSlot);
  upperArmL.add(upperArmLSlot);
  upperArmR.add(upperArmRSlot);
  forearmL.add(forearmLSlot);
  forearmR.add(forearmRSlot);
  handL.add(handLSlot);
  handR.add(handRSlot, wristAccSlot);
  thighL.add(thighLSlot);
  thighR.add(thighRSlot);
  shinL.add(shinLSlot);
  shinR.add(shinRSlot);
  footL.add(footLSlot);
  footR.add(footRSlot);
  head.add(headSlot, hairSlot, headgearSlot, faceAccSlot);
  hairSlot.add(hairTailL, hairTailR);

  // Handheld smartphone prop for Zara / Aiko idles
  const phoneGroup = new THREE.Group();
  const phoneBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.14, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.2 })
  );
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.062, 0.125),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  phoneScreen.position.z = 0.007;
  phoneGroup.add(phoneBody, phoneScreen);
  phoneGroup.position.set(0, -0.04, 0.04);
  phoneGroup.rotation.x = -0.3;
  phoneGroup.visible = false;
  handR.add(phoneGroup);

  // Eye & eyelid meshes for blinking + look-at
  let eyelidL = null;
  let eyelidR = null;
  let irisL = null;
  let irisR = null;

  function applyOutfit(outfit) {
    const skinMat = new THREE.MeshStandardMaterial({
      color: outfit.skinTone || '#d8a37c',
      roughness: 0.56,
      metalness: 0.04,
    });
    const finish = outfit.finish || 'matte';
    const topMat = makeClothMat(outfit.topColor || '#dc2626', finish, false);
    const accentMat = makeClothMat(outfit.accentColor || '#f97316', finish === 'denim' ? 'matte' : finish, true);
    const botMat = makeClothMat(outfit.bottomColor || '#1e293b', finish === 'neon' ? 'matte' : finish, false);
    const shoeMat = makeClothMat(outfit.shoeColor || '#f8fafc', 'leather', false);
    const hairMat = new THREE.MeshStandardMaterial({
      color: outfit.hairColor || '#1e1b18',
      roughness: 0.52,
      metalness: 0.12,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.75 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.92, roughness: 0.18 });

    const jacketSpec = JACKET_SUIT_STYLES.find((j) => j.id === outfit.jacket) || JACKET_SUIT_STYLES[0];
    const isSuit = jacketSpec.isSuit;
    const hasJacket = jacketSpec.id !== 'none';
    const activeBotMat = isSuit ? topMat : botMat;

    // 1. Head & Face
    clearGroup(headSlot);
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.11, 12), skinMat);
    neckMesh.position.y = -0.04;
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 16), skinMat);
    cranium.scale.set(0.92, 1.08, 0.98);
    cranium.position.y = 0.065;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.08, 0.14), skinMat);
    jaw.position.set(0, 0.015, 0.02);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.042, 6), skinMat);
    nose.rotation.x = Math.PI * 0.42;
    nose.position.set(0, 0.055, 0.115);

    const scleraMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const irisMat = new THREE.MeshBasicMaterial({ color: outfit.eyeColor || '#2563eb' });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
    const browMat = new THREE.MeshStandardMaterial({ color: outfit.hairColor || '#1e1b18', roughness: 0.7 });

    const eyeGeo = new THREE.SphereGeometry(0.017, 10, 10);
    const eyeL = new THREE.Mesh(eyeGeo, scleraMat);
    eyeL.position.set(-0.04, 0.08, 0.095);
    const eyeR = new THREE.Mesh(eyeGeo, scleraMat);
    eyeR.position.set(0.04, 0.08, 0.095);

    irisL = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), irisMat);
    irisL.position.set(0, 0, 0.011);
    const pupL = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), pupilMat);
    pupL.position.set(0, 0, 0.007);
    irisL.add(pupL);
    eyeL.add(irisL);

    irisR = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), irisMat);
    irisR.position.set(0, 0, 0.011);
    const pupR = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), pupilMat);
    pupR.position.set(0, 0, 0.007);
    irisR.add(pupR);
    eyeR.add(irisR);

    const lidGeo = new THREE.SphereGeometry(0.0185, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
    eyelidL = new THREE.Mesh(lidGeo, skinMat);
    eyelidL.position.copy(eyeL.position);
    eyelidL.scale.y = 0.05;
    eyelidR = new THREE.Mesh(lidGeo, skinMat);
    eyelidR.position.copy(eyeR.position);
    eyelidR.scale.y = 0.05;

    const browGeo = new THREE.BoxGeometry(0.036, 0.009, 0.014);
    const browL = new THREE.Mesh(browGeo, browMat);
    browL.position.set(-0.04, 0.104, 0.098);
    browL.rotation.z = outfit.expression === 'fierce' ? -0.18 : 0.06;
    const browR = new THREE.Mesh(browGeo, browMat);
    browR.position.set(0.04, 0.104, 0.098);
    browR.rotation.z = outfit.expression === 'fierce' ? 0.18 : -0.06;

    const mouth = new THREE.Mesh(
      new THREE.BoxGeometry(outfit.expression === 'smile' ? 0.048 : 0.036, 0.01, 0.012),
      new THREE.MeshStandardMaterial({ color: isFemale ? 0xb94a5a : 0x8c4a42, roughness: 0.45 })
    );
    mouth.position.set(0, 0.016, 0.098);
    headSlot.add(neckMesh, cranium, jaw, nose, eyeL, eyeR, eyelidL, eyelidR, browL, browR, mouth);

    // 2. Hair (12 real 3D hairstyles)
    clearGroup(hairSlot);
    clearGroup(hairTailL);
    clearGroup(hairTailR);
    hairSlot.add(hairTailL, hairTailR);
    hairTailL.position.set(0, 0, 0);
    hairTailR.position.set(0, 0, 0);

    const hs = outfit.hair || 'short_crop';
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.123, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    capDome.scale.set(0.95, 1.05, 1.02);
    capDome.position.set(0, 0.072, -0.006);
    if (hs !== 'buzz') hairSlot.add(capDome);

    if (hs === 'buzz') {
      const buzz = new THREE.Mesh(
        new THREE.SphereGeometry(0.119, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
        hairMat
      );
      buzz.scale.set(0.93, 1.06, 0.99);
      buzz.position.set(0, 0.07, -0.004);
      hairSlot.add(buzz);
    } else if (hs === 'slick_back') {
      const wave = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.06, 0.19), hairMat);
      wave.position.set(0, 0.145, -0.025);
      wave.rotation.x = -0.18;
      hairSlot.add(wave);
    } else if (hs === 'spikes') {
      for (let s = 0; s < 9; s++) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.095, 6), hairMat);
        const ang = ((s - 4) / 4) * 0.75;
        sp.position.set(Math.sin(ang) * 0.07, 0.175 + (s % 2) * 0.02, -0.02 + Math.cos(ang) * 0.05);
        sp.rotation.z = -ang * 0.55;
        sp.rotation.x = -0.22;
        hairSlot.add(sp);
      }
    } else if (hs === 'bob') {
      for (const sx of [-0.102, 0.102]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.19, 0.14), hairMat);
        side.position.set(sx, 0.04, -0.015);
        hairSlot.add(side);
      }
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.18, 0.06), hairMat);
      back.position.set(0, 0.04, -0.09);
      hairSlot.add(back);
    } else if (hs === 'pixie') {
      const sweep = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.12), hairMat);
      sweep.position.set(0.02, 0.145, 0.04);
      sweep.rotation.z = -0.25;
      hairSlot.add(sweep);
    } else if (hs === 'long_straight') {
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.36, 0.08), hairMat);
      sheet.position.set(0, -0.06, -0.09);
      hairTailL.add(sheet);
    } else if (hs === 'braids') {
      for (const [bx, target] of [[-0.08, hairTailL], [0.08, hairTailR]]) {
        const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.016, 0.36, 8), hairMat);
        braid.position.set(bx, -0.06, -0.07);
        target.add(braid);
      }
    } else if (hs === 'high_ponytail') {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 12), accentMat);
      tie.position.set(0, 0.14, -0.105);
      hairSlot.add(tie);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.3, 10), hairMat);
      tail.position.set(0, 0.02, -0.14);
      tail.rotation.x = 0.35;
      hairTailL.add(tail);
    } else if (hs === 'twin_tails') {
      for (const [tx, rotZ, target] of [[-0.12, 0.25, hairTailL], [0.12, -0.25, hairTailR]]) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.28, 8), hairMat);
        tail.position.set(tx, -0.01, -0.05);
        tail.rotation.z = rotZ;
        target.add(tail);
      }
    } else if (hs === 'curly_afro') {
      const afro = new THREE.Mesh(new THREE.DodecahedronGeometry(0.165, 1), hairMat);
      afro.position.set(0, 0.11, -0.015);
      hairSlot.add(afro);
    } else if (hs === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), hairMat);
      bun.position.set(0, 0.195, -0.04);
      hairSlot.add(bun);
    }

    // 3. Torso / Top / Jacket / Suit
    clearGroup(torsoSlot);
    clearGroup(pelvisSlot);
    clearGroup(upperArmLSlot);
    clearGroup(upperArmRSlot);
    clearGroup(forearmLSlot);
    clearGroup(forearmRSlot);
    clearGroup(handLSlot);
    clearGroup(handRSlot);

    const torsoMat = hasJacket ? makeClothMat(outfit.topColor || '#dc2626', finish, false) : topMat;
    const innerShirtMat = hasJacket ? accentMat : topMat;

    const chestMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(chestW, waistW, 0.32 * heightScale, 14),
      hasJacket ? torsoMat : topMat
    );
    chestMesh.position.y = 0.1 * heightScale;
    chestMesh.scale.set(1.0, 1.0, 0.72);
    torsoSlot.add(chestMesh);

    if (outfit.top === 'hoodie' && !hasJacket) {
      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.032, 8, 14), topMat);
      hood.position.set(0, 0.24 * heightScale, -0.03);
      hood.rotation.x = Math.PI * 0.45;
      torsoSlot.add(hood);
    } else if (outfit.top === 'crop_top' && !hasJacket) {
      const midriff = new THREE.Mesh(new THREE.CylinderGeometry(waistW * 0.94, waistW * 0.98, 0.09, 12), skinMat);
      midriff.position.y = -0.05;
      midriff.scale.set(1.0, 1.0, 0.7);
      torsoSlot.add(midriff);
    }

    if (hasJacket) {
      const lapelGeo = new THREE.BoxGeometry(0.05, 0.25 * heightScale, 0.04);
      const lL = new THREE.Mesh(lapelGeo, accentMat);
      lL.position.set(-0.045, 0.12 * heightScale, 0.092);
      lL.rotation.z = 0.14;
      const lR = new THREE.Mesh(lapelGeo, accentMat);
      lR.position.set(0.045, 0.12 * heightScale, 0.092);
      lR.rotation.z = -0.14;
      const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22 * heightScale, 0.025), innerShirtMat);
      innerTee.position.set(0, 0.12 * heightScale, 0.088);
      torsoSlot.add(lL, lR, innerTee);

      if (jacketSpec.id === 'leather_jacket' || jacketSpec.id === 'track_jacket') {
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 12, 1, true), torsoMat);
        collar.position.set(0, 0.26 * heightScale, 0);
        torsoSlot.add(collar);
      }
      if (isSuit) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.045, 0.18), accentMat);
        stripe.position.set(0, 0.12 * heightScale, 0);
        torsoSlot.add(stripe);
      }
    }

    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(waistW * 1.05, hipW * 1.65, 0.16, 14),
      activeBotMat
    );
    pelvis.scale.set(1.0, 1.0, 0.74);
    pelvisSlot.add(pelvis);

    const sleeveMat =
      jacketSpec.id === 'tech_vest' || (!hasJacket && outfit.top === 'tank')
        ? skinMat
        : torsoMat;
    const foreSleeveMat =
      hasJacket && jacketSpec.id !== 'tech_vest' ? torsoMat : outfit.top === 'hoodie' || outfit.top === 'turtleneck' ? topMat : skinMat;

    const uArmGeo = new THREE.CylinderGeometry(0.046, 0.04, 0.25 * heightScale, 10);
    const fArmGeo = new THREE.CylinderGeometry(0.038, 0.031, 0.23 * heightScale, 10);
    const gloveMat = outfit.accGloves ? accentMat : skinMat;
    const handGeo = new THREE.SphereGeometry(0.036, 10, 10);

    for (const [uSlot, fSlot, hSlot] of [
      [upperArmLSlot, forearmLSlot, handLSlot],
      [upperArmRSlot, forearmRSlot, handRSlot],
    ]) {
      const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), sleeveMat);
      const uMesh = new THREE.Mesh(uArmGeo, sleeveMat);
      uMesh.position.y = -0.13 * heightScale;
      uSlot.add(shCap, uMesh);

      const elCap = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), foreSleeveMat);
      const fMesh = new THREE.Mesh(fArmGeo, foreSleeveMat);
      fMesh.position.y = -0.12 * heightScale;
      fSlot.add(elCap, fMesh);

      const hMesh = new THREE.Mesh(handGeo, gloveMat);
      hMesh.scale.set(0.85, 1.25, 0.65);
      hMesh.position.y = -0.025;
      hSlot.add(hMesh);
    }

    // 4. Legs & Shoes
    clearGroup(thighLSlot);
    clearGroup(thighRSlot);
    clearGroup(shinLSlot);
    clearGroup(shinRSlot);
    clearGroup(footLSlot);
    clearGroup(footRSlot);

    const thighGeo = new THREE.CylinderGeometry(0.072, 0.056, 0.42 * heightScale, 12);
    const shinGeo = new THREE.CylinderGeometry(0.054, 0.042, 0.4 * heightScale, 12);
    for (const [tSlot, sSlot] of [[thighLSlot, shinLSlot], [thighRSlot, shinRSlot]]) {
      const tm = new THREE.Mesh(thighGeo, activeBotMat);
      tm.position.y = -0.21 * heightScale;
      tSlot.add(tm);
      const sm = new THREE.Mesh(shinGeo, activeBotMat);
      sm.position.y = -0.2 * heightScale;
      sSlot.add(sm);
      if (outfit.bottom === 'track_pants' || isSuit) {
        const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.38 * heightScale, 0.025), accentMat);
        sideStripe.position.set(tSlot === thighLSlot ? -0.062 : 0.062, -0.21 * heightScale, 0);
        tSlot.add(sideStripe);
      }
      if (outfit.bottom === 'cargo') {
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.08), activeBotMat);
        pocket.position.set(tSlot === thighLSlot ? -0.065 : 0.065, -0.22 * heightScale, 0);
        tSlot.add(pocket);
      }
    }

    const shoeHeight = outfit.shoes === 'racing_boots' || outfit.shoes === 'combat_boots' ? 0.13 : 0.075;
    for (const fSlot of [footLSlot, footRSlot]) {
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.028, 0.21), darkMat);
      sole.position.set(0, -0.035, 0.04);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.09, shoeHeight, 0.19), shoeMat);
      upper.position.set(0, shoeHeight * 0.5 - 0.025, 0.03);
      fSlot.add(sole, upper);
    }

    // 5. Headgear (7 styles)
    clearGroup(headgearSlot);
    const hg = outfit.headgear || 'none';
    if (hg === 'cap') {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.126, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), accentMat);
      crown.position.set(0, 0.085, 0);
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.016, 0.11), accentMat);
      brim.position.set(0, 0.095, 0.12);
      brim.rotation.x = 0.12;
      headgearSlot.add(crown, brim);
    } else if (hg === 'beanie') {
      const bean = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), accentMat);
      bean.position.set(0, 0.09, -0.005);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 18), accentMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, 0.095, 0);
      headgearSlot.add(bean, cuff);
    } else if (hg === 'helmet') {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.148, 18, 14), topMat);
      shell.scale.set(0.96, 1.05, 1.08);
      shell.position.set(0, 0.068, 0.01);
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.145, 0.075, 16, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
        new THREE.MeshPhysicalMaterial({ color: 0x090d16, emissive: 0x38bdf8, emissiveIntensity: 0.25, metalness: 0.9, roughness: 0.08 })
      );
      visor.position.set(0, 0.072, 0.018);
      headgearSlot.add(shell, visor);
    } else if (hg === 'visor') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.012, 6, 18), accentMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.095, 0);
      const shield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.125, 0.125, 0.055, 14, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
        new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.35, metalness: 0.85, roughness: 0.08, transparent: true, opacity: 0.78 })
      );
      shield.position.set(0, 0.076, 0.01);
      headgearSlot.add(band, shield);
    } else if (hg === 'bandana' || hg === 'headband') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.018, 8, 18), accentMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, 0.105, 0);
      headgearSlot.add(band);
    }

    // 6. Accessories (sunglasses, watch, chain, earrings, gaming headset)
    clearGroup(faceAccSlot);
    clearGroup(neckAccSlot);
    clearGroup(wristAccSlot);
    if (outfit.accSunglasses) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.025), darkMat);
      frame.position.set(0, 0.082, 0.112);
      faceAccSlot.add(frame);
    }
    if (outfit.accHeadset) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.012, 6, 16, Math.PI), darkMat);
      arc.position.set(0, 0.085, 0);
      const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), accentMat);
      cupL.rotation.z = Math.PI / 2;
      cupL.position.set(-0.125, 0.055, 0);
      const cupR = cupL.clone();
      cupR.position.x = 0.125;
      faceAccSlot.add(arc, cupL, cupR);
    }
    if (outfit.accEarrings) {
      const earGeo = new THREE.TorusGeometry(0.014, 0.004, 6, 10);
      const eL = new THREE.Mesh(earGeo, goldMat);
      eL.position.set(-0.112, 0.035, 0);
      eL.rotation.y = Math.PI / 2;
      const eR = eL.clone();
      eR.position.x = 0.112;
      faceAccSlot.add(eL, eR);
    }
    if (outfit.accChain) {
      const ch = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 6, 16), goldMat);
      ch.rotation.x = Math.PI * 0.48;
      ch.position.set(0, 0.22 * heightScale, 0.025);
      neckAccSlot.add(ch);
    }
    if (outfit.accWatch) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.025, 12), metalMat);
      watch.position.set(0, 0.02, 0);
      wristAccSlot.add(watch);
    }

    root.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
  }

  applyOutfit(profile.defaultOutfit);

  return {
    root,
    joints: {
      hips,
      spine,
      chest,
      neck,
      head,
      shoulderL,
      shoulderR,
      upperArmL,
      upperArmR,
      forearmL,
      forearmR,
      handL,
      handR,
      thighL,
      thighR,
      shinL,
      shinR,
      footL,
      footR,
      hairTailL,
      hairTailR,
    },
    getFaceParts: () => ({ eyelidL, eyelidR, irisL, irisR }),
    phoneGroup,
    applyOutfit,
    baseHipY: 0.96 * heightScale,
  };
}
