import * as THREE from 'three';
import { getRoadFrameInto, createRoadFrame } from '../core/roadSpline.js';

/**
 * Forza-style scenic valley assets:
 * 1. Colorful Hot Air Balloons with glowing propane burners & gentle sway
 * 2. Giant Modern Wind Turbines with spinning 3-blade rotors
 */
export function createScenicSkyAsset(scene) {
  // Per-frame scratch result for the road helper (zero-alloc hot loop).
  const _frame = createRoadFrame();
  // ======================
  // HOT AIR BALLOONS
  // ======================
  const balloonPalettes = [
    [0xef4444, 0xfbbf24, 0x3b82f6],
    [0x10b981, 0xf97316, 0xf8fafc],
    [0x8b5cf6, 0xec4899, 0xfacc15],
    [0x06b6d4, 0xf43f5e, 0xfef08a],
  ];

  const balloons = [];
  const basketMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.7 });

  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    const pal = balloonPalettes[i % balloonPalettes.length];

    // Sculpted teardrop envelope built from layered rings
    const upper = new THREE.Mesh(
      new THREE.SphereGeometry(7.5, 18, 14),
      new THREE.MeshStandardMaterial({ color: pal[0], roughness: 0.55 })
    );
    upper.scale.set(1, 1.25, 1);
    upper.position.y = 14;
    upper.castShadow = false;
    group.add(upper);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(7.35, 5.6, 5.2, 18),
      new THREE.MeshStandardMaterial({ color: pal[1], roughness: 0.5 })
    );
    band.position.y = 10.2;
    group.add(band);

    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(5.55, 2.2, 4.4, 18),
      new THREE.MeshStandardMaterial({ color: pal[2], roughness: 0.55 })
    );
    skirt.position.y = 5.4;
    group.add(skirt);

    // Propane burner glow
    const burnerMat = new THREE.MeshBasicMaterial({ color: 0xfb923c });
    const burner = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 10), burnerMat);
    burner.position.y = 3.1;
    group.add(burner);

    // Wicker basket & suspension ropes
    const basket = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.4), basketMat);
    basket.position.y = 0;
    group.add(basket);

    for (const rx of [-0.95, 0.95]) {
      for (const rz of [-0.95, 0.95]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 6), ropeMat);
        rope.position.set(rx, 1.9, rz);
        group.add(rope);
      }
    }

    const side = i % 2 === 0 ? -1 : 1;
    const baseY = 58 + (i % 3) * 24;
    group.position.set(side * (75 + Math.random() * 140), baseY, -380 - i * 440);
    scene.add(group);

    balloons.push({
      group,
      burner,
      baseY,
      phase: Math.random() * Math.PI * 2,
      burnPhase: Math.random() * 6,
    });
  }

  // ======================
  // WIND TURBINES
  // ======================
  const turbineWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.35,
    metalness: 0.2,
  });
  const turbines = [];
  const TURBINE_COUNT = 10;
  const TURBINE_SPACING = 290;
  const TOTAL_TURBINE_SPAN = TURBINE_COUNT * TURBINE_SPACING;

  for (let i = 0; i < TURBINE_COUNT; i++) {
    const group = new THREE.Group();

    // Tapered tower extending 8m below y=0 so plinth is always grounded cleanly
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.45, 48, 12), turbineWhiteMat);
    tower.position.y = 16;
    tower.castShadow = false;
    group.add(tower);

    // Nacelle housing
    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.1, 4.6), turbineWhiteMat);
    nacelle.position.set(0, 40.5, 0.6);
    nacelle.castShadow = false;
    group.add(nacelle);

    // Rotor hub & 3 aerodynamic blades facing slightly toward road
    const rotor = new THREE.Group();
    rotor.position.set(0, 40.5, 3.0);

    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 12), turbineWhiteMat);
    hub.rotation.x = Math.PI / 2;
    rotor.add(hub);

    const bladeGeo = new THREE.BoxGeometry(0.55, 16.5, 0.14);
    for (let b = 0; b < 3; b++) {
      const bladePivot = new THREE.Group();
      bladePivot.rotation.z = (b * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(bladeGeo, turbineWhiteMat);
      blade.position.y = 8.4;
      blade.rotation.y = 0.18;
      blade.castShadow = false;
      bladePivot.add(blade);
      rotor.add(bladePivot);
    }

    group.add(rotor);

    const side = i % 2 === 0 ? -1 : 1;
    const offsetX = side * (62 + Math.random() * 48);
    const z = -240 - i * TURBINE_SPACING;
    group.rotation.y = side < 0 ? 0.35 : -0.35;
    scene.add(group);

    turbines.push({
      group,
      rotor,
      offsetX,
      z,
      spinSpeed: 1.1 + Math.random() * 0.6,
    });
  }

  let timeAcc = 0;

  function update(roadDistance, worldAdvance, dt, speed, step) {
    timeAcc += dt;

    for (const b of balloons) {
      b.group.position.z += worldAdvance * 0.55 + speed * 0.4 * step;
      const f = getRoadFrameInto(_frame, roadDistance, b.group.position.z);
      b.group.position.y = f.y + b.baseY + Math.sin(timeAcc * 0.7 + b.phase) * 3.2;
      b.group.rotation.z = Math.sin(timeAcc * 0.5 + b.phase) * 0.04;
      b.group.rotation.y += 0.002 * step;

      const burn = Math.sin(timeAcc * 1.4 + b.burnPhase) > 0.35;
      b.burner.visible = burn;
      if (burn) {
        b.burner.scale.setScalar(0.85 + Math.random() * 0.4);
      }

      if (b.group.position.z > 140) {
        b.group.position.z = -2450 - Math.random() * 450;
      }
    }

    for (const t of turbines) {
      t.z += worldAdvance;
      t.rotor.rotation.z += t.spinSpeed * dt;
      if (t.z > 120) {
        t.z -= TOTAL_TURBINE_SPAN;
      }
      const f = getRoadFrameInto(_frame, roadDistance, t.z);
      t.group.position.set(f.x + t.offsetX, f.y, t.z);
    }
  }

  return { update };
}
