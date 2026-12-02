import * as THREE from 'three';

function createSupercarWheel(radius, width, tireMat, rimMat, rotorMat, caliperMat, isLeft) {
  const steerPivot = new THREE.Group();
  const spinGroup = new THREE.Group();

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 32), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spinGroup.add(tire);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.02, 24), rimMat);
  barrel.rotation.z = Math.PI / 2;
  spinGroup.add(barrel);

  const spokeGeo = new THREE.BoxGeometry(width + 0.04, radius * 1.24, 0.055);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    spinGroup.add(spoke);
  }

  const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, width + 0.06, 12), caliperMat);
  hubCap.rotation.z = Math.PI / 2;
  spinGroup.add(hubCap);

  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.08, 24), rotorMat);
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = isLeft ? 0.08 : -0.08;
  spinGroup.add(rotor);

  steerPivot.add(spinGroup);

  const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.18), caliperMat);
  caliper.position.set(isLeft ? 0.08 : -0.08, 0.14, 0.18);
  steerPivot.add(caliper);

  return { steerPivot, spinGroup };
}

function extrudeCenteredProfile(shape, depth, bevelSize = 0.08, bevelThickness = 0.14) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
    curveSegments: 20,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Hyper-detailed "Nitro X-GT" Supercar with active suspension chassis group,
 * visible V12 engine bay under glass, cockpit steering wheel & dash,
 * A/B/C window pillars, side mirrors with indicators, and quad exhausts.
 */
export function createPlayerSupercarAsset(envMap, carbonPBR, glowTexture) {
  const carGroup = new THREE.Group();
  const bodySuspGroup = new THREE.Group();
  carGroup.add(bodySuspGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xb91c1c,
    metalness: 0.82,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMap,
    envMapIntensity: 1.9,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.2,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.68,
    envMap,
    envMapIntensity: 2.2,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonPBR.map,
    normalMap: carbonPBR.normalMap,
    roughness: 0.32,
    metalness: 0.45,
  });

  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.14, envMap });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.3 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.5, roughness: 0.25 });

  // 1. Main sculpted aerodynamic body
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-3.0, 0.28);
  bodyShape.lineTo(2.92, 0.28);
  bodyShape.lineTo(3.04, 0.54);
  bodyShape.lineTo(2.88, 1.0);
  bodyShape.lineTo(1.75, 1.08);
  bodyShape.bezierCurveTo(1.2, 1.12, 0.5, 1.12, -0.8, 1.06);
  bodyShape.bezierCurveTo(-1.8, 1.0, -2.55, 0.86, -3.05, 0.56);
  bodyShape.closePath();

  const bodyMesh = new THREE.Mesh(extrudeCenteredProfile(bodyShape, 2.38, 0.08, 0.16), paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodySuspGroup.add(bodyMesh);

  // Front hood aero extractors & sculpted nose grille
  for (const vx of [-0.55, 0.55]) {
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.65), carbonMat);
    hoodVent.position.set(vx, 0.96, -1.9);
    hoodVent.rotation.x = -0.14;
    bodySuspGroup.add(hoodVent);
  }
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.28, 0.12), carbonMat);
  frontGrille.position.set(0, 0.44, -3.05);
  bodySuspGroup.add(frontGrille);

  // Widebody sculpted front & rear fender haunches + door handle recesses + carbon side intakes
  for (const fx of [-1.22, 1.22]) {
    const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 1.85), paintMat);
    rearHaunch.position.set(fx, 0.78, 1.75);
    rearHaunch.castShadow = true;
    bodySuspGroup.add(rearHaunch);

    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 1.65), paintMat);
    frontFender.position.set(fx, 0.68, -1.85);
    frontFender.castShadow = true;
    bodySuspGroup.add(frontFender);

    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 1.05), carbonMat);
    sideIntake.position.set(fx * 1.07, 0.74, 0.55);
    bodySuspGroup.add(sideIntake);

    // Door crease & handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.24), carbonMat);
    handle.position.set(fx * 1.04, 0.94, 0.1);
    bodySuspGroup.add(handle);
  }

  // 2. Sculpted fastback glass canopy + painted roof panel + A-pillars + roof scoop
  const canopyShape = new THREE.Shape();
  canopyShape.moveTo(-1.45, 0.98);
  canopyShape.bezierCurveTo(-0.95, 1.44, -0.35, 1.48, 0.35, 1.46);
  canopyShape.bezierCurveTo(1.05, 1.42, 1.55, 1.18, 1.95, 1.02);
  canopyShape.closePath();

  const canopyMesh = new THREE.Mesh(extrudeCenteredProfile(canopyShape, 1.84, 0.05, 0.12), glassMat);
  canopyMesh.castShadow = true;
  bodySuspGroup.add(canopyMesh);

  const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.95), carbonMat);
  roofPanel.position.set(0, 1.48, 0.0);
  bodySuspGroup.add(roofPanel);

  const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.65), carbonMat);
  roofScoop.position.set(0, 1.54, 0.25);
  bodySuspGroup.add(roofScoop);

  for (const px of [-0.88, 0.88]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.92), carbonMat);
    aPillar.position.set(px, 1.2, -0.82);
    aPillar.rotation.x = 0.45;
    bodySuspGroup.add(aPillar);
  }

  // Slatted rear engine louvers + visible V12 twin-turbo engine bay underneath!
  const engineBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.24, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.25 })
  );
  engineBlock.position.set(0, 1.12, 1.5);
  bodySuspGroup.add(engineBlock);
  for (const vx of [-0.32, 0.32]) {
    const valveCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 0.85),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.4, roughness: 0.35 })
    );
    valveCover.position.set(vx, 1.24, 1.5);
    bodySuspGroup.add(valveCover);
  }

  for (let i = 0; i < 5; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.16), carbonMat);
    louver.position.set(0, 1.35 - i * 0.065, 1.35 + i * 0.25);
    louver.rotation.x = 0.22;
    bodySuspGroup.add(louver);
  }

  // 3. Detailed Cockpit (Seats, Steering Wheel, Digital Dash Glow)
  for (const sx of [-0.42, 0.42]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.58, 0.5), interiorMat);
    seat.position.set(sx, 1.06, 0.32);
    seat.rotation.x = 0.2;
    bodySuspGroup.add(seat);
  }
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.26, 0.45), interiorMat);
  dash.position.set(0, 1.05, -0.75);
  bodySuspGroup.add(dash);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16), carbonMat);
  steeringWheel.position.set(-0.42, 1.14, -0.5);
  steeringWheel.rotation.x = 0.3;
  bodySuspGroup.add(steeringWheel);

  const cluster = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.1, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  cluster.position.set(-0.42, 1.16, -0.68);
  bodySuspGroup.add(cluster);

  // 4. Carbon fiber aero package (splitter, skirts, mirrors with indicator, diffuser, GT wing)
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.08, 0.68), carbonMat);
  splitter.position.set(0, 0.26, -2.96);
  bodySuspGroup.add(splitter);

  const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.5 });
  for (const sx of [-1.42, 1.42]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 3.3), carbonMat);
    skirt.position.set(sx, 0.27, 0.0);
    bodySuspGroup.add(skirt);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.12), carbonMat);
    mirrorArm.position.set(sx * 1.02, 1.08, -0.75);
    bodySuspGroup.add(mirrorArm);

    const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), paintMat);
    mirrorPod.position.set(sx * 1.1, 1.12, -0.72);
    bodySuspGroup.add(mirrorPod);

    const mirrorLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.04), indicatorMat);
    mirrorLed.position.set(sx * 1.12, 1.12, -0.83);
    bodySuspGroup.add(mirrorLed);
  }

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 0.42), carbonMat);
  diffuser.position.set(0, 0.34, 2.98);
  bodySuspGroup.add(diffuser);
  for (const fx of [-0.8, -0.4, 0, 0.4, 0.8]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.45), carbonMat);
    fin.position.set(fx, 0.32, 3.0);
    bodySuspGroup.add(fin);
  }

  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.08, 0.56), carbonMat);
  wing.position.set(0, 1.56, 2.82);
  wing.rotation.x = 0.1;
  wing.castShadow = true;
  bodySuspGroup.add(wing);

  for (const wx of [-1.42, 1.42]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.68), carbonMat);
    endplate.position.set(wx, 1.54, 2.82);
    bodySuspGroup.add(endplate);
  }
  for (const sx of [-0.82, 0.82]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.28), carbonMat);
    strut.position.set(sx, 1.28, 2.75);
    bodySuspGroup.add(strut);
  }

  // 5. Quad Titanium Exhausts
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.15, envMap });
  for (const ex of [-0.86, -0.62, 0.62, 0.86]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 16), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.38, 3.12);
    bodySuspGroup.add(pipe);
  }

  // 6. Sculpted Rear Fascia, Dual LED Taillight Blades, F1 Diffuser Light & License Plate
  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.44, 0.16), carbonMat);
  rearFascia.position.set(0, 0.76, 3.03);
  bodySuspGroup.add(rearFascia);

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1111,
    emissive: 0xff0000,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  for (const side of [-1, 1]) {
    const outerLed = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.09), tailLightMat);
    outerLed.position.set(side * 0.94, 0.87, 3.11);
    outerLed.rotation.z = side * -0.08;
    bodySuspGroup.add(outerLed);

    const lowerLed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.065, 0.09), tailLightMat);
    lowerLed.position.set(side * 0.96, 0.73, 3.11);
    bodySuspGroup.add(lowerLed);
  }

  const centerBrake = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.08), tailLightMat);
  centerBrake.position.set(0, 1.03, 2.98);
  bodySuspGroup.add(centerBrake);

  const f1RainLight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), tailLightMat);
  f1RainLight.position.set(0, 0.36, 3.21);
  bodySuspGroup.add(f1RainLight);

  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 256;
  plateCanvas.height = 96;
  const pctx = plateCanvas.getContext('2d');
  pctx.fillStyle = '#0f172a';
  pctx.fillRect(0, 0, 256, 96);
  pctx.strokeStyle = '#38bdf8';
  pctx.lineWidth = 6;
  pctx.strokeRect(4, 4, 248, 88);
  pctx.fillStyle = '#f8fafc';
  pctx.font = 'bold 44px Arial, sans-serif';
  pctx.textAlign = 'center';
  pctx.fillText('NITRO X', 128, 63);
  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.64, 0.22, 0.06),
    new THREE.MeshStandardMaterial({ map: plateTex, emissiveMap: plateTex, emissive: 0xffffff, emissiveIntensity: 0.45 })
  );
  plateMesh.position.set(0, 0.68, 3.11);
  bodySuspGroup.add(plateMesh);

  // 7. LED Matrix Headlights + DRLs + SpotLight Beams
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.2,
  });
  const headSpotLights = [];
  for (const hx of [-1.02, 1.02]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.12), headLightMat);
    lens.position.set(hx, 0.64, -3.08);
    bodySuspGroup.add(lens);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.06), headLightMat);
    drl.position.set(hx, 0.56, -3.11);
    bodySuspGroup.add(drl);

    const spot = new THREE.SpotLight(0xf0f7ff, 0.4, 240, Math.PI / 5, 0.52, 1.2);
    spot.position.set(hx, 0.72, -3.0);
    spot.target.position.set(hx * 1.25, 0.0, -70);
    carGroup.add(spot);
    carGroup.add(spot.target);
    headSpotLights.push(spot);

    if (glowTexture) {
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(1.5, 1.5, 1);
      sprite.position.set(hx, 0.64, -3.22);
      bodySuspGroup.add(sprite);
    }
  }

  // 8. 4 Wheels grounded cleanly at y = wheelRadius (0.46)
  const frontSteerPivots = [];
  const spinWheels = [];
  const wheelRadius = 0.46;

  for (const [wx, isLeft] of [[-1.34, true], [1.34, false]]) {
    for (const [wz, isFront] of [[-1.88, true], [1.92, false]]) {
      const { steerPivot, spinGroup } = createSupercarWheel(
        wheelRadius,
        0.4,
        tireMat,
        rimMat,
        rotorMat,
        caliperMat,
        isLeft
      );
      steerPivot.position.set(wx, wheelRadius, wz);
      carGroup.add(steerPivot);
      spinWheels.push(spinGroup);
      if (isFront) frontSteerPivots.push(steerPivot);
    }
  }

  return {
    carGroup,
    bodySuspGroup,
    spinWheels,
    frontSteerPivots,
    tailLightMat,
    headSpotLights,
  };
}
