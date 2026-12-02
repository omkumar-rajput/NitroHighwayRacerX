import * as THREE from 'three';

function createSnowflakeTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(235,248,255,0.82)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dual-mode 3D weather engine:
 * - Rainstorm streaks (`isRain`)
 * - Volumetric drifting 3D Snowflakes (`isSnow`)
 */
export function createWeatherAsset(scene) {
  // 1. High-speed Rain Streaks
  const RAIN_COUNT = 1600;
  const rainPositions = new Float32Array(RAIN_COUNT * 6);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));

  const rainMat = new THREE.LineBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.36,
  });

  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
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

  // 2. Volumetric Drifting 3D Snowflakes
  const SNOW_COUNT = 2200;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));

  const snowMat = new THREE.PointsMaterial({
    size: 0.58,
    map: createSnowflakeTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    color: 0xf8fafc,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);

  const flakes = [];
  for (let i = 0; i < SNOW_COUNT; i++) {
    flakes.push({
      x: (Math.random() - 0.5) * 95,
      y: Math.random() * 32,
      z: 22 - Math.random() * 130,
      vy: 0.08 + Math.random() * 0.09,
      phase: Math.random() * Math.PI * 2,
    });
  }

  let timeAcc = 0;

  function update(isRain, isSnow, carX, speed, step) {
    timeAcc += step * 0.016;
    rainLines.visible = !!isRain;
    snowPoints.visible = !!isSnow;

    if (isRain) {
      const posArr = rainGeo.attributes.position.array;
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
      rainGeo.attributes.position.needsUpdate = true;
    }

    if (isSnow) {
      const posArr = snowGeo.attributes.position.array;
      for (let i = 0; i < SNOW_COUNT; i++) {
        const f = flakes[i];
        f.y -= f.vy * step;
        f.x += Math.sin(timeAcc * 2.2 + f.phase) * 0.045 * step;
        f.z += (0.04 + speed * 22) * step;

        if (f.y < 0 || f.z > 26) {
          f.x = carX + (Math.random() - 0.5) * 95;
          f.y = 22 + Math.random() * 14;
          f.z = 16 - Math.random() * 130;
        }

        const base = i * 3;
        posArr[base] = f.x;
        posArr[base + 1] = f.y;
        posArr[base + 2] = f.z;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }
  }

  return { update };
}
