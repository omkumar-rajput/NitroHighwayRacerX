import * as THREE from 'three';

/**
 * Real-time 3D rainstorm streak system & tire water-spray particles.
 */
export function createWeatherAsset(scene) {
  const RAIN_COUNT = 1600;
  const positions = new Float32Array(RAIN_COUNT * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.36,
  });

  const rainLines = new THREE.LineSegments(geo, mat);
  rainLines.visible = false;
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  const drops = [];
  for (let i = 0; i < RAIN_COUNT; i++) {
    drops.push({
      x: (Math.random() - 0.5) * 85,
      y: Math.random() * 34,
      z: 18 - Math.random() * 110,
      vy: 0.9 + Math.random() * 0.5,
    });
  }

  function update(isRain, carX, speed, step) {
    rainLines.visible = isRain;
    if (!isRain) return;

    const posArr = geo.attributes.position.array;
    const stretchZ = 0.6 + speed * 4.5;

    for (let i = 0; i < RAIN_COUNT; i++) {
      const d = drops[i];
      d.y -= d.vy * step;
      d.z += speed * 28 * step;

      if (d.y < 0 || d.z > 22) {
        d.x = carX + (Math.random() - 0.5) * 85;
        d.y = 24 + Math.random() * 14;
        d.z = 14 - Math.random() * 110;
      }

      const base = i * 6;
      posArr[base] = d.x;
      posArr[base + 1] = d.y;
      posArr[base + 2] = d.z;
      posArr[base + 3] = d.x;
      posArr[base + 4] = d.y + 1.3;
      posArr[base + 5] = d.z - stretchZ;
    }

    geo.attributes.position.needsUpdate = true;
  }

  return { update };
}
