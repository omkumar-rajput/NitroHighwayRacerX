import * as THREE from 'three';

function createSupercarWheel(radius, width, tireMat, rimMat, rotorMat, caliperMat, accentMat, isLeft) {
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

  // Rim accent ring for hypercar / tuner flair
  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.68, 0.02, 8, 28), accentMat);
  rimRing.rotation.y = Math.PI / 2;
  rimRing.position.x = isLeft ? -width * 0.52 : width * 0.52;
  spinGroup.add(rimRing);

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
 * 5 Distinct Hyper-Detailed 3D Car Architectures:
 * - 'apex-rs': JDM Widebody Turbo Street Coupe
 * - 'viper-gtr': Long-Nose Muscle V8 GT3
 * - 'solaris-v10': Razor Wedge Mid-Engine V10 Exotic
 * - 'nitro-xgt': Crimson Twin-Turbo V12 Supercar
 * - 'hyperion-450': LMP Catamaran Pod Hypercar (450 km/h)
 * All 5 retain unobstructed Driver & Bonnet camera cockpits + side mirrors.
 */
export function createPlayerSupercarAsset(envMap, carbonPBR, glowTexture, carConfig = null, isRival = false) {
  const carGroup = new THREE.Group();
  const bodySuspGroup = new THREE.Group();
  carGroup.add(bodySuspGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: carConfig ? carConfig.paintHex : 0xb91c1c,
    metalness: 0.84,
    roughness: 0.13,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMap,
    envMapIntensity: 1.85,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: carConfig ? carConfig.accentHex : 0xf97316,
    emissive: carConfig ? carConfig.accentHex : 0xf97316,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.55,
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
    opacity: 0.62,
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
  const caliperMat = new THREE.MeshStandardMaterial({ color: carConfig ? carConfig.caliperHex : 0xf59e0b, metalness: 0.5, roughness: 0.25 });
  const exhaustMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.15, envMap });
  const titaniumBlueMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.45, metalness: 0.9, roughness: 0.15 });
  const goldEngineMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2 });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1111,
    emissive: 0xff0000,
    emissiveIntensity: 2.1,
    roughness: 0.15,
  });

  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 3.2,
  });

  // ==========================================================
  // SHARED HOLLOW COCKPIT, GLASS, ROOF, STEERING WHEEL & MIRRORS
  // ==========================================================
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.32), windshieldMat);
  windshield.position.set(0, 1.36, -0.84);
  windshield.rotation.x = -1.02;
  bodySuspGroup.add(windshield);

  const roofGroup = new THREE.Group();
  const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.06, 1.12), carbonMat);
  roofPanel.position.set(0, 1.68, 0.18);
  roofPanel.castShadow = true;
  roofGroup.add(roofPanel);
  bodySuspGroup.add(roofGroup);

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

  for (const sx of [-0.44, 0.44]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.58, 0.48), interiorMat);
    seat.position.set(sx, 1.1, 0.38);
    seat.rotation.x = 0.2;
    bodySuspGroup.add(seat);
  }

  const cockpitDeck = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 1.85), interiorMat);
  cockpitDeck.position.set(0, 1.07, -0.25);
  bodySuspGroup.add(cockpitDeck);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.28, 0.68), interiorMat);
  dash.position.set(0, 1.16, -0.88);
  bodySuspGroup.add(dash);

  const dashHood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.36), interiorMat);
  dashHood.position.set(-0.42, 1.31, -0.74);
  bodySuspGroup.add(dashHood);

  const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.03), accentMat);
  cluster.position.set(-0.42, 1.3, -0.57);
  bodySuspGroup.add(cluster);

  const steeringWheelGroup = new THREE.Group();
  steeringWheelGroup.position.set(-0.42, 1.27, -0.42);
  steeringWheelGroup.rotation.x = -0.26;
  steeringWheelGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.024, 10, 24), carbonMat));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12), carbonMat);
  hub.rotation.x = Math.PI / 2;
  steeringWheelGroup.add(hub);
  steeringWheelGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.032, 0.02), interiorMat));
  const vSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.15, 0.02), interiorMat);
  vSpoke.position.y = -0.075;
  steeringWheelGroup.add(vSpoke);
  const topStripe = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.048, 0.052), accentMat);
  topStripe.position.y = 0.165;
  steeringWheelGroup.add(topStripe);
  bodySuspGroup.add(steeringWheelGroup);

  // Seated helmeted driver visible in external/chase cams
  const seatedDriverGroup = new THREE.Group();
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), paintMat);
  helmet.position.set(-0.42, 1.44, 0.25);
  seatedDriverGroup.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.16), rearGlassMat);
  visor.position.set(-0.42, 1.44, 0.14);
  seatedDriverGroup.add(visor);
  bodySuspGroup.add(seatedDriverGroup);

  const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 1.5 });
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x94a3b8, metalness: 1.0, roughness: 0.05, envMap });

  for (const sx of [-1.42, 1.42]) {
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

  // Rear Plate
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
  plateMesh.position.set(0, 0.66, 3.12);
  bodySuspGroup.add(plateMesh);

  // ==========================================================
  // 5 BESPOKE 3D CAR CHASSIS DESIGNS
  // ==========================================================
  const variantGroups = {};

  function addStandardTailGlow(targetGroup, xOff, yPos, zPos) {
    if (!glowTexture) return;
    const g = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xff2222,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    g.scale.set(1.4, 0.65, 1);
    g.position.set(xOff, yPos, zPos);
    targetGroup.add(g);
  }

  // 1) APEX STREET RS — Boxed JDM Widebody Tuner
  {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-2.95, 0.28);
    shape.lineTo(2.9, 0.28);
    shape.lineTo(2.96, 0.94);
    shape.lineTo(1.5, 1.02);
    shape.lineTo(0.8, 1.04);
    shape.lineTo(-1.1, 0.98);
    shape.lineTo(-2.75, 0.88);
    shape.lineTo(-3.0, 0.45);
    shape.closePath();

    const hull = new THREE.Mesh(extrudeCenteredProfile(shape, 2.34, 0.05, 0.1), paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Carbon vented JDM hood + front mount intercooler visibly framed inside open nose
    const hoodCarbon = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 1.35), carbonMat);
    hoodCarbon.position.set(0, 0.97, -1.96);
    hoodCarbon.rotation.x = -0.05;
    g.add(hoodCarbon);

    const intercooler = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.16), exhaustMat);
    intercooler.position.set(0, 0.46, -2.99);
    g.add(intercooler);

    // Bolt-on widebody riveted fender flares
    for (const sx of [-1.28, 1.28]) {
      for (const fz of [-1.85, 1.82]) {
        const flare = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 1.45), paintMat);
        flare.position.set(sx, 0.64, fz);
        flare.castShadow = true;
        g.add(flare);
      }
      const jdmSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 3.1), carbonMat);
      jdmSkirt.position.set(sx * 1.12, 0.28, 0);
      g.add(jdmSkirt);

      // Quad rally projector headlights
      for (const hOff of [-0.18, 0.18]) {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 14), headLightMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(sx * 0.72 + hOff, 0.68, -2.98);
        g.add(lamp);
      }

      // Twin-bar JDM GT taillights
      for (const ty of [0.82, 0.68]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.1), tailLightMat);
        bar.position.set(sx * 0.72, ty, 3.04);
        g.add(bar);
      }
      addStandardTailGlow(g, sx * 0.72, 0.75, 3.12);

      // Big-bore slanted burnt-titanium cannon mufflers
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.44, 14), titaniumBlueMat);
      cannon.rotation.x = Math.PI / 2 - 0.12;
      cannon.rotation.z = sx > 0 ? -0.15 : 0.15;
      cannon.position.set(sx * 0.58, 0.36, 3.08);
      g.add(cannon);
    }

    // Rear street ducktail + compact carbon wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.08, 0.42), carbonMat);
    wing.position.set(0, 1.24, 2.75);
    wing.rotation.x = 0.18;
    g.add(wing);
    for (const stX of [-0.72, 0.72]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.22), accentMat);
      st.position.set(stX, 1.1, 2.74);
      g.add(st);
    }

    variantGroups['apex-rs'] = g;
    bodySuspGroup.add(g);
  }

  // 2) VIPER GT-R — Muscular Long-Hood V8 GT3
  {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-3.16, 0.28);
    shape.lineTo(2.86, 0.28);
    shape.lineTo(2.96, 0.98);
    shape.lineTo(1.75, 1.08);
    shape.lineTo(0.4, 1.05);
    shape.lineTo(-1.85, 1.04);
    shape.lineTo(-3.12, 0.68);
    shape.closePath();

    const hull = new THREE.Mesh(extrudeCenteredProfile(shape, 2.46, 0.1, 0.18), paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Muscular supercharger hood bulge + twin lime-accent racing stripes
    const bulge = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 1.65), paintMat);
    bulge.position.set(0, 1.04, -2.0);
    g.add(bulge);
    for (const st of [-0.22, 0.22]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.95), accentMat);
      stripe.position.set(st, 1.12, -2.05);
      g.add(stripe);
    }

    const fangGrille = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 0.16), interiorMat);
    fangGrille.position.set(0, 0.48, -3.18);
    g.add(fangGrille);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.08, 0.62), carbonMat);
    splitter.position.set(0, 0.26, -3.16);
    g.add(splitter);

    for (const sx of [-1.46, 1.46]) {
      // GT3 Dual Front Canards
      for (const cy of [0.46, 0.62]) {
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.44), accentMat);
        canard.position.set(sx * 0.96, cy, -2.84);
        canard.rotation.z = sx > 0 ? 0.25 : -0.25;
        g.add(canard);
      }
      // Side-exit V8 exhausts + bulging front haunches
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 2.05), paintMat);
      haunch.position.set(sx * 0.88, 0.78, -1.78);
      g.add(haunch);

      const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 12), exhaustMat);
      sidePipe.rotation.x = Math.PI / 2;
      sidePipe.position.set(sx * 0.97, 0.3, 0.1);
      g.add(sidePipe);

      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.14), headLightMat);
      hl.position.set(sx * 0.68, 0.74, -3.14);
      hl.rotation.y = sx > 0 ? -0.18 : 0.18;
      g.add(hl);

      // Claw GT3 Taillights
      for (let c = 0; c < 3; c++) {
        const claw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.1), tailLightMat);
        claw.position.set(sx * 0.62 + (c - 1) * 0.2, 0.84, 3.04);
        claw.rotation.z = 0.22;
        g.add(claw);
      }
      addStandardTailGlow(g, sx * 0.62, 0.84, 3.12);
    }

    // Tall Swan-Neck GT3 Carbon Wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.08, 0.62), carbonMat);
    wing.position.set(0, 1.66, 2.88);
    wing.rotation.x = 0.12;
    wing.castShadow = true;
    g.add(wing);
    for (const wx of [-1.5, 1.5]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.76), accentMat);
      ep.position.set(wx, 1.62, 2.88);
      g.add(ep);
    }
    for (const sx of [-0.75, 0.75]) {
      const swan = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.24), carbonMat);
      swan.position.set(sx, 1.38, 2.75);
      swan.rotation.x = 0.22;
      g.add(swan);
    }

    variantGroups['viper-gtr'] = g;
    bodySuspGroup.add(g);
  }

  // 3) SOLARIS V10 — Ultra-Low Razor Wedge Italian Mid-Engine Exotic
  {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-3.12, 0.26);
    shape.lineTo(2.94, 0.26);
    shape.lineTo(3.04, 0.88);
    shape.lineTo(1.75, 1.04);
    shape.lineTo(-0.4, 1.02);
    shape.lineTo(-2.15, 0.78);
    shape.lineTo(-3.18, 0.36);
    shape.closePath();

    const hull = new THREE.Mesh(extrudeCenteredProfile(shape, 2.42, 0.04, 0.1), paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Roof snorkel intake + exposed gold dual-plenum V10 glass engine bay
    const snorkel = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.16, 0.9), carbonMat);
    snorkel.position.set(0, 1.74, 0.55);
    g.add(snorkel);

    const bayGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.48), rearGlassMat);
    bayGlass.position.set(0, 1.32, 1.42);
    bayGlass.rotation.x = -1.24;
    g.add(bayGlass);

    for (const vx of [-0.28, 0.28]) {
      const plenum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.1, 10), goldEngineMat);
      plenum.rotation.x = Math.PI / 2;
      plenum.position.set(vx, 1.14, 1.5);
      g.add(plenum);
    }

    // High-mounted center hexagonal tri-exhaust + Y-shaped tail lights
    const hexExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.34, 6), carbonMat);
    hexExhaust.rotation.x = Math.PI / 2;
    hexExhaust.position.set(0, 0.68, 3.08);
    g.add(hexExhaust);
    for (const [ex, ey] of [[-0.1, 0.72], [0.1, 0.72], [0, 0.6]]) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 10), titaniumBlueMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, ey, 3.12);
      g.add(tip);
    }

    for (const sx of [-1, 1]) {
      // Aggressive Boomerang Y-intakes on doors
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 1.2), carbonMat);
      blade.position.set(sx * 1.34, 0.72, 0.55);
      blade.rotation.x = -0.35;
      g.add(blade);

      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.16), headLightMat);
      drl.position.set(sx * 0.92, 0.56, -2.96);
      drl.rotation.z = sx * -0.25;
      g.add(drl);

      const yTail = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.1), tailLightMat);
      yTail.position.set(sx * 0.88, 0.86, 3.08);
      yTail.rotation.z = sx * 0.15;
      g.add(yTail);
      addStandardTailGlow(g, sx * 0.88, 0.84, 3.15);
    }

    const wedgeWing = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.07, 0.48), paintMat);
    wedgeWing.position.set(0, 1.34, 2.86);
    wedgeWing.rotation.x = 0.08;
    g.add(wedgeWing);
    for (const stX of [-0.9, 0.9]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.24), carbonMat);
      p.position.set(stX, 1.15, 2.82);
      g.add(p);
    }

    variantGroups['solaris-v10'] = g;
    bodySuspGroup.add(g);
  }

  // 4) NITRO X-GT — Twin-Turbo V12 Crimson Supercar
  {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-3.0, 0.28);
    shape.lineTo(2.92, 0.28);
    shape.lineTo(3.04, 0.54);
    shape.lineTo(2.88, 1.0);
    shape.lineTo(1.75, 1.06);
    shape.bezierCurveTo(1.2, 1.08, 0.5, 1.06, -0.85, 1.0);
    shape.bezierCurveTo(-1.85, 0.96, -2.55, 0.84, -3.05, 0.56);
    shape.closePath();

    const hull = new THREE.Mesh(extrudeCenteredProfile(shape, 2.38, 0.08, 0.16), paintMat);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    for (const vx of [-0.55, 0.55]) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.72), carbonMat);
      vent.position.set(vx, 0.94, -1.92);
      vent.rotation.x = -0.14;
      g.add(vent);
    }
    const hoodCrease = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.75), accentMat);
    hoodCrease.position.set(0, 0.935, -2.0);
    hoodCrease.rotation.x = -0.12;
    g.add(hoodCrease);

    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.65), carbonMat);
    roofScoop.position.set(0, 1.74, 0.35);
    g.add(roofScoop);

    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 1.45), rearGlassMat);
    rearGlass.position.set(0, 1.35, 1.36);
    rearGlass.rotation.x = -1.18;
    g.add(rearGlass);

    for (let i = 0; i < 5; i++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.16), carbonMat);
      louver.position.set(0, 1.38 - i * 0.065, 1.35 + i * 0.25);
      louver.rotation.x = 0.22;
      g.add(louver);
    }

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.08, 0.68), carbonMat);
    splitter.position.set(0, 0.26, -2.96);
    g.add(splitter);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.08, 0.56), carbonMat);
    wing.position.set(0, 1.58, 2.82);
    wing.rotation.x = 0.1;
    wing.castShadow = true;
    g.add(wing);
    for (const wx of [-1.42, 1.42]) {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.68), accentMat);
      ep.position.set(wx, 1.56, 2.82);
      g.add(ep);
    }
    for (const sx of [-0.82, 0.82]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.28), carbonMat);
      st.position.set(sx, 1.3, 2.75);
      g.add(st);
    }

    for (const ex of [-0.86, -0.62, 0.62, 0.86]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.36, 14), exhaustMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, 0.38, 3.12);
      g.add(pipe);
    }

    for (const side of [-1, 1]) {
      const outer = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.09), tailLightMat);
      outer.position.set(side * 0.94, 0.87, 3.11);
      outer.rotation.z = side * -0.08;
      g.add(outer);
      addStandardTailGlow(g, side * 0.94, 0.82, 3.18);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.12), headLightMat);
      lens.position.set(side * 1.02, 0.64, -3.08);
      g.add(lens);
    }

    variantGroups['nitro-xgt'] = g;
    bodySuspGroup.add(g);
  }

  // 5) HYPERION X-450 — Futuristic Le Mans Prototype Catamaran Pod Hypercar (450 km/h)
  {
    const g = new THREE.Group();

    // Narrow central teardrop monocoque tub + sculpted outboard Le Mans pontoon pods with Venturi tunnels!
    const monoShape = new THREE.Shape();
    monoShape.moveTo(-3.26, 0.34);
    monoShape.lineTo(3.0, 0.34);
    monoShape.lineTo(3.08, 0.86);
    monoShape.lineTo(1.75, 1.05);
    monoShape.lineTo(-0.7, 1.02);
    monoShape.bezierCurveTo(-1.8, 0.95, -2.75, 0.72, -3.32, 0.4);
    monoShape.closePath();

    const monocoque = new THREE.Mesh(extrudeCenteredProfile(monoShape, 1.65, 0.06, 0.14), paintMat);
    monocoque.castShadow = true;
    monocoque.receiveShadow = true;
    g.add(monocoque);

    // Sculpted nose wing + glowing cyan aero splitter blade
    const lmpSplitter = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.06, 0.68), accentMat);
    lmpSplitter.position.set(0, 0.25, -3.14);
    g.add(lmpSplitter);

    // Dorsal Le Mans vertical shark-fin stabilizer + cyber roof airbox
    const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 2.05), paintMat);
    sharkFin.position.set(0, 1.55, 1.68);
    sharkFin.rotation.x = -0.14;
    g.add(sharkFin);

    const sharkFinEdge = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 2.02), accentMat);
    sharkFinEdge.position.set(0, 1.88, 1.68);
    sharkFinEdge.rotation.x = -0.14;
    g.add(sharkFinEdge);

    // Dual-tier active Biplane LMP wing
    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.07, 0.52), carbonMat);
    lowerWing.position.set(0, 1.48, 2.9);
    g.add(lowerWing);
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(3.12, 0.07, 0.44), accentMat);
    upperWing.position.set(0, 1.78, 3.04);
    upperWing.rotation.x = 0.14;
    g.add(upperWing);

    // Full-width cyber laser tail bar + central Tri-Turbine Jet Thruster!
    const laserBar = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.08, 0.1), tailLightMat);
    laserBar.position.set(0, 0.88, 3.12);
    g.add(laserBar);
    addStandardTailGlow(g, -0.95, 0.88, 3.2);
    addStandardTailGlow(g, 0.95, 0.88, 3.2);

    const jetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.44, 18), titaniumBlueMat);
    jetCore.rotation.x = Math.PI / 2;
    jetCore.position.set(0, 0.46, 3.1);
    g.add(jetCore);

    for (const sx of [-1.2, 1.2]) {
      // Sculpted Le Mans fender pontoon pods leaving visible Venturi air channels beside the nose
      const frontPod = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.56, 1.88), paintMat);
      frontPod.position.set(sx, 0.62, -1.96);
      frontPod.castShadow = true;
      g.add(frontPod);

      const podLaser = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.12), headLightMat);
      podLaser.position.set(sx, 0.68, -2.92);
      g.add(podLaser);

      const rearPod = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 2.15), paintMat);
      rearPod.position.set(sx, 0.68, 1.85);
      rearPod.castShadow = true;
      g.add(rearPod);

      const sideVenturi = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 2.9), accentMat);
      sideVenturi.position.set(sx * 1.24, 0.32, 0.0);
      g.add(sideVenturi);

      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.82), carbonMat);
      ep.position.set(sx * 1.26, 1.62, 2.98);
      g.add(ep);
    }

    variantGroups['hyperion-450'] = g;
    bodySuspGroup.add(g);
  }

  // Headlight SpotLight beams (player only)
  const headSpotLights = [];
  if (!isRival) {
    for (const hx of [-1.02, 1.02]) {
      const spot = new THREE.SpotLight(0xf0f7ff, 0.4, 240, Math.PI / 5, 0.52, 1.2);
      spot.position.set(hx, 0.72, -3.0);
      spot.target.position.set(hx * 1.25, 0.0, -70);
      carGroup.add(spot);
      carGroup.add(spot.target);
      headSpotLights.push(spot);
    }
  }

  // 4 Wheels grounded cleanly at y = 0.46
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
        accentMat,
        isLeft
      );
      steerPivot.position.set(wx, wheelRadius, wz);
      carGroup.add(steerPivot);
      spinWheels.push(spinGroup);
      if (isFront) frontSteerPivots.push(steerPivot);
    }
  }

  // Protective Translucent Shield Bubble visible while blinking/respawning after crash
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(3.45, 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    })
  );
  shieldMesh.scale.set(0.65, 0.45, 1.12);
  shieldMesh.position.y = 0.95;
  shieldMesh.visible = false;
  carGroup.add(shieldMesh);

  // Advanced Multi-Stage 3D Afterburner Plasma Plumes & Mach Shock-Diamond Exhaust
  const afterburnerGroup = new THREE.Group();
  afterburnerGroup.visible = false;
  bodySuspGroup.add(afterburnerGroup);

  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diamondMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const nozzles = [];
  for (let i = 0; i < 2; i++) {
    const nGroup = new THREE.Group();
    const outerCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.35, 14, 1, true), outerFlameMat);
    outerCone.rotation.x = Math.PI / 2;
    outerCone.position.z = 1.15;
    nGroup.add(outerCone);

    const innerCone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.45, 12), innerCoreMat);
    innerCone.rotation.x = Math.PI / 2;
    innerCone.position.z = 0.7;
    nGroup.add(innerCone);

    const rings = [];
    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11 - r * 0.022, 0.024, 8, 16), diamondMat);
      ring.position.z = 0.45 + r * 0.48;
      nGroup.add(ring);
      rings.push(ring);
    }

    afterburnerGroup.add(nGroup);
    nozzles.push({ nGroup, outerCone, innerCone, rings, phase: i * 1.9 });
  }

  let nitroLight = null;
  if (!isRival) {
    nitroLight = new THREE.PointLight(0x38bdf8, 0, 26, 1.6);
    nitroLight.position.set(0, 0.65, 3.8);
    bodySuspGroup.add(nitroLight);
  }

  function layoutExhaustNozzles(carId) {
    if (carId === 'solaris-v10') {
      nozzles[0].nGroup.position.set(-0.08, 0.68, 3.24);
      nozzles[1].nGroup.position.set(0.08, 0.68, 3.24);
      nozzles.forEach((n) => n.nGroup.scale.setScalar(0.85));
    } else if (carId === 'hyperion-450') {
      nozzles[0].nGroup.position.set(0, 0.46, 3.28);
      nozzles[1].nGroup.position.set(0, 0.46, 3.28);
      nozzles[0].nGroup.scale.set(1.55, 1.55, 1.45);
      nozzles[1].nGroup.scale.set(0.95, 0.95, 1.65);
    } else if (carId === 'viper-gtr') {
      nozzles[0].nGroup.position.set(-1.38, 0.3, 1.15);
      nozzles[1].nGroup.position.set(1.38, 0.3, 1.15);
      nozzles.forEach((n) => n.nGroup.scale.setScalar(0.85));
    } else {
      nozzles[0].nGroup.position.set(-0.74, 0.38, 3.24);
      nozzles[1].nGroup.position.set(0.74, 0.38, 3.24);
      nozzles.forEach((n) => n.nGroup.scale.setScalar(1.0));
    }
  }

  let flameBlend = 0;
  function updateNitroFX(active, isBoostPad, dt, timeSec) {
    const target = active ? 1.0 : 0.0;
    flameBlend += (target - flameBlend) * Math.min(1, dt * 16);

    if (flameBlend < 0.03) {
      afterburnerGroup.visible = false;
      if (nitroLight) nitroLight.intensity = 0;
      return;
    }

    afterburnerGroup.visible = true;
    outerFlameMat.color.setHex(isBoostPad ? 0xa855f7 : 0x0ea5e9);
    outerFlameMat.opacity = 0.72 * flameBlend;
    innerCoreMat.opacity = 0.95 * flameBlend;
    diamondMat.opacity = 0.9 * flameBlend;

    for (const n of nozzles) {
      const flickerZ = 0.88 + Math.sin(timeSec * 68 + n.phase) * 0.16 + Math.cos(timeSec * 112) * 0.08;
      const flickerR = 0.92 + Math.sin(timeSec * 84 + n.phase) * 0.12;
      n.outerCone.scale.set(flickerR, flickerZ * flameBlend, flickerR);
      n.innerCone.scale.set(flickerR, flickerZ * flameBlend, flickerR);

      for (let r = 0; r < n.rings.length; r++) {
        const travel = ((timeSec * 6.5 + r * 0.33 + n.phase * 0.2) % 1);
        n.rings[r].position.z = 0.3 + travel * 1.95 * flameBlend;
        const ringPulse = (1 - travel * 0.65) * (0.9 + Math.sin(timeSec * 50 + r) * 0.18);
        n.rings[r].scale.setScalar(Math.max(0.2, ringPulse));
      }
    }

    if (nitroLight) {
      nitroLight.color.setHex(isBoostPad ? 0xc084fc : 0x38bdf8);
      nitroLight.intensity = (6.5 + Math.sin(timeSec * 55) * 2.2) * flameBlend;
    }
  }

  function applyCarConfig(cfg) {
    if (!cfg) return;
    paintMat.color.setHex(cfg.paintHex);
    accentMat.color.setHex(cfg.accentHex);
    accentMat.emissive.setHex(cfg.accentHex);
    caliperMat.color.setHex(cfg.caliperHex);
    rimMat.color.setHex(cfg.wheelHex || 0xe2e8f0);
    layoutExhaustNozzles(cfg.id);

    for (const [id, vGroup] of Object.entries(variantGroups)) {
      vGroup.visible = id === cfg.id;
    }
  }

  applyCarConfig(carConfig || { id: 'nitro-xgt', paintHex: 0xb91c1c, accentHex: 0xf97316, caliperHex: 0xf59e0b, wheelHex: 0xf1f5f9 });

  return {
    carGroup,
    bodySuspGroup,
    roofGroup,
    steeringWheelGroup,
    seatedDriverGroup,
    shieldMesh,
    spinWheels,
    frontSteerPivots,
    tailLightMat,
    headSpotLights,
    applyCarConfig,
    updateNitroFX,
  };
}
