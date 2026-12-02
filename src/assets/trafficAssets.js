import * as THREE from 'three';

let trafficAoMat = null;
function getTrafficAoMaterial() {
  if (!trafficAoMat) {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 256;
    aoCanvas.height = 512;
    const tex = new THREE.CanvasTexture(aoCanvas);
    trafficAoMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    const img = new Image();
    img.src = './assets/textures/ferrari_ao.png';
    img.onload = () => {
      const ctx = aoCanvas.getContext('2d');
      ctx.drawImage(img, 0, 0, aoCanvas.width, aoCanvas.height);
      const id = ctx.getImageData(0, 0, aoCanvas.width, aoCanvas.height);
      const data = id.data;
      for (let i = 0; i < data.length; i += 4) {
        const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = Math.round(Math.max(0, 255 - lum) * 0.92);
      }
      ctx.putImageData(id, 0, 0);
      tex.needsUpdate = true;
    };
  }
  return trafficAoMat;
}

function createExtrudedSilhouette(points, width, bevelSize = 0.08, bevelThickness = 0.12) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function createTrafficWheel(radius, width, tireMat, rimMat) {
  const wGroup = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 22), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  wGroup.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.64, radius * 0.64, width + 0.02, 16), rimMat);
  rim.rotation.z = Math.PI / 2;
  wGroup.add(rim);

  const spokeGeo = new THREE.BoxGeometry(width + 0.03, radius * 1.18, 0.06);
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.Mesh(spokeGeo, rimMat);
    sp.rotation.x = (i * Math.PI) / 5;
    wGroup.add(sp);
  }
  return wGroup;
}

const TRAFFIC_COLORS = [
  0xdc2626, // Carmine Red
  0x1d4ed8, // Cobalt Metallic
  0xe2e8f0, // Pearl White
  0xf59e0b, // Tangerine Gold
  0x0f766e, // Deep Emerald
  0x334155, // Gunmetal Slate
  0x7c3aed, // Ultraviolet
  0xf8fafc, // Frost Silver
];

/**
 * Photorealistic Lofted Traffic Fleet (Coupe, Sedan, SUV, Heavy Rig)
 * featuring baked Ground Contact AO shadows, metallic clearcoat paint,
 * tinted glass reflections, spoke wheels & turn indicator clusters.
 */
export function createTrafficVehicle(envMap) {
  const roll = Math.random();
  const type = roll < 0.16 ? 'truck' : roll < 0.44 ? 'suv' : roll < 0.72 ? 'sedan' : 'coupe';

  const group = new THREE.Group();
  const colorHex = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: type === 'truck' ? 0.38 : 0.72,
    roughness: type === 'truck' ? 0.35 : 0.18,
    clearcoat: type === 'truck' ? 0.25 : 0.95,
    clearcoatRoughness: 0.07,
    envMap,
    envMapIntensity: 1.2,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090f1a,
    metalness: 0.25,
    roughness: 0.05,
    clearcoat: 1.0,
    envMap,
    envMapIntensity: 1.8,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.18, envMap });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 2.2 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff1a1a, emissive: 0xee0000, emissiveIntensity: 2.0 });
  const blinkerMat = new THREE.MeshStandardMaterial({ color: 0xffa600, emissive: 0xff8800, emissiveIntensity: 2.8 });

  const wheels = [];
  let halfZ = 2.7;
  let speed = 0.78;
  let bodyW = 2.2;
  let rearZ = 2.6;
  let tailY = 0.85;

  // Ground Contact AO Shadow underneath every traffic vehicle
  const aoGeo = new THREE.PlaneGeometry(type === 'truck' ? 4.2 : 3.4, type === 'truck' ? 11.4 : 6.6);
  const aoShadow = new THREE.Mesh(aoGeo, getTrafficAoMaterial());
  aoShadow.rotation.x = -Math.PI / 2;
  aoShadow.position.set(0, 0.03, 0);
  group.add(aoShadow);

  if (type === 'truck') {
    speed = 0.52 + Math.random() * 0.16;
    halfZ = 4.9;
    bodyW = 2.7;
    rearZ = 4.92;
    tailY = 1.02;

    const containerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52, metalness: 0.15 });
    const container = new THREE.Mesh(new THREE.BoxGeometry(2.74, 2.72, 6.75), containerMat);
    container.position.set(0, 2.24, 1.48);
    container.castShadow = true;
    container.receiveShadow = true;
    group.add(container);

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.42, 9.4), darkTrimMat);
    chassis.position.set(0, 0.72, 0.1);
    group.add(chassis);

    const cabShape = [
      [-4.72, 0.56],
      [-2.15, 0.56],
      [-2.15, 3.3],
      [-3.55, 3.3],
      [-4.12, 2.15],
      [-4.72, 1.82],
    ];
    const cab = new THREE.Mesh(createExtrudedSilhouette(cabShape, 2.52, 0.08, 0.1), paintMat);
    cab.castShadow = true;
    group.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.92, 0.12), glassMat);
    windshield.position.set(0, 2.56, -3.9);
    windshield.rotation.x = -0.34;
    group.add(windshield);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.76, 0.12), darkTrimMat);
    grille.position.set(0, 1.25, -4.76);
    group.add(grille);

    const wPositions = [
      [-1.32, -3.55],
      [1.32, -3.55],
      [-1.34, 1.15],
      [1.34, 1.15],
      [-1.34, 3.45],
      [1.34, 3.45],
    ];
    for (const [wx, wz] of wPositions) {
      const w = createTrafficWheel(0.56, 0.38, tireMat, rimMat);
      w.position.set(wx, 0.56, wz);
      group.add(w);
      wheels.push(w);
    }
  } else {
    const isSuv = type === 'suv';
    const isCoupe = type === 'coupe';
    speed = isCoupe ? 0.92 + Math.random() * 0.25 : isSuv ? 0.68 + Math.random() * 0.22 : 0.76 + Math.random() * 0.22;
    halfZ = isCoupe ? 2.68 : isSuv ? 2.86 : 2.75;
    bodyW = isCoupe ? 2.22 : isSuv ? 2.34 : 2.2;
    rearZ = halfZ;
    tailY = isSuv ? 1.04 : 0.86;

    const lowerBody = isCoupe
      ? [
          [-2.68, 0.26],
          [2.64, 0.26],
          [2.68, 0.86],
          [2.15, 0.98],
          [-1.08, 0.96],
          [-2.38, 0.76],
          [-2.68, 0.54],
        ]
      : isSuv
        ? [
            [-2.82, 0.34],
            [2.78, 0.34],
            [2.82, 1.15],
            [2.52, 1.22],
            [-1.05, 1.2],
            [-2.58, 0.96],
            [-2.82, 0.68],
          ]
        : [
            [-2.74, 0.28],
            [2.7, 0.28],
            [2.74, 0.96],
            [2.32, 1.04],
            [-1.02, 1.02],
            [-2.48, 0.8],
            [-2.74, 0.56],
          ];

    const body = new THREE.Mesh(createExtrudedSilhouette(lowerBody, bodyW, 0.08, 0.12), paintMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const greenHouse = isCoupe
      ? [
          [-0.95, 0.92],
          [1.68, 0.94],
          [0.92, 1.46],
          [-0.25, 1.48],
        ]
      : isSuv
        ? [
            [-1.02, 1.15],
            [2.45, 1.16],
            [2.16, 1.88],
            [-0.45, 1.9],
          ]
        : [
            [-0.98, 0.98],
            [1.92, 1.0],
            [1.36, 1.58],
            [-0.3, 1.6],
          ];
    const cabin = new THREE.Mesh(createExtrudedSilhouette(greenHouse, bodyW * 0.84, 0.05, 0.09), glassMat);
    cabin.castShadow = true;
    group.add(cabin);

    // Sculpted side mirrors
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.16), paintMat);
      m.position.set(sx * (bodyW * 0.56), isSuv ? 1.25 : 1.04, -0.78);
      group.add(m);
    }

    // Recessed front aero grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.68, 0.24, 0.08), darkTrimMat);
    grille.position.set(0, isSuv ? 0.68 : 0.5, -rearZ - 0.05);
    group.add(grille);

    if (isCoupe) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyW * 0.92, 0.06, 0.34), darkTrimMat);
      wing.position.set(0, 1.18, rearZ - 0.16);
      group.add(wing);
    }

    const wheelY = isSuv ? 0.5 : 0.43;
    const wWidth = isCoupe ? 0.32 : 0.28;
    const xOff = bodyW * 0.53;
    for (const [wx, wz] of [
      [-xOff, -1.62],
      [xOff, -1.62],
      [-xOff, 1.66],
      [xOff, 1.66],
    ]) {
      const w = createTrafficWheel(wheelY, wWidth, tireMat, rimMat);
      w.position.set(wx, wheelY, wz);
      group.add(w);
      wheels.push(w);
    }
  }

  // Sharp LED Headlights & Taillights
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headMat);
    hl.position.set(sx * (bodyW * 0.35), type === 'truck' ? 0.92 : 0.72, -rearZ - 0.06);
    group.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.08), tailMat);
    tl.position.set(sx * (bodyW * 0.34), tailY, rearZ + 0.06);
    group.add(tl);
  }

  // Turn signals (amber blinkers)
  const leftSignal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.1), blinkerMat);
  leftSignal.position.set(-bodyW * 0.49, tailY, rearZ + 0.07);
  leftSignal.visible = false;
  group.add(leftSignal);

  const rightSignal = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.1), blinkerMat);
  rightSignal.position.set(bodyW * 0.49, tailY, rearZ + 0.07);
  rightSignal.visible = false;
  group.add(rightSignal);

  group.userData = {
    type,
    speed,
    laneX: 0,
    targetX: 0,
    laneTimer: 1.5 + Math.random() * 2.5,
    canWeave: type !== 'truck',
    honked: false,
    passed: false,
    wheels,
    halfZ,
    leftSignal,
    rightSignal,
  };

  return group;
}
