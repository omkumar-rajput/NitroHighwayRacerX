import * as THREE from 'three';

/**
 * Animated 3D Driver / Rider standing beside the car in the Garage Showcase,
 * switchable between Male and Female racing characters with helmet in hand.
 */
export function createRiderAsset(scene) {
  const riderGroup = new THREE.Group();
  riderGroup.visible = false;
  scene.add(riderGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.65 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    metalness: 0.75,
    roughness: 0.1,
    clearcoat: 1.0,
  });

  function buildBody(gender) {
    const g = new THREE.Group();
    const isFemale = gender === 'female';

    const suitMat = new THREE.MeshStandardMaterial({
      color: isFemale ? 0xbe123c : 0x1d4ed8,
      roughness: 0.45,
      metalness: 0.18,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isFemale ? 0xf8fafc : 0x38bdf8,
      roughness: 0.35,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: isFemale ? 0x451a03 : 0x1e293b,
      roughness: 0.8,
    });

    // Legs & racing boots
    const legSpan = isFemale ? 0.13 : 0.16;
    const legRadius = isFemale ? 0.085 : 0.105;
    for (const side of [-1, 1]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.28), bootMat);
      boot.position.set(side * legSpan, 0.11, 0.04);
      boot.castShadow = true;
      g.add(boot);

      const leg = new THREE.Mesh(new THREE.CylinderGeometry(legRadius, legRadius * 0.85, 0.78, 12), suitMat);
      leg.position.set(side * legSpan, 0.56, 0);
      leg.castShadow = true;
      g.add(leg);
    }

    // Belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.34 : 0.42, 0.08, 0.24), trimMat);
    belt.position.y = 0.96;
    g.add(belt);

    // Torso (tailored silhouette per gender)
    const upperTorso = new THREE.Group();
    const chestW = isFemale ? 0.38 : 0.52;
    const waistW = isFemale ? 0.28 : 0.4;
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(chestW * 0.52, waistW * 0.52, 0.54, 14), suitMat);
    chest.scale.set(1.0, 1.0, 0.58);
    chest.position.y = 1.24;
    chest.castShadow = true;
    upperTorso.add(chest);

    // Racing suit center stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.27), trimMat);
    stripe.position.y = 1.24;
    upperTorso.add(stripe);

    // Arms (right arm relaxed by side, left arm cradling racing helmet)
    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.56, 10), suitMat);
    rightArm.position.set(-chestW * 0.58, 1.21, 0);
    rightArm.rotation.z = 0.14;
    rightArm.castShadow = true;
    upperTorso.add(rightArm);

    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.52, 10), suitMat);
    leftArm.position.set(chestW * 0.58, 1.18, 0.08);
    leftArm.rotation.z = -0.32;
    leftArm.rotation.x = -0.4;
    leftArm.castShadow = true;
    upperTorso.add(leftArm);

    // Held Racing Helmet tucked against left hip
    const heldHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), trimMat);
    heldHelmet.position.set(chestW * 0.72, 0.96, 0.16);
    heldHelmet.castShadow = true;
    upperTorso.add(heldHelmet);
    const heldVisor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), visorMat);
    heldVisor.position.set(chestW * 0.72, 0.98, 0.29);
    upperTorso.add(heldVisor);

    // Neck & Head
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 0.12, 10), skinMat);
    neck.position.y = 1.54;
    upperTorso.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.y = 1.71;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), skinMat);
    head.castShadow = true;
    headGroup.add(head);

    // Aviator sunglasses
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.055, 0.08), bootMat);
    shades.position.set(0, 0.02, 0.12);
    headGroup.add(shades);

    // Hair styling
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairCap.position.y = 0.02;
    hairCap.rotation.x = -0.22;
    headGroup.add(hairCap);

    if (isFemale) {
      const ponytail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 10), hairMat);
      ponytail.position.set(0, -0.05, -0.18);
      ponytail.rotation.x = 0.65;
      headGroup.add(ponytail);
    }

    upperTorso.add(headGroup);
    g.add(upperTorso);
    g.userData = { upperTorso, headGroup };
    return g;
  }

  const maleModel = buildBody('male');
  const femaleModel = buildBody('female');
  femaleModel.visible = false;
  riderGroup.add(maleModel);
  riderGroup.add(femaleModel);

  let activeGender = 'male';
  let animTime = 0;

  function setGender(gender) {
    activeGender = gender === 'female' ? 'female' : 'male';
    maleModel.visible = activeGender === 'male';
    femaleModel.visible = activeGender === 'female';
  }

  function updateShowcase(frame, dt) {
    animTime += dt;
    riderGroup.visible = true;

    // Stand right beside the driver-side door facing slightly toward camera
    const sideOffset = -2.42;
    riderGroup.position.set(
      frame.x + sideOffset,
      frame.y - sideOffset * frame.bank,
      -0.25
    );
    riderGroup.rotation.set(frame.pitch, frame.yaw + 0.35, -frame.bank);

    const activeModel = activeGender === 'female' ? femaleModel : maleModel;
    const { upperTorso, headGroup } = activeModel.userData;
    upperTorso.position.y = Math.sin(animTime * 2.4) * 0.015;
    headGroup.rotation.y = Math.sin(animTime * 1.1) * 0.18;
  }

  function hide() {
    riderGroup.visible = false;
  }

  return { setGender, updateShowcase, hide };
}
