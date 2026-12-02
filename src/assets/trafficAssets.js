import * as THREE from 'three';

const TRAFFIC_COLORS = [
  0x1e3a8a, // Deep metallic navy
  0x475569, // Gunmetal slate
  0xe2e8f0, // Pearl white
  0x0f172a, // Obsidian black
  0x991b1b, // Crimson
  0x065f46, // British racing green
  0xb45309, // Copper bronze
  0x0369a1, // Cobalt blue
];

function extrudeCenteredProfile(shape, depth, bevelSize = 0.06, bevelThickness = 0.12) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function createTrafficWheel(radius, width, tireMat, rimMat) {
  const group = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  group.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 16), rimMat);
  rim.rotation.z = Math.PI / 2;
  group.add(rim);

  const spokeGeo = new THREE.BoxGeometry(width + 0.03, radius * 1.12, 0.05);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 4;
    group.add(spoke);
  }
  return group;
}

/**
 * Builds 4 detailed traffic vehicle classes: Coupe, Sedan, SUV, and 18-Wheeler Semi.
 * All vehicles face -Z (front) with tires grounded cleanly at local y = 0.
 */
export function createTrafficVehicle(envMap) {
  const group = new THREE.Group();
  const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
  const roll = Math.random();
  const type = roll < 0.2 ? 'truck' : roll < 0.48 ? 'suv' : roll < 0.76 ? 'sedan' : 'coupe';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.7,
    roughness: 0.2,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    envMap,
    envMapIntensity: 1.5,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.06,
    clearcoat: 1.0,
    envMap,
  });

  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.16, envMap });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.65, metalness: 0.2 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.2, envMap });

  let halfZ = 2.8;
  let tailZ = 2.86;
  let headZ = -2.86;
  let tailY = 0.85;
  let headY = 0.66;
  let wheelRadius = 0.44;
  let wheelX = 1.25;
  let wheelZList = [-1.75, 1.75];

  if (type === 'truck') {
    halfZ = 5.4;
    tailZ = 5.45;
    headZ = -5.15;
    tailY = 1.0;
    headY = 0.92;
    wheelRadius = 0.54;
    wheelX = 1.38;
    wheelZList = [-3.9, -1.2, 2.8, 4.1];

    // Heavy sleeper cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.35, 2.8), paintMat);
    cab.position.set(0, 1.75, -3.55);
    cab.castShadow = true;
    group.add(cab);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.25, 1.35), paintMat);
    hood.position.set(0, 1.2, -4.45);
    hood.castShadow = true;
    group.add(hood);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 0.14), chromeMat);
    grille.position.set(0, 1.15, -5.12);
    group.add(grille);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.35, 0.25), chromeMat);
    bumper.position.set(0, 0.54, -5.14);
    group.add(bumper);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 0.12), glassMat);
    windshield.position.set(0, 2.28, -4.22);
    windshield.rotation.x = -0.15;
    group.add(windshield);

    // Twin chrome exhaust stacks
    for (const sx of [-1.25, 1.25]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 10), chromeMat);
      stack.position.set(sx, 2.2, -2.18);
      group.add(stack);
    }

    // Chassis frame + cargo trailer
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.35, 9.5), darkTrimMat);
    frame.position.set(0, 0.72, 0.3);
    group.add(frame);

    const trailerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.18 });
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(3.05, 3.05, 7.6), trailerMat);
    trailer.position.set(0, 2.45, 1.62);
    trailer.castShadow = true;
    trailer.receiveShadow = true;
    group.add(trailer);

    // Side amber marker lights on trailer
    const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.5 });
    for (const sx of [-1.54, 1.54]) {
      for (const sz of [-1.5, 1.5, 4.8]) {
        const marker = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.25), amberMat);
        marker.position.set(sx, 1.05, sz);
        group.add(marker);
      }
    }
  } else if (type === 'suv') {
    halfZ = 2.85;
    tailZ = 2.92;
    headZ = -2.92;
    tailY = 1.02;
    headY = 0.82;
    wheelRadius = 0.48;
    wheelX = 1.28;
    wheelZList = [-1.72, 1.72];

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.8, 0.34);
    bodyShape.lineTo(2.8, 0.34);
    bodyShape.lineTo(2.86, 1.15);
    bodyShape.lineTo(2.68, 1.72);
    bodyShape.lineTo(1.2, 1.82);
    bodyShape.lineTo(-0.7, 1.82);
    bodyShape.lineTo(-1.55, 1.22);
    bodyShape.lineTo(-2.78, 1.08);
    bodyShape.lineTo(-2.85, 0.62);
    bodyShape.closePath();

    const body = new THREE.Mesh(extrudeCenteredProfile(bodyShape, 2.28, 0.07, 0.12), paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.54, 2.75), glassMat);
    glass.position.set(0, 1.46, 0.45);
    group.add(glass);

    // Roof rack rails
    for (const rx of [-0.85, 0.85]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.2), chromeMat);
      rail.position.set(rx, 1.94, 0.6);
      group.add(rail);
    }
  } else if (type === 'sedan') {
    halfZ = 2.75;
    tailZ = 2.84;
    headZ = -2.84;
    tailY = 0.86;
    headY = 0.68;
    wheelRadius = 0.42;
    wheelX = 1.22;
    wheelZList = [-1.68, 1.68];

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.75, 0.28);
    bodyShape.lineTo(2.75, 0.28);
    bodyShape.lineTo(2.8, 0.96);
    bodyShape.lineTo(1.85, 1.04);
    bodyShape.lineTo(1.05, 1.48);
    bodyShape.lineTo(-0.55, 1.5);
    bodyShape.lineTo(-1.35, 1.02);
    bodyShape.lineTo(-2.7, 0.86);
    bodyShape.lineTo(-2.78, 0.54);
    bodyShape.closePath();

    const body = new THREE.Mesh(extrudeCenteredProfile(bodyShape, 2.18, 0.06, 0.12), paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.46, 2.15), glassMat);
    glass.position.set(0, 1.25, 0.2);
    group.add(glass);
  } else {
    // Sports coupe
    halfZ = 2.65;
    tailZ = 2.74;
    headZ = -2.74;
    tailY = 0.84;
    headY = 0.62;
    wheelRadius = 0.42;
    wheelX = 1.24;
    wheelZList = [-1.62, 1.62];

    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-2.65, 0.26);
    bodyShape.lineTo(2.65, 0.26);
    bodyShape.lineTo(2.7, 0.96);
    bodyShape.lineTo(1.7, 1.04);
    bodyShape.lineTo(0.85, 1.38);
    bodyShape.lineTo(-0.4, 1.4);
    bodyShape.lineTo(-1.25, 0.96);
    bodyShape.lineTo(-2.62, 0.78);
    bodyShape.lineTo(-2.68, 0.5);
    bodyShape.closePath();

    const body = new THREE.Mesh(extrudeCenteredProfile(bodyShape, 2.22, 0.06, 0.12), paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.4, 1.85), glassMat);
    glass.position.set(0, 1.18, 0.22);
    group.add(glass);
  }

  // Wheels grounded cleanly at y = wheelRadius
  const wheels = [];
  for (const wx of [-wheelX, wheelX]) {
    for (const wz of wheelZList) {
      const w = createTrafficWheel(wheelRadius, 0.36, tireMat, rimMat);
      w.position.set(wx, wheelRadius, wz);
      group.add(w);
      wheels.push(w);
    }
  }

  // Side mirrors, front grille, roof shark-fin, exhausts & rear license plate (non-trucks)
  if (type !== 'truck') {
    for (const mx of [-1.24, 1.24]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.18), paintMat);
      mirror.position.set(mx, headY + 0.36, -0.78);
      group.add(mirror);
    }

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.12), darkTrimMat);
    grille.position.set(0, headY - 0.14, headZ + 0.02);
    group.add(grille);

    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.24), darkTrimMat);
    sharkFin.position.set(0, type === 'suv' ? 1.94 : 1.56, 1.0);
    sharkFin.rotation.x = -0.35;
    group.add(sharkFin);

    for (const ex of [-0.62, 0.62]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 10), chromeMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.34, tailZ - 0.02);
      group.add(pipe);
    }
  }

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.18, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
  );
  plate.position.set(0, tailY - 0.18, tailZ);
  group.add(plate);

  // Glowing LED Taillights
  const tMat = new THREE.MeshStandardMaterial({
    color: 0xff1a1a,
    emissive: 0xff0000,
    emissiveIntensity: 1.9,
  });
  for (const tx of [-0.88, 0.88]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.1), tMat);
    tl.position.set(tx, tailY, tailZ);
    group.add(tl);
  }

  // Blinking amber turn-signal indicators (left & right)
  const signalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.5,
  });
  const leftSignal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.11), signalMat);
  leftSignal.position.set(-1.12, tailY - 0.1, tailZ);
  leftSignal.visible = false;
  group.add(leftSignal);

  const rightSignal = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.11), signalMat);
  rightSignal.position.set(1.12, tailY - 0.1, tailZ);
  rightSignal.visible = false;
  group.add(rightSignal);

  // Front Headlights
  const hMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffbeb,
    emissiveIntensity: 2.4,
  });
  for (const hx of [-0.85, 0.85]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.15, 0.1), hMat);
    hl.position.set(hx, headY, headZ);
    group.add(hl);
  }

  group.userData = {
    speed: type === 'truck' ? 0.24 + Math.random() * 0.1 : 0.28 + Math.random() * 0.2,
    type,
    halfZ,
    wheels,
    leftSignal,
    rightSignal,
    passed: false,
    honked: false,
    laneX: 0,
    z: -500,
    targetX: 0,
    laneTimer: 1.5 + Math.random() * 3.5,
    canWeave: type !== 'truck' && Math.random() < 0.55,
  };

  return group;
}
