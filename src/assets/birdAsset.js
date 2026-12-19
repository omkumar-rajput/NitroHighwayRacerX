import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { getRoadFrameInto, createRoadFrame } from '../core/roadSpline.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('./assets/draco/');
const birdLoader = new GLTFLoader();
birdLoader.setDRACOLoader(dracoLoader);

/**
 * Animated V-Formation Flocks using real MIT-licensed Three.js GLTF Animated Birds
 * (`Stork.glb` and `Parrot.glb`) with morph-target wing flapping via `THREE.AnimationMixer`.
 */
export function createBirdAsset(scene) {
  // Per-frame scratch result for the road helper (zero-alloc hot loop).
  const _frame = createRoadFrame();
  const flocks = [];
  const FLOCK_COUNT = 9;
  const mixers = [];

  for (let f = 0; f < FLOCK_COUNT; f++) {
    const flockGroup = new THREE.Group();
    const dirX = Math.random() < 0.5 ? 1 : -1;
    const baseY = 18 + Math.random() * 28;
    const offsetX = (Math.random() - 0.5) * 85;
    flockGroup.position.set(offsetX, baseY, -120 - f * 260);
    flockGroup.rotation.y = dirX > 0 ? -0.45 : 0.45;
    scene.add(flockGroup);

    flocks.push({
      group: flockGroup,
      offsetX,
      baseY,
      vx: dirX * (0.09 + Math.random() * 0.08),
      vz: 0.08 + Math.random() * 0.08,
      chirped: false,
      isParrot: f % 2 === 1,
    });
  }

  function populateFlock(flock, gltf, scaleVal) {
    const birdCount = 5 + Math.floor(Math.random() * 3);
    const clip = gltf.animations && gltf.animations[0];

    for (let b = 0; b < birdCount; b++) {
      const bird = gltf.scene.clone(true);
      bird.scale.setScalar(scaleVal * (0.85 + Math.random() * 0.35));
      const row = Math.ceil(b / 2);
      const side = b % 2 === 0 ? 1 : -1;
      bird.position.set(
        b === 0 ? 0 : side * row * (2.8 + Math.random() * 1.1),
        (Math.random() - 0.5) * 1.8,
        row * (2.4 + Math.random() * 0.9)
      );
      flock.group.add(bird);

      if (clip) {
        const mixer = new THREE.AnimationMixer(bird);
        const action = mixer.clipAction(clip);
        action.timeScale = 0.85 + Math.random() * 0.35;
        action.time = Math.random() * clip.duration;
        action.play();
        mixers.push(mixer);
      }
    }
  }

  birdLoader.load('./assets/models/chars/Stork.glb', (gltf) => {
    for (const fl of flocks) {
      if (!fl.isParrot) populateFlock(fl, gltf, 0.022);
    }
  });

  birdLoader.load('./assets/models/chars/Parrot.glb', (gltf) => {
    for (const fl of flocks) {
      if (fl.isParrot) populateFlock(fl, gltf, 0.024);
    }
  });

  function update(roadDistance, worldAdvance, dt, step, isDarkOrRain, playerLaneX, sound) {
    for (const m of mixers) {
      m.update(dt);
    }

    for (const flock of flocks) {
      flock.group.visible = !isDarkOrRain;
      if (!flock.group.visible) continue;

      flock.offsetX += flock.vx * step;
      flock.group.position.z += worldAdvance - flock.vz * step;

      if (flock.offsetX > 160) flock.offsetX = -160;
      if (flock.offsetX < -160) flock.offsetX = 160;

      const f = getRoadFrameInto(_frame, roadDistance, flock.group.position.z);
      flock.group.position.x = f.x + flock.offsetX;
      flock.group.position.y = f.y + flock.baseY;

      if (!flock.chirped && flock.group.position.z > -35 && flock.group.position.z < 10) {
        flock.chirped = true;
        if (Math.abs(flock.offsetX - playerLaneX) < 55 && sound?.playBirdChirp) {
          const pan = Math.max(-1, Math.min(1, (flock.offsetX - playerLaneX) / 45));
          sound.playBirdChirp(pan);
        }
      }

      if (flock.group.position.z > 90) {
        flock.group.position.z = -2400 - Math.random() * 500;
        flock.baseY = 18 + Math.random() * 34;
        flock.chirped = false;
      }
    }
  }

  return { update };
}
