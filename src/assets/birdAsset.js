import * as THREE from 'three';
import { getRoadFrame } from '../core/roadSpline.js';

/**
 * Animated flocks of 3D birds with independently flapping wings soaring across
 * the highway valley sky (retreat during heavy rainstorm/midnight).
 */
export function createBirdAsset(scene) {
  const birdMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const wingGeo = new THREE.BufferGeometry();
  // Sleek swept gull/falcon wing triangle (hinged at x = 0)
  const wingVerts = new Float32Array([
    0, 0, 0.25,
    0, 0, -0.25,
    1.15, 0.08, -0.05,
  ]);
  wingGeo.setAttribute('position', new THREE.BufferAttribute(wingVerts, 3));
  wingGeo.computeVertexNormals();

  const bodyGeo = new THREE.ConeGeometry(0.11, 0.65, 6);
  bodyGeo.rotateX(Math.PI / 2);

  const flocks = [];
  const FLOCK_COUNT = 12;

  for (let f = 0; f < FLOCK_COUNT; f++) {
    const flockGroup = new THREE.Group();
    const birds = [];
    const birdCount = 6 + Math.floor(Math.random() * 5);

    for (let b = 0; b < birdCount; b++) {
      const bird = new THREE.Group();

      const body = new THREE.Mesh(bodyGeo, birdMat);
      bird.add(body);

      const leftWingPivot = new THREE.Group();
      const leftWing = new THREE.Mesh(wingGeo, birdMat);
      leftWing.scale.x = -1;
      leftWingPivot.add(leftWing);
      bird.add(leftWingPivot);

      const rightWingPivot = new THREE.Group();
      const rightWing = new THREE.Mesh(wingGeo, birdMat);
      rightWingPivot.add(rightWing);
      bird.add(rightWingPivot);

      // Loose V-formation offset
      const row = Math.ceil(b / 2);
      const side = b % 2 === 0 ? 1 : -1;
      bird.position.set(
        b === 0 ? 0 : side * row * (2.6 + Math.random() * 1.2),
        (Math.random() - 0.5) * 2.0,
        row * (2.2 + Math.random() * 1.0)
      );
      bird.scale.setScalar(1.35 + Math.random() * 0.65);

      flockGroup.add(bird);
      birds.push({
        leftWingPivot,
        rightWingPivot,
        phase: Math.random() * Math.PI * 2,
        flapSpeed: 7.5 + Math.random() * 3.5,
      });
    }

    const dirX = Math.random() < 0.5 ? 1 : -1;
    const baseY = 14 + Math.random() * 26;
    const offsetX = (Math.random() - 0.5) * 90;
    flockGroup.position.set(offsetX, baseY, -120 - f * 220);
    flockGroup.rotation.y = dirX > 0 ? -0.45 : 0.45;
    scene.add(flockGroup);

    flocks.push({
      group: flockGroup,
      birds,
      offsetX,
      baseY,
      vx: dirX * (0.09 + Math.random() * 0.08),
      vz: 0.08 + Math.random() * 0.08,
      chirped: false,
    });
  }

  let timeAcc = 0;

  function update(roadDistance, worldAdvance, dt, step, isDarkOrRain, playerLaneX, sound) {
    timeAcc += dt;

    for (const flock of flocks) {
      flock.group.visible = !isDarkOrRain;
      if (!flock.group.visible) continue;

      flock.offsetX += flock.vx * step;
      flock.group.position.z += worldAdvance - flock.vz * step;

      if (flock.offsetX > 160) flock.offsetX = -160;
      if (flock.offsetX < -160) flock.offsetX = 160;

      const f = getRoadFrame(roadDistance, flock.group.position.z);
      flock.group.position.x = f.x + flock.offsetX;
      flock.group.position.y = f.y + flock.baseY;

      for (const b of flock.birds) {
        const flap = Math.sin(timeAcc * b.flapSpeed + b.phase) * 0.62;
        b.leftWingPivot.rotation.z = -flap;
        b.rightWingPivot.rotation.z = flap;
      }

      if (!flock.chirped && flock.group.position.z > -35 && flock.group.position.z < 10) {
        flock.chirped = true;
        if (Math.abs(flock.offsetX - playerLaneX) < 55) {
          const pan = Math.max(-1, Math.min(1, (flock.offsetX - playerLaneX) / 45));
          sound.playBirdChirp(pan);
        }
      }

      if (flock.group.position.z > 90) {
        flock.group.position.z = -2400 - Math.random() * 500;
        flock.baseY = 16 + Math.random() * 34;
        flock.chirped = false;
      }
    }
  }

  return { update };
}
