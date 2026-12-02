import * as THREE from 'three';

function createSupercarWheel(radius, width, tireMat, rimMat, rotorMat, caliperMat, isLeft) {
  const steerPivot = new THREE.Group();
  const spinGroup = new THREE.Group();

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 28), tireMat);
  tire.rotation.z = Math.PI / 2;
  tire.castShadow = true;
  spinGroup.add(tire);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.02, 20), rimMat);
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

  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, 0.08, 20), rotorMat);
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
    curveSegments: 18,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

/**
 * Hyper-detailed customizable Supercar/Hypercar with true hollow driver cockpit,
 * animated rotating racing steering wheel, front windshield glass,
 * sculpted hood + mirrors visible from Driver & Bonnet views, V12 bay,
 * and live-switchable 5-car body & aero kits (`applyCarConfig`).
 */
export function createPlayerSupercarAsset(envMap, carbonPBR, glowTexture, carConfig = null, isRival = false) {
  const carGroup = new THREE.Group();
  const bodySuspGroup = new THREE.Group();
  carGroup.add(bodySuspGroup);

  const initPaint = carConfig ? carConfig.paintHex : 0xb91c1c;
  const initAccent = carConfig ? carConfig.accentHex : 0xf97316;
  const initCaliper = carConfig ? carConfig.caliperHex : 0xf59e0b;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: initPaint,
    metalness: 0.82,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMap,
    envMapIntensity: 1.75,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: initAccent,
    emissive: initAccent,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.5,
  });

  const windshieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.15,
    roughness: 0.04,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.28,
    envMap,
    envMapIntensity: 1.8,
  });

  const rearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    metalness: 0.35,
    roughness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.65,
    envMap,
    envMapIntensity: 2.0,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonPBR.map,
    normalMap: carbonPBR.normalMap,
    roughness: 0.34,
    metalness: 0.42,
  });

  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.88 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.94, roughness: 0.14, envMap });
  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.3 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: initCaliper, metalness: 0.5, roughness: 0.25 });

  // 1. Main sculpted aerodynamic body
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-3.0, 0.28);
  bodyShape.lineTo(2.92, 0.28);
  bodyShape.lineTo(3.04, 0.54);
  bodyShape.lineTo(2.88, 1.0);
  bodyShape.lineTo(1.75, 1.06);
  bodyShape.bezierCurveTo(1.2, 1.08, 0.5, 1.06, -0.85, 1.0);
  bodyShape.bezierCurveTo(-1.85, 0.96, -2.55, 0.84, -3.05, 0.56);
  bodyShape.closePath();

  const bodyMesh = new THREE.Mesh(extrudeCenteredProfile(bodyShape, 2.38, 0.08, 0.16), paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodySuspGroup.add(bodyMesh);

  // Sculpted Hood Aero Vents & Nose Grille (clearly visible from Bonnet & Driver cam)
  for (const vx of [-0.55, 0.55]) {
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.72), carbonMat);
    hoodVent.position.set(vx, 0.94, -1.92);
    hoodVent.rotation.x = -0.14;
    bodySuspGroup.add(hoodVent);
  }
  const hoodCenterCrease = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.75), accentMat);
  hoodCenterCrease.position.set(0, 0.935, -2.0);
  hoodCenterCrease.rotation.x = -0.12;
  bodySuspGroup.add(hoodCenterCrease);

  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.28, 0.12), carbonMat);
  frontGrille.position.set(0, 0.44, -3.05);
  bodySuspGroup.add(frontGrille);

  // Widebody sculpted front & rear fender haunches + side intakes + door handles
  for (const fx of [-1.22, 1.22]) {
    const rearHaunch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 1.85), paintMat);
    rearHaunch.position.set(fx, 0.78, 1.75);
    rearHaunch.castShadow = true;
    bodySuspGroup.add(rearHaunch);

    const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 1.72), paintMat);
    frontFender.position.set(fx, 0.68, -1.85);
    frontFender.castShadow = true;
    bodySuspGroup.add(frontFender);

    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.38, 1.05), carbonMat);
    sideIntake.position.set(fx * 1.07, 0.74, 0.55);
    bodySuspGroup.add(sideIntake);

    const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 2.95), accentMat);
    sideBlade.position.set(fx * 1.18, 0.3, 0.0);
    bodySuspGroup.add(sideBlade);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.24), carbonMat);
    handle.position.set(fx * 1.04, 0.94, 0.1);
    bodySuspGroup.add(handle);
  }

  // 2. Hollow Greenhouse (Sloped Clear Windshield, Separate Carbon Roof, Connected A-Pillars & Rear Glass)
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.32), windshieldMat);
  windshield.position.set(0, 1.36, -0.84);
  windshield.rotation.x = -1.02;
  bodySuspGroup.add(windshield);

  const roofGroup = new THREE.Group();
  const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 1.12), carbonMat);
  roofPanel.position.set(0, 1.68, 0.18);
  roofPanel.castShadow = true;
  roofGroup.add(roofPanel);

  const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.65), carbonMat);
  roofScoop.position.set(0, 1.74, 0.35);
  roofGroup.add(roofScoop);
  bodySuspGroup.add(roofGroup);

  // Connected A-Pillars (exact vector from dash cowl (-1.32, 1.05) to roof header (-0.34, 1.66))
  for (const px of [-0.94, 0.94]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 1.16), carbonMat);
    aPillar.position.set(px, 1.355, -0.83);
    aPillar.rotation.x = 0.56;
    bodySuspGroup.add(aPillar);

    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 1.45), paintMat);
    cPillar.position.set(px * 0.96, 1.39, 1.32);
    cPillar.rotation.x = -0.4;
    bodySuspGroup.add(cPillar);
  }

  // Sloped Rear Glass Engine Cover + V12 Twin-Turbo Engine Bay
  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.45), rearGlassMat);
  rearGlass.position.set(0, 1.35, 1.36);
  rearGlass.rotation.x = -1.18;
  bodySuspGroup.add(rearGlass);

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
    louver.position.set(0, 1.38 - i * 0.065, 1.35 + i * 0.25);
    louver.rotation.x = 0.22;
    bodySuspGroup.add(louver);
  }

  // 3. Detailed Driver Cockpit (Dark Matte Dash & Tub, Steering Column, Full Unclipped Wheel, Digital Cluster)
  for (const sx of [-0.44, 0.44]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.58, 0.48), interiorMat);
    seat.position.set(sx, 1.1, 0.38);
    seat.rotation.x = 0.2;
    bodySuspGroup.add(seat);
  }

  // Cockpit dark leather cover over cabin floor so no raw red paint shows behind the wheel
  const cockpitDeck = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 1.85), interiorMat);
  cockpitDeck.position.set(0, 1.07, -0.25);
  bodySuspGroup.add(cockpitDeck);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.28, 0.68), interiorMat);
  dash.position.set(0, 1.16, -0.88);
  bodySuspGroup.add(dash);

  const dashHood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.36), interiorMat);
  dashHood.position.set(-0.42, 1.31, -0.74);
  bodySuspGroup.add(dashHood);

  const clusterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.03), clusterMat);
  cluster.position.set(-0.42, 1.3, -0.57);
  bodySuspGroup.add(cluster);

  // Animated Rotating F1/GT Steering Wheel Group (sits cleanly above dash & deck!)
  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-0.42, 1.27, -0.42);
  steeringWheelGroup.rotation.x = -0.26;

  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.024, 10, 24), carbonMat);
  steeringWheelGroup.add(wheelRim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), carbonMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheelGroup.add(hub);

  const hSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.032, 0.02), interiorMat);
  steeringWheelGroup.add(hSpoke);

  const vSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.15, 0.02), interiorMat);
  vSpoke.position.y = -0.075;
  steeringWheelGroup.add(vSpoke);

  // Red top-center rally stripe on steering wheel!
  const topStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.048, 0.052),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  topStripe.position.y = 0.165;
  steeringWheelGroup.add(topStripe);

  bodySuspGroup.add(steeringWheelGroup);

  // 4. Carbon fiber aero package + Side Mirrors with glass & amber indicator
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.08, 0.68), carbonMat);
  splitter.position.set(0, 0.26, -2.96);
  bodySuspGroup.add(splitter);

  const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.5 });
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, metalness: 1.0, roughness: 0.05, envMap });

  for (const sx of [-1.42, 1.42]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 3.3), carbonMat);
    skirt.position.set(sx, 0.27, 0.0);
    bodySuspGroup.add(skirt);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.11), carbonMat);
    mirrorArm.position.set(sx * 0.92, 1.06, -2.08);
    bodySuspGroup.add(mirrorArm);

    const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.2), paintMat);
    mirrorPod.position.set(sx * 1.02, 1.08, -2.06);
    bodySuspGroup.add(mirrorPod);

    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.1), mirrorGlassMat);
    mGlass.position.set(sx * 1.02, 1.08, -1.955);
    bodySuspGroup.add(mGlass);

    const mirrorLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.04), indicatorMat);
    mirrorLed.position.set(sx * 1.04, 1.08, -2.16);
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

  // Variant Wing & Aero Assemblies
  const lipWingGroup = new THREE.Group();
  const lipSpoiler = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 0.34), carbonMat);
  lipSpoiler.position.set(0, 1.07, 2.84);
  lipSpoiler.rotation.x = 0.25;
  lipWingGroup.add(lipSpoiler);
  bodySuspGroup.add(lipWingGroup);

  const gtWingGroup = new THREE.Group();
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.08, 0.56), carbonMat);
  wing.position.set(0, 1.58, 2.82);
  wing.rotation.x = 0.1;
  wing.castShadow = true;
  gtWingGroup.add(wing);

  for (const wx of [-1.42, 1.42]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.68), accentMat);
    endplate.position.set(wx, 1.56, 2.82);
    gtWingGroup.add(endplate);
  }
  for (const sx of [-0.82, 0.82]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.28), carbonMat);
    strut.position.set(sx, 1.3, 2.75);
    gtWingGroup.add(strut);
  }
  bodySuspGroup.add(gtWingGroup);

  const hyperFinGroup = new THREE.Group();
  const upperHyperWing = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.07, 0.42), accentMat);
  upperHyperWing.position.set(0, 1.76, 2.94);
  upperHyperWing.rotation.x = 0.12;
  hyperFinGroup.add(upperHyperWing);

  const centerFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 1.55), paintMat);
  centerFin.position.set(0, 1.62, 1.68);
  centerFin.rotation.x = -0.18;
  hyperFinGroup.add(centerFin);
  bodySuspGroup.add(hyperFinGroup);

  // 5. Quad Titanium Exhausts
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.15, envMap });
  for (const ex of [-0.86, -0.62, 0.62, 0.86]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 14), exhaustMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.38, 3.12);
    bodySuspGroup.add(pipe);
  }

  // 6. Sculpted Rear Fascia, Dual LED Taillight Blades, F1 Light & License Plate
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

    if (glowTexture) {
      const tailGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xff2222,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      tailGlow.scale.set(1.4, 0.7, 1);
      tailGlow.position.set(side * 0.94, 0.82, 3.18);
      bodySuspGroup.add(tailGlow);
    }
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

    if (!isRival) {
      const spot = new THREE.SpotLight(0xf0f7ff, 0.4, 240, Math.PI / 5, 0.52, 1.2);
      spot.position.set(hx, 0.72, -3.0);
      spot.target.position.set(hx * 1.25, 0.0, -70);
      carGroup.add(spot);
      carGroup.add(spot.target);
      headSpotLights.push(spot);
    }

    if (glowTexture) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.4,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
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

  function applyCarConfig(cfg) {
    if (!cfg) return;
    paintMat.color.setHex(cfg.paintHex);
    accentMat.color.setHex(cfg.accentHex);
    accentMat.emissive.setHex(cfg.accentHex);
    caliperMat.color.setHex(cfg.caliperHex);
    roofScoop.visible = !!cfg.roofScoop;
    lipWingGroup.visible = cfg.wingStyle === 'lip';
    gtWingGroup.visible = cfg.wingStyle !== 'lip';
    hyperFinGroup.visible = cfg.wingStyle === 'hyper' || !!cfg.twinFin;
  }

  if (carConfig) applyCarConfig(carConfig);

  return {
    carGroup,
    bodySuspGroup,
    roofGroup,
    steeringWheelGroup,
    spinWheels,
    frontSteerPivots,
    tailLightMat,
    headSpotLights,
    applyCarConfig,
  };
}
