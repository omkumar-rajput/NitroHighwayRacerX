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

  // 3. Peripheral Hyper-Speed Nitro Warp Air Streaks
  const WARP_COUNT = 220;
  const warpPos = new Float32Array(WARP_COUNT * 6);
  const warpGeo = new THREE.BufferGeometry();
  warpGeo.setAttribute('position', new THREE.BufferAttribute(warpPos, 3));
  const warpMat = new THREE.LineBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const warpLines = new THREE.LineSegments(warpGeo, warpMat);
  warpLines.visible = false;
  warpLines.frustumCulled = false;
  scene.add(warpLines);

  const warps = [];
  for (let i = 0; i < WARP_COUNT; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 5.5 + Math.random() * 14.5;
    warps.push({
      ox: Math.cos(ang) * rad,
      oy: Math.max(-1.5, Math.sin(ang) * rad * 0.65 + 2.5),
      z: 16 - Math.random() * 95,
      len: 4.5 + Math.random() * 7.5,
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

  function updateWarp(active, camX, camY, intensity, step) {
    if (!active && warpMat.opacity <= 0.02) {
      warpLines.visible = false;
      return;
    }
    warpLines.visible = true;
    const targetOp = active ? Math.min(0.68, 0.35 + intensity * 0.35) : 0;
    warpMat.opacity += (targetOp - warpMat.opacity) * Math.min(1, 0.16 * step);
    const posArr = warpGeo.attributes.position.array;
    const advance = (4.5 + intensity * 6.5) * step;

    for (let i = 0; i < WARP_COUNT; i++) {
      const w = warps[i];
      w.z += advance;
      if (w.z > 20) {
        w.z = -90 - Math.random() * 25;
      }
      const x = camX + w.ox;
      const y = camY + w.oy;
      const base = i * 6;
      posArr[base] = x;
      posArr[base + 1] = y;
      posArr[base + 2] = w.z;
      posArr[base + 3] = x;
      posArr[base + 4] = y;
      posArr[base + 5] = w.z - w.len * (0.8 + intensity * 0.7);
    }
    warpGeo.attributes.position.needsUpdate = true;
  }

  return { update, updateWarp };
}
