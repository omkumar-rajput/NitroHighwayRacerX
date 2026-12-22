import * as THREE from 'three';

const LEADERBOARD_API_URL = 'https://nitro-highway-leaderboard.omkumarr85.workers.dev/api/scores?limit=8&carId=all';

/**
 * Bold angular motorsport display alphabet defined in normalized [0..1] x [0..1] space.
 * Built with Three.js Shape + ExtrudeGeometry (bevelled 3D chrome + neon edges),
 * zero external font downloads, razor-sharp at every resolution.
 */
function rectShape(x, y, w, h) {
  const s = new THREE.Shape();
  s.moveTo(x, y);
  s.lineTo(x + w, y);
  s.lineTo(x + w, y + h);
  s.lineTo(x, y + h);
  s.closePath();
  return s;
}

function polyShape(pts) {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

function buildLetterShapes(ch) {
  const t = 0.21; // bold racing stroke thickness
  switch (ch) {
    case 'N':
      return [
        rectShape(0, 0, t, 1),
        rectShape(1 - t, 0, t, 1),
        polyShape([[0, 1], [t, 1], [1, 0], [1 - t, 0]]),
      ];
    case 'I':
      return [rectShape(0.22, 0, 0.24, 1)];
    case 'T':
      return [
        rectShape(0, 1 - t, 1, t),
        rectShape(0.5 - t / 2, 0, t, 1),
      ];
    case 'R':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 0.9, t),
        rectShape(0, 0.48, 0.88, t * 0.88),
        rectShape(0.76, 0.48, t, 0.52),
        polyShape([[0.46, 0.48], [0.68, 0.48], [1.0, 0], [0.76, 0]]),
      ];
    case 'O':
      return [
        rectShape(0, 0, t, 1),
        rectShape(1 - t, 0, t, 1),
        rectShape(0, 1 - t, 1, t),
        rectShape(0, 0, 1, t),
      ];
    case 'H':
      return [
        rectShape(0, 0, t, 1),
        rectShape(1 - t, 0, t, 1),
        rectShape(0, 0.5 - t / 2, 1, t),
      ];
    case 'G':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 1, t),
        rectShape(0, 0, 1, t),
        rectShape(1 - t, 0, t, 0.52),
        rectShape(0.5, 0.36, 0.5, t * 0.88),
      ];
    case 'W':
      return [
        rectShape(0, 0, t * 0.9, 1),
        rectShape(1 - t * 0.9, 0, t * 0.9, 1),
        polyShape([[0.12, 0], [0.32, 0], [0.58, 0.62], [0.42, 0.62]]),
        polyShape([[0.42, 0.62], [0.58, 0.62], [0.86, 0], [0.66, 0]]),
      ];
    case 'A':
      return [
        polyShape([[0, 0], [t, 0], [0.56, 1], [0.36, 1]]),
        polyShape([[1, 0], [1 - t, 0], [0.44, 1], [0.64, 1]]),
        rectShape(0.2, 0.28, 0.6, t * 0.85),
      ];
    case 'Y':
      return [
        polyShape([[0, 1], [t + 0.04, 1], [0.6, 0.44], [0.4, 0.44]]),
        polyShape([[1, 1], [1 - t - 0.04, 1], [0.4, 0.44], [0.6, 0.44]]),
        rectShape(0.5 - t / 2, 0, t, 0.48),
      ];
    case 'C':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 1, t),
        rectShape(0, 0, 1, t),
      ];
    case 'E':
      return [
        rectShape(0, 0, t, 1),
        rectShape(0, 1 - t, 0.95, t),
        rectShape(0, 0.5 - t * 0.44, 0.78, t * 0.86),
        rectShape(0, 0, 0.95, t),
      ];
    case 'X':
      return [
        polyShape([[0, 1], [t + 0.05, 1], [1, 0], [1 - t - 0.05, 0]]),
        polyShape([[1, 1], [1 - t - 0.05, 1], [0, 0], [t + 0.05, 0]]),
      ];
    default:
      return [];
  }
}

function letterAdvance(ch) {
  if (ch === 'I') return 0.64;
  if (ch === ' ') return 0.55;
  if (ch === 'W') return 1.18;
  if (ch === 'X') return 1.14;
  return 1.12;
}

function createExtrudedWord(text, { height = 0.92, depth = 0.2, accentHex = 0x2aa8ff, chromeColor = 0xe2e8f0 } = {}) {
  const group = new THREE.Group();
  const letters = [];
  let cursorX = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const adv = letterAdvance(ch) * height;
    if (ch !== ' ') {
      const shapes = buildLetterShapes(ch);
      const geo = new THREE.ExtrudeGeometry(shapes, {
        depth,
        bevelEnabled: true,
        bevelThickness: height * 0.04,
        bevelSize: height * 0.025,
        bevelSegments: 2,
      });
      geo.scale(height, height, 1);

      const faceMat = new THREE.MeshStandardMaterial({
        color: chromeColor,
        metalness: 0.96,
        roughness: 0.14,
        emissive: accentHex,
        emissiveIntensity: 0.12,
      });
      const neonMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.95,
      });

      const lg = new THREE.Group();
      lg.position.set(cursorX, 0, 0);

      const mesh = new THREE.Mesh(geo, faceMat);
      lg.add(mesh);

      // Slightly offset glowing back-neon rim halo
      const halo = new THREE.Mesh(geo, neonMat);
      halo.position.set(0, 0, -0.055);
      halo.scale.set(1.03, 1.03, 0.4);
      lg.add(halo);

      group.add(lg);
      letters.push({ group: lg, faceMat, neonMat, ch, worldX: cursorX + adv * 0.5, baseColor: new THREE.Color(accentHex) });
    }
    cursorX += adv;
  }

  // Center horizontally
  const offset = -cursorX * 0.5;
  letters.forEach((l) => {
    l.group.position.x += offset;
    l.worldX += offset;
  });

  return { group, letters, width: cursorX };
}

function createBackplateShader() {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(0xff6a2a) },
      uSecondary: { value: new THREE.Color(0x2aa8ff) },
      uGlitch: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uGlitch;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        // Subtle periodic holographic scanline & micro-glitch
        float scan = 0.9 + 0.1 * sin(uv.y * 140.0 - uTime * 8.0);
        float glitchShift = uGlitch * sin(uv.y * 42.0 + uTime * 60.0) * 0.04;
        uv.x += glitchShift;

        // Animated chevron speed-lines drifting outward from center
        float chevron = fract(abs(uv.x - 0.5) * 9.0 - uTime * 0.9 - abs(uv.y - 0.5) * 1.6);
        float stripe = smoothstep(0.82, 0.94, chevron) * (1.0 - smoothstep(0.96, 1.0, chevron));

        // Flame-like NITRO wisp glow behind left/center text
        float wisp = sin(uv.x * 16.0 - uTime * 3.4) * 0.5 + 0.5;
        float heat = exp(-pow((uv.y - 0.5) * 3.1, 2.0)) * (0.25 + 0.35 * wisp);

        // Moving diagonal light sweep across the whole sign panel
        float sweepPos = fract(uTime * 0.19) * 1.6 - 0.3;
        float sweep = exp(-pow((uv.x - sweepPos + (uv.y - 0.5) * 0.28) * 11.0, 2.0)) * 0.55;

        vec3 base = vec3(0.03, 0.045, 0.08);
        vec3 acc = mix(uPrimary, uSecondary, smoothstep(0.15, 0.85, uv.x));
        vec3 col = base + acc * (stripe * 0.36 + heat * 0.28) + vec3(1.0, 0.96, 0.9) * sweep * 0.45;
        col *= scan;

        // Edge border vignette glow
        float border = max(abs(uv.x - 0.5) * 2.0, abs(uv.y - 0.5) * 2.0);
        col += acc * smoothstep(0.92, 1.0, border) * 0.72;

        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
}

function createLedVideoWallCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

export function createLobbyBrandWallAsset(parentRoot) {
  const wallGroup = new THREE.Group();
  wallGroup.name = 'LobbyBrandWall';
  // Mounted cleanly in front of Stage 1 architectural louvers (back wall at z = -15)
  wallGroup.position.set(0, 5.8, -14.46);
  parentRoot.add(wallGroup);

  // 1. Animated backlit holographic panel behind the 3D sign (left-centered 10.6m wide)
  const backMat = createBackplateShader();
  const signPanel = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 4.6), backMat);
  signPanel.position.set(-2.3, 0.0, -0.02);
  wallGroup.add(signPanel);

  // Frame bezel
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x161b26, metalness: 0.85, roughness: 0.32 });
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.16, 0.2), bezelMat);
  frameTop.position.set(-2.3, 2.38, 0.02);
  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.16, 0.2), bezelMat);
  frameBot.position.set(-2.3, -2.38, 0.02);
  wallGroup.add(frameTop, frameBot);

  // 2. Real 3D extruded beveled chrome + neon edge letters:
  //    Line 1: "NITRO HIGHWAY"
  //    Line 2: "RACER X" (with electric spark X!)
  const line1 = createExtrudedWord('NITRO HIGHWAY', {
    height: 0.68,
    depth: 0.22,
    accentHex: 0x2aa8ff,
    chromeColor: 0xeef4fb,
  });
  line1.group.position.set(-2.3, 0.62, 0.08);
  line1.group.scale.set(Math.min(1, 9.6 / line1.width), 1, 1);
  wallGroup.add(line1.group);

  const line2 = createExtrudedWord('RACER X', {
    height: 1.06,
    depth: 0.28,
    accentHex: 0xff6a2a,
    chromeColor: 0xf8fafc,
  });
  line2.group.position.set(-2.3, -0.88, 0.12);
  wallGroup.add(line2.group);

  const allLetters = [...line1.letters, ...line2.letters];
  const heroXLetter = line2.letters[line2.letters.length - 1];

  // 3. Electric arcs & sparks bursting around the "X"
  const SPARK_COUNT = 34;
  const sparkPos = new Float32Array(SPARK_COUNT * 3);
  const sparkVel = [];
  const sparkOrigin = new THREE.Vector3(
    line2.group.position.x + (heroXLetter ? heroXLetter.worldX : 3.4),
    line2.group.position.y + 0.52,
    0.34
  );
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkPos[i * 3] = sparkOrigin.x;
    sparkPos[i * 3 + 1] = sparkOrigin.y;
    sparkPos[i * 3 + 2] = sparkOrigin.z;
    const ang = Math.random() * Math.PI * 2;
    const spd = 0.6 + Math.random() * 1.9;
    sparkVel.push({ vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, vz: Math.random() * 0.6, life: Math.random() });
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffb36b,
    size: 0.11,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  wallGroup.add(sparks);

  // Subtle color-bleed point light washing the wall & floor reflections
  const signLight = new THREE.PointLight(0xff6a2a, 2.2, 22, 1.1);
  signLight.position.set(-2.3, 0.2, 2.4);
  wallGroup.add(signLight);

  // 4. Animated LED Video Wall Panel beside the brand sign (right side of hero bay)
  const { canvas: ledCanvas, ctx: ledCtx, tex: ledTex } = createLedVideoWallCanvas();
  const ledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 2.95),
    new THREE.MeshBasicMaterial({ map: ledTex })
  );
  ledScreen.position.set(5.9, -0.05, 0.06);
  const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.25, 0.18), bezelMat);
  ledHousing.position.set(5.9, -0.05, -0.04);
  wallGroup.add(ledHousing, ledScreen);

  // Live leaderboard state (fetched cleanly when Leaderboard tab is viewed)
  let wallMode = 'reel'; // 'reel' | 'leaderboard'
  let boardEntries = [];
  let boardFetched = false;
  let lastCanvasDraw = -1;

  function fetchLeaderboardOnce() {
    if (boardFetched) return;
    boardFetched = true;
    fetch(LEADERBOARD_API_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.entries)) {
          boardEntries = data.entries;
        }
      })
      .catch(() => {});
  }

