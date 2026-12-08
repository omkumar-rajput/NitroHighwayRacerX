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

  // 2. Depth-Attenuated, Wind-Driven Multi-Layer 3D Snowfall + Ground-Drift Flurries
  const SNOW_COUNT = 2200;
  const snowPositions = new Float32Array(SNOW_COUNT * 3);
  const snowSizes = new Float32Array(SNOW_COUNT);
  const snowAlphas = new Float32Array(SNOW_COUNT);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSizes, 1));
  snowGeo.setAttribute('aAlpha', new THREE.BufferAttribute(snowAlphas, 1));

  const snowTex = createSnowflakeTexture();
  const snowMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: snowTex },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aAlpha;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float dist = -mvPos.z;
        float nearFade = smoothstep(2.5, 9.5, dist);
        float farFade = 1.0 - smoothstep(42.0, 125.0, dist);
        vAlpha = aAlpha * nearFade * farFade;
        gl_PointSize = clamp(aSize * uPixelRatio * (240.0 / max(3.5, dist)), 1.5, 11.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uIntensity;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float alpha = tex.a * vAlpha * uIntensity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(vec3(0.92, 0.96, 1.0) * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.visible = false;
  snowPoints.frustumCulled = false;
  scene.add(snowPoints);

  const flakes = [];
  for (let i = 0; i < SNOW_COUNT; i++) {
    const isGroundDrift = i % 6 === 0;
    const size = isGroundDrift ? 0.14 + Math.random() * 0.12 : 0.08 + Math.random() * 0.14;
    const alpha = isGroundDrift ? 0.28 + Math.random() * 0.22 : 0.34 + Math.random() * 0.42;
    snowSizes[i] = size;
    snowAlphas[i] = alpha;
    flakes.push({
      isGroundDrift,
      x: (Math.random() - 0.5) * 95,
      y: isGroundDrift ? 0.08 + Math.random() * 1.1 : Math.random() * 30,
      z: 18 - Math.random() * 130,
      vy: isGroundDrift ? 0.015 + Math.random() * 0.02 : 0.045 + Math.random() * 0.065,
      phase: Math.random() * Math.PI * 2,
    });
  }
  snowGeo.attributes.aSize.needsUpdate = true;
  snowGeo.attributes.aAlpha.needsUpdate = true;

  let timeAcc = 0;

  function update(isRain, isSnow, carX, speed, step, isMobile = false) {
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
      const activeCount = isMobile ? 1050 : SNOW_COUNT;
      snowGeo.setDrawRange(0, activeCount);
      // Smooth weather cycle: light flurries -> moderate -> gusty snowfall
      const weatherWave = 0.72 + 0.28 * Math.sin(timeAcc * 0.14);
      snowMat.uniforms.uIntensity.value = weatherWave;
      const windX = Math.sin(timeAcc * 0.35) * 0.055 + 0.025;

      const posArr = snowGeo.attributes.position.array;
      for (let i = 0; i < activeCount; i++) {
        const f = flakes[i];
        f.y -= f.vy * step;
        const driftScale = f.isGroundDrift ? 2.4 : 1.0;
        f.x += (windX * driftScale + Math.sin(timeAcc * 2.1 + f.phase) * 0.032) * step;
        f.z += (0.04 + speed * 22) * step;

        if (f.y < 0.04 || f.z > 22 || Math.abs(f.x - carX) > 62) {
          f.x = carX + (Math.random() - 0.5) * 95;
          f.y = f.isGroundDrift ? 0.15 + Math.random() * 1.15 : 18 + Math.random() * 14;
          f.z = 12 - Math.random() * 125;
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
