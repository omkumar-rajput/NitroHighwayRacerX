import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { createLobbyBrandWallAsset } from './lobbyBrandWallAsset.js';

export const LOBBY_THEME_STORAGE_KEY = 'nitro_lobby_theme';

export const LOBBY_THEMES = {
  day: {
    id: 'day',
    label: 'Day Studio',
    icon: '☀',
    hdrUrl: './assets/hdr/sunny.hdr',
    bgHex: 0xcbd8e6,
    fogHex: 0xcbd8e6,
    fogDensity: 0.0022,
    exposure: 0.96,
    wallColor: 0x3b424d,
    wallSecondary: 0x1e242e,
    archColor: 0xcfd6de,
    floorTint: 0x9aa4b0,
    reflectionStrength: 0.38,
    softboxColor: 0xf8fbff,
    softboxIntensity: 2.3,
    ledPrimary: 0x2aa8ff,
    ledSecondary: 0xff6a2a,
    keyColor: 0xffffff,
    keyIntensity: 2.8,
    fillColor: 0xdbeafe,
    fillIntensity: 1.5,
    rimColor: 0x7dd3fc,
    rimIntensity: 2.0,
    hemiSky: 0xdce9f7,
    hemiGround: 0x4b5563,
    hemiIntensity: 1.15,
    shaftColor: 0xfff8eb,
    shaftOpacity: 0.075,
    dustColor: 0xffffff,
    dustOpacity: 0.32,
    skyTop: '#3e78b5',
    skyMid: '#8fc0e8',
    skyHorizon: '#e9f2fb',
    sunColor: '#fff9e6',
    sunHeight: 0.62,
    cityColor: '#485a70',
    windowLit: '#dcebff',
    trafficGlow: 0.25,
    neonBoost: 0.85,
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    icon: '🌅',
    hdrUrl: './assets/hdr/sunset.hdr',
    bgHex: 0x120e1a,
    fogHex: 0x16111f,
    fogDensity: 0.0032,
    exposure: 1.02,
    wallColor: 0x1e222e,
    wallSecondary: 0x0f1219,
    archColor: 0x2c3242,
    floorTint: 0x3d414d,
    reflectionStrength: 0.54,
    softboxColor: 0xffefe0,
    softboxIntensity: 2.5,
    ledPrimary: 0xff6a2a,
    ledSecondary: 0x2aa8ff,
    keyColor: 0xffdfb8,
    keyIntensity: 3.1,
    fillColor: 0x7fa8dc,
    fillIntensity: 1.1,
    rimColor: 0x2aa8ff,
    rimIntensity: 2.5,
    hemiSky: 0x9b7294,
    hemiGround: 0x241d29,
    hemiIntensity: 0.88,
    shaftColor: 0xff9b54,
    shaftOpacity: 0.11,
    dustColor: 0xffd2a6,
    dustOpacity: 0.42,
    skyTop: '#1a1a3d',
    skyMid: '#8b3e5b',
    skyHorizon: '#ff9048',
    sunColor: '#ffd485',
    sunHeight: 0.24,
    cityColor: '#1d1629',
    windowLit: '#ffcf87',
    trafficGlow: 0.85,
    neonBoost: 1.18,
  },
  night: {
    id: 'night',
    label: 'Night Neon',
    icon: '🌙',
    hdrUrl: './assets/hdr/night.hdr',
    bgHex: 0x060914,
    fogHex: 0x070b18,
    fogDensity: 0.0034,
    exposure: 1.06,
    wallColor: 0x121622,
    wallSecondary: 0x0a0d16,
    archColor: 0x1d2436,
    floorTint: 0x242a38,
    reflectionStrength: 0.62,
    softboxColor: 0xe6f2ff,
    softboxIntensity: 2.2,
    ledPrimary: 0x2aa8ff,
    ledSecondary: 0xff6a2a,
    keyColor: 0xeaf2ff,
    keyIntensity: 2.8,
    fillColor: 0x3b82f6,
    fillIntensity: 0.95,
    rimColor: 0xff6a2a,
    rimIntensity: 2.9,
    hemiSky: 0x2d4375,
    hemiGround: 0x0c101b,
    hemiIntensity: 0.72,
    shaftColor: 0x5cc4ff,
    shaftOpacity: 0.095,
    dustColor: 0x9bd7ff,
    dustOpacity: 0.46,
    skyTop: '#050814',
    skyMid: '#0f1c3f',
    skyHorizon: '#2a2254',
    sunColor: '#9ec4ff',
    sunHeight: 0.55,
    cityColor: '#090d1c',
    windowLit: '#60b8ff',
    trafficGlow: 1.25,
    neonBoost: 1.55,
  },
};

export function getSavedLobbyTheme() {
  try {
    const saved = localStorage.getItem(LOBBY_THEME_STORAGE_KEY);
    if (saved && LOBBY_THEMES[saved]) return saved;
  } catch (_) {}
  return 'sunset';
}

export function saveLobbyTheme(themeId) {
  try {
    if (LOBBY_THEMES[themeId]) localStorage.setItem(LOBBY_THEME_STORAGE_KEY, themeId);
  } catch (_) {}
}

function makeCanvasTexture(width, height, drawFn, repeat = [1, 1], srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTextures() {
  // High-gloss epoxy concrete floor with painted bay lanes, safety stripes, tire marks & subtle puddles
  const colorTex = makeCanvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#252a33';
    ctx.fillRect(0, 0, w, h);

    // Subtle concrete tile modulation
    const tiles = 8;
    const tw = w / tiles;
    const th = h / tiles;
    for (let gx = 0; gx < tiles; gx++) {
      for (let gy = 0; gy < tiles; gy++) {
        const shade = 34 + ((gx * 7 + gy * 13) % 9);
        ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 11})`;
        ctx.fillRect(gx * tw + 2, gy * th + 2, tw - 4, th - 4);
      }
    }

    // Expansion joint seams
    ctx.strokeStyle = 'rgba(10, 13, 18, 0.72)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= tiles; i++) {
      ctx.beginPath();
      ctx.moveTo(i * tw, 0);
      ctx.lineTo(i * tw, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * th);
      ctx.lineTo(w, i * th);
      ctx.stroke();
    }

    // Fine micro-aggregate speckle
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const a = 0.04 + Math.random() * 0.08;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.4})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Tire marks leading from exit garage door toward turntable center
    const cx = w * 0.484;
    const drawTireStreak = (xPos) => {
      const grad = ctx.createLinearGradient(0, h * 0.55, 0, h * 0.98);
      grad.addColorStop(0, 'rgba(6, 7, 10, 0.0)');
      grad.addColorStop(0.25, 'rgba(6, 7, 10, 0.42)');
      grad.addColorStop(1, 'rgba(6, 7, 10, 0.12)');
      ctx.fillStyle = grad;
      ctx.fillRect(xPos - 9, h * 0.55, 18, h * 0.43);
      ctx.fillRect(xPos - 6, h * 0.55, 3, h * 0.43);
      ctx.fillRect(xPos + 3, h * 0.55, 3, h * 0.43);
    };
    drawTireStreak(cx - 26);
    drawTireStreak(cx + 26);

    // Painted showroom bay lane lines
    ctx.strokeStyle = 'rgba(226, 234, 246, 0.36)';
    ctx.lineWidth = 4;
    ctx.strokeRect(110, 120, w - 220, h - 240);

    // Center runway dashes from door to turntable
    ctx.strokeStyle = 'rgba(255, 106, 42, 0.55)';
    ctx.lineWidth = 5;
    ctx.setLineDash([28, 22]);
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.69);
    ctx.lineTo(cx, h * 0.96);
    ctx.stroke();
    ctx.setLineDash([]);

    // Blue & orange painted perimeter rings around the turntable recess
    const cy = h * 0.5;
    ctx.strokeStyle = 'rgba(42, 168, 255, 0.46)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, 178, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 106, 42, 0.58)';
    ctx.lineWidth = 4;
    ctx.setLineDash([36, 18]);
    ctx.beginPath();
    ctx.arc(cx, cy, 198, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Diagonal hazard safety stripes near the garage door
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 125, h * 0.92, 250, 26);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 160, 36, 0.62)';
    ctx.fillRect(cx - 125, h * 0.92, 250, 26);
    ctx.fillStyle = 'rgba(18, 20, 26, 0.85)';
    for (let sx = -150; sx < 280; sx += 30) {
      ctx.beginPath();
      ctx.moveTo(cx + sx, h * 0.92 + 26);
      ctx.lineTo(cx + sx + 15, h * 0.92 + 26);
      ctx.lineTo(cx + sx + 35, h * 0.92);
      ctx.lineTo(cx + sx + 20, h * 0.92);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }, [1, 1], true);
  colorTex.wrapS = THREE.ClampToEdgeWrapping;
  colorTex.wrapT = THREE.ClampToEdgeWrapping;

  // Gloss / puddle variation mask (darker = glossier reflection, brighter = rougher epoxy)
  const roughTex = makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#484848';
    ctx.fillRect(0, 0, w, h);

    // Subtle brushed polish zones
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const r = 18 + Math.random() * 62;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const bright = Math.random() > 0.45;
      g.addColorStop(0, bright ? 'rgba(110,110,110,0.18)' : 'rgba(18,18,18,0.28)');
      g.addColorStop(1, 'rgba(72,72,72,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp glossy puddle/clearcoat patches reflecting lights
    const puddles = [
      [w * 0.32, h * 0.46, 54],
      [w * 0.68, h * 0.56, 62],
      [w * 0.48, h * 0.78, 70],
      [w * 0.38, h * 0.28, 48],
      [w * 0.66, h * 0.34, 44],
    ];
    for (const [px, py, pr] of puddles) {
      const g = ctx.createRadialGradient(px, py, 6, px, py, pr);
      g.addColorStop(0, 'rgba(6,6,6,0.92)');
      g.addColorStop(0.6, 'rgba(14,14,14,0.55)');
      g.addColorStop(1, 'rgba(72,72,72,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [1, 1], false);
  roughTex.wrapS = THREE.ClampToEdgeWrapping;
  roughTex.wrapT = THREE.ClampToEdgeWrapping;

  return { colorTex, roughTex };
}

function createTurntableDeckTexture() {
  return makeCanvasTexture(1024, 1024, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.5);
    bg.addColorStop(0, '#1e2430');
    bg.addColorStop(0.7, '#141923');
    bg.addColorStop(1, '#0c1017');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Brushed radial grooves
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    for (let r = 60; r < 500; r += 8) {
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Precision degree ticks around perimeter
    for (let deg = 0; deg < 360; deg += 5) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const rIn = major ? 416 : 434;
      const rOut = 456;
      ctx.strokeStyle = major ? 'rgba(42, 168, 255, 0.72)' : 'rgba(226, 232, 240, 0.25)';
      ctx.lineWidth = major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
      ctx.lineTo(cx + Math.cos(rad) * rOut, cy + Math.sin(rad) * rOut);
      ctx.stroke();
    }

    // Center subtle brand ring + alignment hairlines
    ctx.strokeStyle = 'rgba(255, 106, 42, 0.46)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 290, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 380, cy);
    ctx.lineTo(cx + 380, cy);
    ctx.moveTo(cx, cy - 380);
    ctx.lineTo(cx, cy + 380);
    ctx.stroke();
  }, [1, 1], true);
}

function createBannerTexture(title, subtitle, accentHex, bgHex = '#101520') {
  return makeCanvasTexture(256, 640, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);

    // Subtle carbon diagonal weave
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w + h; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 120, h);
      ctx.stroke();
    }

    // Bold accent bar
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, w, 18);
    ctx.fillRect(0, h - 76, w, 76);

    // Geometric emblem
    ctx.save();
    ctx.translate(w / 2, 165);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(54, 0);
    ctx.lineTo(0, 58);
    ctx.lineTo(-54, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title.slice(0, 1), 0, 2);
    ctx.restore();

    // Vertical speed stripes
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(28 + i * 24, 270, 10, 120);
    }

    // Brand name
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, 468);

    ctx.fillStyle = accentHex;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText(subtitle, w / 2, 508);

    ctx.fillStyle = '#090c12';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('MOTORSPORT DIV.', w / 2, h - 32);
  }, [1, 1], true);
}

function createPosterTexture(title, accentA, accentB) {
  return makeCanvasTexture(384, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0c111d');
    g.addColorStop(0.55, accentA);
    g.addColorStop(1, '#080a12');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Stylized speed-lines
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 12; i++) {
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, 110 + i * 28);
      ctx.lineTo(w, 60 + i * 22);
      ctx.stroke();
    }

    // Sleek abstract coupe silhouette
    ctx.fillStyle = 'rgba(5, 8, 15, 0.88)';
    ctx.beginPath();
    ctx.moveTo(30, 320);
    ctx.lineTo(68, 265);
    ctx.quadraticCurveTo(165, 200, 265, 222);
    ctx.lineTo(350, 270);
    ctx.lineTo(358, 322);
    ctx.closePath();
    ctx.fill();

    // Glowing wheel arcs
    ctx.strokeStyle = accentB;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(110, 322, 32, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(285, 322, 32, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, 28, 76);
    ctx.fillStyle = accentB;
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.fillText('SERIES // X-CLASS', 28, 108);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('NOCTURNE GRAND PRIX', 28, h - 38);
  }, [1, 1], true);
}

function createNeonSignTexture(text, colorHex) {
  return makeCanvasTexture(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = colorHex;
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 3;
    ctx.strokeText(text, w / 2, h / 2);
  }, [1, 1], true);
}

function createGarageDoorTexture() {
  return makeCanvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2c323c';
    ctx.fillRect(0, 0, w, h);
    const slats = 18;
    const sh = h / slats;
    for (let i = 0; i < slats; i++) {
      const y = i * sh;
      const g = ctx.createLinearGradient(0, y, 0, y + sh);
      g.addColorStop(0, '#444d5b');
      g.addColorStop(0.25, '#2e343f');
      g.addColorStop(0.8, '#232832');
      g.addColorStop(1, '#12151c');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, w, sh);
    }
    // Frosted industrial window row near eye height
    ctx.fillStyle = 'rgba(130, 185, 235, 0.25)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(28 + i * 120, h * 0.44, 96, 26);
      ctx.strokeStyle = '#11151c';
      ctx.lineWidth = 4;
      ctx.strokeRect(28 + i * 120, h * 0.44, 96, 26);
    }
    // Subtle bottom hazard band
    ctx.fillStyle = 'rgba(255, 106, 42, 0.72)';
    ctx.fillRect(0, h - 22, w, 22);
    ctx.fillStyle = '#14171f';
    for (let x = -32; x < w + 32; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + 22, h);
      ctx.lineTo(x + 40, h - 22);
      ctx.lineTo(x + 18, h - 22);
      ctx.closePath();
      ctx.fill();
    }
  }, [1, 1], true);
}

function createWindowSkylineMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.FrontSide,
    uniforms: {
      uTime: { value: 0 },
      uSkyTop: { value: new THREE.Color('#1a1a3d') },
      uSkyMid: { value: new THREE.Color('#8b3e5b') },
      uSkyHorizon: { value: new THREE.Color('#ff9048') },
      uSunColor: { value: new THREE.Color('#ffd485') },
      uSunHeight: { value: 0.24 },
      uCityColor: { value: new THREE.Color('#1d1629') },
      uWindowLit: { value: new THREE.Color('#ffcf87') },
      uTrafficGlow: { value: 0.85 },
      uParallaxOffset: { value: 0.0 },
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
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform float uSunHeight;
      uniform vec3 uCityColor;
      uniform vec3 uWindowLit;
      uniform float uTrafficGlow;
      uniform float uParallaxOffset;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 uv = vUv;
        float h = uv.y;

        // Sky gradient
        vec3 col = mix(uSkyHorizon, uSkyMid, smoothstep(0.18, 0.56, h));
        col = mix(col, uSkyTop, smoothstep(0.48, 0.98, h));

        // Sun / Moon orb + atmospheric glow
        vec2 sunPos = vec2(0.54 + uParallaxOffset * 0.06, uSunHeight + 0.16);
        float dSun = length((uv - sunPos) * vec2(2.2, 1.0));
        col += uSunColor * (exp(-dSun * 4.5) * 0.52 + smoothstep(0.085, 0.05, dSun) * 0.85);

        // Moving layered clouds
        vec2 cloudUv = vec2(uv.x * 4.5 + uTime * 0.012 + uParallaxOffset, uv.y * 5.0);
        float cl = noise(cloudUv) * 0.6 + noise(cloudUv * 2.1 + 3.2) * 0.4;
        float cloudMask = smoothstep(0.46, 0.78, cl) * smoothstep(0.28, 0.62, h) * (1.0 - smoothstep(0.84, 1.0, h));
        col = mix(col, mix(uSkyHorizon, vec3(1.0), 0.35), cloudMask * 0.34);

        // Far mountain ridge
        float mtn = 0.25 + 0.09 * sin((uv.x + uParallaxOffset * 0.2) * 9.0) + 0.045 * sin((uv.x + uParallaxOffset * 0.2) * 23.0 + 1.4);
        if (h < mtn) {
          col = mix(uCityColor * 1.35, uSkyHorizon * 0.42, 0.35);
        }

        // City tower silhouettes (parallax layer)
        float cx = (uv.x + uParallaxOffset * 0.35) * 34.0;
        float bid = floor(cx);
        float bx = fract(cx);
        float bHeight = 0.18 + hash(vec2(bid, 4.7)) * 0.26;
        if (hash(vec2(bid, 1.3)) > 0.22 && h < bHeight && bx > 0.08 && bx < 0.92) {
          col = uCityColor;
          // Lit office windows
          vec2 wGrid = vec2(bx * 5.0, h * 46.0);
          vec2 wid = floor(wGrid);
          vec2 wf = fract(wGrid);
          float lit = step(0.62, hash(vec2(bid * 13.0 + wid.x, wid.y)));
          float winMask = step(0.22, wf.x) * step(wf.x, 0.78) * step(0.25, wf.y) * step(wf.y, 0.76);
          float twinkle = 0.8 + 0.2 * sin(uTime * 0.8 + hash(wid + bid) * 20.0);
          col += uWindowLit * lit * winMask * twinkle * 0.55 * (0.4 + uTrafficGlow * 0.6);
        }

        // Distant highway deck + animated headlight / taillight streaks
        if (h < 0.14) {
          col = mix(uCityColor * 0.75, uCityColor * 0.4, h / 0.14);
          // Warm red taillights moving right
          float lane1 = smoothstep(0.012, 0.0, abs(h - 0.095));
          float streak1 = pow(max(0.0, sin((uv.x * 18.0 - uTime * 2.4) * 3.14159)), 10.0);
          col += vec3(1.0, 0.22, 0.12) * lane1 * streak1 * 1.4 * uTrafficGlow;

          // Cool white/blue headlights moving left
          float lane2 = smoothstep(0.012, 0.0, abs(h - 0.068));
          float streak2 = pow(max(0.0, sin((uv.x * 16.0 + uTime * 3.1 + 1.5) * 3.14159)), 10.0);
          col += vec3(0.95, 0.92, 0.78) * lane2 * streak2 * 1.35 * uTrafficGlow;

          // Highway orange sodium lamp dots
          float lamps = pow(max(0.0, sin(uv.x * 48.0)), 22.0) * smoothstep(0.018, 0.0, abs(h - 0.122));
          col += vec3(1.0, 0.68, 0.28) * lamps * 0.9 * uTrafficGlow;
        }

        // Subtle atmospheric glass reflection tint
        col += mix(uSkyHorizon, uSkyTop, 0.5) * 0.04;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createGodRayMaterial(colorHex, opacity) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uPulse: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPulse;
      varying vec2 vUv;
      void main() {
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
        float edgeFade = sin(vUv.x * 3.14159265);
        edgeFade = pow(max(0.0, edgeFade), 1.85);
        float alpha = verticalFade * edgeFade * uOpacity * uPulse;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

function createPlanarFloorMaterial(colorTex, roughTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseMap: { value: colorTex },
      uRoughMap: { value: roughTex },
      uReflectMap: { value: null },
      uTexMatrix: { value: new THREE.Matrix4() },
      uFloorTint: { value: new THREE.Color(0x4f5360) },
      uReflectStrength: { value: 0.48 },
      uHasReflect: { value: 0.0 },
      uAccentA: { value: new THREE.Color(0xff6a2a) },
      uAccentB: { value: new THREE.Color(0x2aa8ff) },
      uTime: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 uTexMatrix;
      varying vec2 vUv;
      varying vec4 vReflectUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vReflectUv = uTexMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBaseMap;
      uniform sampler2D uRoughMap;
      uniform sampler2D uReflectMap;
      uniform vec3 uFloorTint;
      uniform float uReflectStrength;
      uniform float uHasReflect;
      uniform vec3 uAccentA;
      uniform vec3 uAccentB;
      uniform float uTime;
      varying vec2 vUv;
      varying vec4 vReflectUv;
      varying vec3 vWorldPos;

      void main() {
        vec3 base = texture2D(uBaseMap, vUv).rgb * uFloorTint * 1.65;
        float rough = texture2D(uRoughMap, vUv).r;
        float gloss = 1.0 - smoothstep(0.03, 0.72, rough);

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(viewDir.y, 0.0, 1.0);
        float fresnel = 0.22 + 0.78 * pow(1.0 - ndotv, 3.0);

        // Subtle overhead lighting hotspot pool around the turntable
        float distCenter = length(vUv - vec2(0.484, 0.5));
        float pool = exp(-distCenter * distCenter * 10.5) * 0.24;
        base += vec3(pool * 0.92, pool * 0.95, pool * 1.04);

        // Subtle orange/blue bounce glow from the turntable LEDs onto the epoxy floor
        float ringGlow = exp(-pow(abs(distCenter - 0.145) * 24.0, 2.0));
        float angle = atan(vUv.y - 0.5, vUv.x - 0.484);
        float sweep = 0.5 + 0.5 * sin(angle * 2.0 - uTime * 1.15);
        base += mix(uAccentA, uAccentB, sweep) * ringGlow * 0.28;

        vec3 col = base;
        if (uHasReflect > 0.5) {
          vec2 projUv = vReflectUv.xy / max(0.0001, vReflectUv.w);
          vec3 refl = vec3(0.0);
          // 5-tap micro-blur proportional to roughness so puddles look razor-sharp and matte epoxy looks satin
          float blur = (1.0 - gloss) * 0.0042 + 0.0006;
          refl += texture2D(uReflectMap, projUv).rgb * 0.40;
          refl += texture2D(uReflectMap, projUv + vec2(blur, 0.0)).rgb * 0.15;
          refl += texture2D(uReflectMap, projUv - vec2(blur, 0.0)).rgb * 0.15;
          refl += texture2D(uReflectMap, projUv + vec2(0.0, blur)).rgb * 0.15;
          refl += texture2D(uReflectMap, projUv - vec2(0.0, blur)).rgb * 0.15;
          float reflAmt = clamp(uReflectStrength * (0.36 + 0.64 * gloss) * (0.58 + 0.65 * fresnel), 0.0, 0.78);
          col = mix(col, refl, reflAmt);
        }

        // Soft corner darkening so the room feels grounded
        float edge = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)) * 2.0;
        col *= 1.0 - smoothstep(0.76, 1.04, edge) * 0.22;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function buildEngineOnStand() {
  const g = new THREE.Group();
  const standMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.42, metalness: 0.85 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xff6a2a, roughness: 0.32, metalness: 0.65 });
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x565d68, roughness: 0.38, metalness: 0.9 });
  const coverMat = new THREE.MeshStandardMaterial({ color: 0xd94826, roughness: 0.26, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.14, metalness: 0.96 });

  // Base H-frame stand
  const baseSpine = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 1.15), standMat);
  baseSpine.position.y = 0.16;
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.12), standMat);
  frontBar.position.set(0, 0.16, 0.52);
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.12), standMat);
  rearBar.position.set(0, 0.16, -0.52);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.05, 0.13), accentMat);
  post.position.set(0, 0.68, -0.45);
  post.rotation.x = 0.12;
  g.add(baseSpine, frontBar, rearBar, post);

  // Casters
  for (const [cx, cz] of [[-0.44, 0.52], [0.44, 0.52], [-0.44, -0.52], [0.44, -0.52]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 12), standMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(cx, 0.06, cz);
    g.add(wheel);
  }

  // V10 Engine Block
  const eng = new THREE.Group();
  eng.position.set(0, 1.08, 0.04);
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.78), blockMat);
  eng.add(core);
  for (const side of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.76), blockMat);
    bank.position.set(side * 0.24, 0.22, 0);
    bank.rotation.z = side * -0.58;
    const valveCover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.72), coverMat);
    valveCover.position.set(side * 0.34, 0.38, 0);
    valveCover.rotation.z = side * -0.58;
    eng.add(bank, valveCover);
    // 5 intake velocity stacks / header pipes per bank
    for (let i = 0; i < 5; i++) {
      const zOff = -0.26 + i * 0.13;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.28, 10), chromeMat);
      pipe.position.set(side * 0.13, 0.48, zOff);
      pipe.rotation.z = side * 0.45;
      eng.add(pipe);
    }
  }
  const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.7), chromeMat);
  plenum.position.set(0, 0.58, 0);
  const oilPan = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.7), standMat);
  oilPan.position.set(0, -0.28, 0);
  eng.add(plenum, oilPan);
  g.add(eng);
  return g;
}

function buildTrophyMesh(colorHex, scale = 1.0) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.18, metalness: 0.94 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.35, metalness: 0.3 });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 16), baseMat);
  plinth.position.y = 0.06;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.16, 12), metal);
  stem.position.y = 0.2;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.055, 0.22, 18), metal);
  cup.position.y = 0.37;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.015, 8, 18), metal);
  ring.position.set(0, 0.39, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(plinth, stem, cup, ring);
  g.scale.setScalar(scale);
  return g;
}

function buildWheelMesh(radius = 0.36, width = 0.26, rimColor = 0xdbe4ee) {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171a20, roughness: 0.88, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.2, metalness: 0.92 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.01, 20), rimMat);
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width + 0.03, 12), tireMat);
  hub.rotation.z = Math.PI / 2;
  g.add(tire, rim, hub);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.02, radius * 1.24, 0.045), rimMat);
    spoke.rotation.x = (i * Math.PI) / 5;
    g.add(spoke);
  }
  return g;
}

function buildPottedPlant() {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x252a33, roughness: 0.55, metalness: 0.2 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2b5d3f, roughness: 0.72, metalness: 0.05 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.9 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.68, 16), potMat);
  pot.position.y = 0.34;
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), trunkMat);
  soil.position.y = 0.67;
  g.add(pot, soil);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1.35, 8), trunkMat);
  trunk.position.y = 1.28;
  g.add(trunk);
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.92, 6), leafMat);
    frond.position.set(Math.cos(ang) * 0.24, 1.85 + (i % 2) * 0.22, Math.sin(ang) * 0.24);
    frond.rotation.z = -Math.cos(ang) * 0.78;
    frond.rotation.x = Math.sin(ang) * 0.78;
    g.add(frond);
  }
  return g;
}

export function createLobbyShowroomAsset(scene, renderer) {
  const root = new THREE.Group();
  root.name = 'LobbyShowroomHall';
  root.visible = false;
  scene.add(root);

  const HALL_W = 40;
  const HALL_D = 30;
  const HALL_H = 12;
  const FLOOR_Y = -0.185;
  const TURN_X = -0.65;
  const TURN_Z = 0;
  const TURN_RADIUS = 5.45;

  // Theme-sensitive material registries
  const wallMats = [];
  const wallSecMats = [];
  const archMats = [];
  const ledPrimaryMats = [];
  const ledSecondaryMats = [];
  const softboxMats = [];
  const godRayMats = [];

  const mainWallMat = new THREE.MeshStandardMaterial({ color: 0x232732, roughness: 0.66, metalness: 0.22 });
  const secWallMat = new THREE.MeshStandardMaterial({ color: 0x171a22, roughness: 0.45, metalness: 0.65 });
  const archMat = new THREE.MeshStandardMaterial({ color: 0x353b4a, roughness: 0.42, metalness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.36, metalness: 0.85 });
  const brushedMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.28, metalness: 0.9 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad4ff,
    transparent: true,
    opacity: 0.14,
    roughness: 0.08,
    metalness: 0.1,
    envMapIntensity: 1.5,
  });

  wallMats.push(mainWallMat);
  wallSecMats.push(secWallMat);
  archMats.push(archMat);

  // Load local CC0 concrete panel textures onto the architectural walls
  const texLoader = new THREE.TextureLoader();
  const concreteDiff = texLoader.load('./assets/pbr/concrete_panels_Diffuse.webp');
  concreteDiff.wrapS = concreteDiff.wrapT = THREE.RepeatWrapping;
  concreteDiff.repeat.set(4, 2);
  concreteDiff.colorSpace = THREE.SRGBColorSpace;
  const concreteRough = texLoader.load('./assets/pbr/concrete_panels_Rough.webp');
  concreteRough.wrapS = concreteRough.wrapT = THREE.RepeatWrapping;
  concreteRough.repeat.set(4, 2);
  const concreteNor = texLoader.load('./assets/pbr/concrete_panels_nor_gl.webp');
  concreteNor.wrapS = concreteNor.wrapT = THREE.RepeatWrapping;
  concreteNor.repeat.set(4, 2);
  mainWallMat.map = concreteDiff;
  mainWallMat.roughnessMap = concreteRough;
  mainWallMat.normalMap = concreteNor;
  mainWallMat.normalScale.set(0.55, 0.55);

  const ledMatPrimary = new THREE.MeshBasicMaterial({ color: 0xff6a2a });
  const ledMatSecondary = new THREE.MeshBasicMaterial({ color: 0x2aa8ff });
  const softboxMat = new THREE.MeshBasicMaterial({ color: 0xffefe0 });
  ledPrimaryMats.push(ledMatPrimary);
  ledSecondaryMats.push(ledMatSecondary);
  softboxMats.push(softboxMat);

  // ======================
  // 1. HIGH-GLOSS REFLECTIVE EPOXY FLOOR (REAL PLANAR REFLECTION PASS)
  // ======================
  const { colorTex: floorColorTex, roughTex: floorRoughTex } = createFloorTextures();
  const floorMat = createPlanarFloorMaterial(floorColorTex, floorRoughTex);
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, FLOOR_Y, 0);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Shadow catcher overlay just above the custom shader floor so key light shadows render crisply
  const shadowCatcher = new THREE.Mesh(
    new THREE.PlaneGeometry(HALL_W, HALL_D),
    new THREE.ShadowMaterial({ opacity: 0.42 })
  );
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.position.set(0, FLOOR_Y + 0.004, 0);
  shadowCatcher.receiveShadow = true;
  root.add(shadowCatcher);

  // Planar reflection resources
  let reflectRT = null;
  let reflectSize = 512;
  let reflectEnabled = true;
  const virtualCamera = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const mirrorPlane = new THREE.Plane();
  const normal = new THREE.Vector3(0, 1, 0);
  const reflectorWorldPos = new THREE.Vector3();
  const cameraWorldPos = new THREE.Vector3();
  const view = new THREE.Vector3();
  const target = new THREE.Vector3();
  const lookAtPosition = new THREE.Vector3(0, 0, -1);
  const rotationMatrix = new THREE.Matrix4();
  const q = new THREE.Vector4();
  const clipPlane = new THREE.Vector4();

  function ensureReflectRT(size) {
    if (reflectRT && reflectRT.width === size) return;
    if (reflectRT) reflectRT.dispose();
    reflectRT = new THREE.WebGLRenderTarget(size, size, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });
    floorMat.uniforms.uReflectMap.value = reflectRT.texture;
  }
  ensureReflectRT(reflectSize);

  // ======================
  // 2. MODELED THICK CIRCULAR TURNTABLE (TOP FLUSH AT Y = 0.00)
  // ======================
  const turntableGroup = new THREE.Group();
  turntableGroup.position.set(TURN_X, -0.025, TURN_Z);
  root.add(turntableGroup);

  const ttDeckTex = createTurntableDeckTexture();
  const ttDeckMat = new THREE.MeshStandardMaterial({
    map: ttDeckTex,
    roughness: 0.18,
    metalness: 0.72,
    envMapIntensity: 1.45,
  });
  const ttDeck = new THREE.Mesh(new THREE.CylinderGeometry(TURN_RADIUS - 0.12, TURN_RADIUS - 0.08, 0.16, 72), ttDeckMat);
  ttDeck.position.y = -0.08;
  ttDeck.receiveShadow = true;
  turntableGroup.add(ttDeck);

  // Outer chamfered brushed-metal rim
  const ttRim = new THREE.Mesh(new THREE.CylinderGeometry(TURN_RADIUS + 0.18, TURN_RADIUS + 0.42, 0.155, 72), brushedMat);
  ttRim.position.y = -0.083;
  ttRim.receiveShadow = true;
  turntableGroup.add(ttRim);

  // Animated LED ring segments around turntable perimeter (counter-rotate for motion effect!)
  const ttLedGroup = new THREE.Group();
  turntableGroup.add(ttLedGroup);
  const ttLedSegments = [];
  const SEG_COUNT = 24;
  for (let i = 0; i < SEG_COUNT; i++) {
    const a0 = (i / SEG_COUNT) * Math.PI * 2;
    const arcLen = (Math.PI * 2) / SEG_COUNT - 0.04;
    const segGeo = new THREE.RingGeometry(TURN_RADIUS - 0.04, TURN_RADIUS + 0.09, 8, 1, a0, arcLen);
    const segMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff6a2a : 0x2aa8ff, side: THREE.DoubleSide });
    const seg = new THREE.Mesh(segGeo, segMat);
    seg.rotation.x = -Math.PI / 2;
    seg.position.y = 0.006;
    ttLedGroup.add(seg);
    ttLedSegments.push({ mat: segMat, idx: i });
  }
  let turntableAngle = 0;

  // Secondary lower LED halo strip wrapping the outer bevel
  const ttOuterHalo = new THREE.Mesh(
    new THREE.TorusGeometry(TURN_RADIUS + 0.34, 0.028, 8, 72),
    ledMatSecondary
  );
  ttOuterHalo.rotation.x = Math.PI / 2;
  ttOuterHalo.position.y = -0.11;
  turntableGroup.add(ttOuterHalo);

  // Soft contact shadow decal under hero car position
  const contactShadowTex = makeCanvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 18, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.72)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.28)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, [1, 1], false);
  const carContactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 8.2),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.72, depthWrite: false })
  );
  carContactShadow.rotation.x = -Math.PI / 2;
  carContactShadow.position.set(1.0, 0.008, 0);
  turntableGroup.add(carContactShadow);

  // ======================
  // 3. BACK HERO WALL (Z = -15) — RESERVED FOR STAGE 2 BRAND SIGN + LED WALL
  // ======================
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, HALL_H, 0.5), mainWallMat);
  backWall.position.set(0, FLOOR_Y + HALL_H / 2, -HALL_D / 2 - 0.25);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Recessed dark hero center panel where Stage 2's 10m 3D sign will mount
  const heroBackplate = new THREE.Mesh(new THREE.BoxGeometry(16.8, 6.4, 0.28), secWallMat);
  heroBackplate.position.set(0, 5.8, -HALL_D / 2 + 0.14);
  root.add(heroBackplate);

  // Architectural horizontal brushed-metal louvers across the hero backing
  for (let ly = 3.2; ly <= 8.4; ly += 0.65) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.06, 0.08), steelMat);
    louver.position.set(0, ly, -HALL_D / 2 + 0.31);
    root.add(louver);
  }

  // Top & bottom glowing trim bars framing the hero wall bay
  const heroTrimTop = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.09, 0.12), ledMatPrimary);
  heroTrimTop.position.set(0, 9.0, -HALL_D / 2 + 0.28);
  const heroTrimBot = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.09, 0.12), ledMatSecondary);
  heroTrimBot.position.set(0, 2.6, -HALL_D / 2 + 0.28);
  root.add(heroTrimTop, heroTrimBot);

  // Stage 2: mount 3D extruded chrome/neon brand wall + animated LED video wall
  const brandWall = createLobbyBrandWallAsset(root);
  let reduceMotion = false;
  let garageDoorOpen = 0;

  // Vertical brushed-metal architectural ribs along back wall wings
  for (const x of [-17.5, -14.5, -11.5, -9.2, 9.2, 11.5, 14.5, 17.5]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.42, HALL_H, 0.55), archMat);
    rib.position.set(x, FLOOR_Y + HALL_H / 2, -HALL_D / 2 + 0.24);
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.06, HALL_H - 1.2, 0.08), x < 0 ? ledMatPrimary : ledMatSecondary);
    led.position.set(x, FLOOR_Y + HALL_H / 2, -HALL_D / 2 + 0.53);
    root.add(rib, led);
  }

  // Framed automotive posters flanking the hero wall
  const posterSpecs = [
    [-16.0, 4.2, 'APEX X', '#2e1d36', '#ff6a2a'],
    [-13.0, 4.2, 'V12 GT', '#13283d', '#2aa8ff'],
    [13.0, 4.2, 'NITRO', '#2b1a14', '#ff6a2a'],
    [16.0, 4.2, 'HYPER', '#122238', '#38bdf8'],
  ];
  for (const [px, py, title, cA, cB] of posterSpecs) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.85, 0.12), steelMat);
    frame.position.set(px, py, -HALL_D / 2 + 0.18);
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(1.92, 2.62),
      new THREE.MeshBasicMaterial({ map: createPosterTexture(title, cA, cB) })
    );
    art.position.set(px, py, -HALL_D / 2 + 0.25);
    root.add(frame, art);
  }

  // ======================
  // 4. FRONT / EXIT WALL (Z = +15) WITH ROLLING GARAGE DOOR
  // ======================
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, HALL_H, 0.5), mainWallMat);
  frontWall.position.set(0, FLOOR_Y + HALL_H / 2, HALL_D / 2 + 0.25);
  root.add(frontWall);

  // Rolling steel garage door (recessed cleanly at center)
  const garageDoorMat = new THREE.MeshStandardMaterial({
    map: createGarageDoorTexture(),
    roughness: 0.42,
    metalness: 0.68,
  });
  const garageDoor = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), garageDoorMat);
  garageDoor.position.set(0, FLOOR_Y + 2.7, HALL_D / 2 - 0.08);
  garageDoor.rotation.y = Math.PI;
  root.add(garageDoor);

  // Guide tracks + overhead drum housing
  for (const sx of [-4.9, 4.9]) {
    const track = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.6, 0.34), steelMat);
    track.position.set(sx, FLOOR_Y + 2.8, HALL_D / 2 - 0.18);
    root.add(track);
  }
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 10.2, 18), brushedMat);
  drum.rotation.z = Math.PI / 2;
  drum.position.set(0, FLOOR_Y + 5.75, HALL_D / 2 - 0.36);
  root.add(drum);

  // Illuminated EXIT EXPRESSWAY header sign above garage door
  const exitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 1.0),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('EXIT // EXPRESSWAY', '#ff6a2a'), transparent: true })
  );
  exitSign.position.set(0, FLOOR_Y + 6.9, HALL_D / 2 - 0.08);
  exitSign.rotation.y = Math.PI;
  root.add(exitSign);

  // Front wall LED accent strips
  for (const sx of [-12, 12]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.08, 0.08), sx < 0 ? ledMatSecondary : ledMatPrimary);
    bar.position.set(sx, FLOOR_Y + 7.2, HALL_D / 2 - 0.08);
    root.add(bar);
  }

  // ======================
  // 5. ARCHED SIDE WALLS (X = ±20) + FLOOR-TO-CEILING ANIMATED SKYLINE WINDOWS
  // ======================
  const skylineMat = createWindowSkylineMaterial();

  for (const side of [-1, 1]) {
    const wallX = side * (HALL_W / 2);

    // Low concrete dado wainscot wall
    const dado = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, HALL_D), secWallMat);
    dado.position.set(wallX, FLOOR_Y + 0.57, 0);
    root.add(dado);

    // Animated exterior skyline plane just behind the glass window
    const skylinePlane = new THREE.Mesh(new THREE.PlaneGeometry(HALL_D - 0.6, HALL_H - 1.3), skylineMat);
    skylinePlane.position.set(wallX + side * 0.48, FLOOR_Y + 1.1 + (HALL_H - 1.3) / 2, 0);
    skylinePlane.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    root.add(skylinePlane);

    // Subtle interior glass pane with architectural mullions
    const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(HALL_D - 1, HALL_H - 1.5), glassMat);
    glassPane.position.set(wallX + side * 0.14, FLOOR_Y + 1.15 + (HALL_H - 1.5) / 2, 0);
    glassPane.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
    root.add(glassPane);

    // Horizontal aluminum mullions
    for (const my of [4.2, 7.6]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, HALL_D), steelMat);
      mullion.position.set(wallX, my, 0);
      root.add(mullion);
    }

    // 5 monumental arched architectural ribs per side with recessed LED strips
    for (let i = 0; i < 5; i++) {
      const z = -12 + i * 6;
      // Vertical pillar leg
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, HALL_H - 2.4, 1.05), archMat);
      pillar.position.set(wallX - side * 0.35, FLOOR_Y + (HALL_H - 2.4) / 2, z);
      root.add(pillar);

      // Curved upper haunch joining wall to ceiling truss
      const haunch = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.02), archMat);
      haunch.position.set(wallX - side * 1.4, HALL_H - 1.65, z);
      haunch.rotation.z = side * 0.58;
      root.add(haunch);

      // Recessed LED strip glowing along the inner arch rib
      const ledStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, HALL_H - 3.0, 0.1),
        i % 2 === 0 ? ledMatPrimary : ledMatSecondary
      );
      ledStrip.position.set(wallX - side * 0.82, FLOOR_Y + (HALL_H - 2.2) / 2, z);
      root.add(ledStrip);
    }

    // Volumetric god-ray shafts slanting in from the tall windows
    for (const z of [-6, 0, 6]) {
      const rayMat = createGodRayMaterial(0xff9b54, 0.11);
      godRayMats.push(rayMat);
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 13.5), rayMat);
      ray.position.set(wallX - side * 5.2, 4.4, z);
      ray.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      ray.rotation.z = side * 0.56;
      root.add(ray);
    }
  }

  // ======================
  // 6. STEEL-TRUSS CEILING, SOFTBOX, LIGHT BARS & TRACK SPOTS
  // ======================
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_D), secWallMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, FLOOR_Y + HALL_H, 0);
  root.add(ceiling);

  // Longitudinal & transverse steel truss beams
  for (let z = -12; z <= 12; z += 6) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALL_W, 0.42, 0.48), steelMat);
    beam.position.set(0, FLOOR_Y + HALL_H - 0.55, z);
    root.add(beam);
  }
  for (let x = -15; x <= 15; x += 7.5) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, HALL_D), steelMat);
    cross.position.set(x, FLOOR_Y + HALL_H - 0.72, 0);
    root.add(cross);
  }

  // Huge overhead automotive softbox centered over the turntable
  const sbHousing = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.45, 7.0), steelMat);
  sbHousing.position.set(TURN_X, FLOOR_Y + HALL_H - 1.55, TURN_Z);
  root.add(sbHousing);
  for (const dx of [-3.9, 0, 3.9]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 6.2), softboxMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.set(TURN_X + dx, FLOOR_Y + HALL_H - 1.79, TURN_Z);
    root.add(panel);
  }

  // Animated long LED light bars across the ceiling wings
  const ceilingLedBars = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const z = -9 + i * 6;
      const barMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xff6a2a : 0x2aa8ff });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.08, 0.16), barMat);
      bar.position.set(side * 12.2, FLOOR_Y + HALL_H - 1.12, z);
      root.add(bar);
      ceilingLedBars.push({ mat: barMat, phase: i * 0.9 + (side > 0 ? 1.5 : 0), isPrimary: i % 2 === 0 });
    }
  }

  // Soft downward overhead volumetric light cone over the turntable
  const topConeMat = createGodRayMaterial(0xffefe0, 0.055);
  godRayMats.push(topConeMat);
  const topCone = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 7.2, 10.2, 24, 1, true), topConeMat);
  topCone.position.set(TURN_X, 4.9, TURN_Z);
  root.add(topCone);

  // ======================
  // 7. HANGING FICTIONAL TEAM BANNERS
  // ======================
  const bannerSpecs = [
    [-13.5, -8.5, 'APEXLINE', 'PERFORMANCE', '#ff6a2a'],
    [-13.5, 4.5, 'VOLTIX', 'HYBRID TECH', '#2aa8ff'],
    [13.5, -8.5, 'TORQWORKS', 'FORGED ALLOYS', '#2aa8ff'],
    [13.5, 4.5, 'KINETIC-X', 'AERO LABS', '#ff6a2a'],
  ];
  for (const [bx, bz, title, sub, acc] of bannerSpecs) {
    const tex = createBannerTexture(title, sub, acc);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 5.2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, side: THREE.DoubleSide })
    );
    banner.position.set(bx, 7.6, bz);
    banner.rotation.y = bx < 0 ? 0.35 : -0.35;
    root.add(banner);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.35, 8), brushedMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(bx, 10.22, bz);
    bar.rotation.y = bx < 0 ? 0.35 : -0.35;
    root.add(bar);
  }

  // ======================
  // 8. RICH PROPS (MULTI-DEPTH, FICTIONAL BRANDS ONLY)
  // ======================
  // (a) Tool-chest wall & workbench (rear-left corner)
  const benchGroup = new THREE.Group();
  benchGroup.position.set(-14.2, FLOOR_Y, -12.6);
  const redChestMat = new THREE.MeshStandardMaterial({ color: 0xb82b24, roughness: 0.32, metalness: 0.55 });
  const darkCabMat = new THREE.MeshStandardMaterial({ color: 0x1e232c, roughness: 0.45, metalness: 0.65 });
  for (let i = 0; i < 3; i++) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.08, 0.85), i === 1 ? darkCabMat : redChestMat);
    cab.position.set(-2.0 + i * 2.0, 0.54, 0);
    benchGroup.add(cab);
    // Chrome drawer pulls
    for (let d = 0; d < 4; d++) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.045, 0.05), brushedMat);
      handle.position.set(-2.0 + i * 2.0, 0.24 + d * 0.22, 0.45);
      benchGroup.add(handle);
    }
  }
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.1, 0.96), brushedMat);
  benchTop.position.set(0, 1.13, 0);
  const pegboardTex = makeCanvasTexture(512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#1b2029';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let x = 14; x < w; x += 18) {
      for (let y = 14; y < h; y += 18) {
        ctx.fillRect(x, y, 3, 3);
      }
    }
    // Wrench & driver silhouettes
    ctx.fillStyle = '#9aa5b5';
    for (let i = 0; i < 6; i++) {
      const wx = 40 + i * 24;
      ctx.fillRect(wx, 34, 8, 52 + i * 8);
      ctx.fillRect(wx - 4, 28, 16, 12);
    }
    ctx.fillStyle = '#ff6a2a';
    for (let i = 0; i < 4; i++) {
      const dx = 330 + i * 32;
      ctx.fillRect(dx, 38, 12, 34);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(dx + 4, 72, 4, 48);
      ctx.fillStyle = '#ff6a2a';
    }
  }, [1, 1], true);
  const pegboard = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 1.6, 0.08),
    new THREE.MeshStandardMaterial({ map: pegboardTex, roughness: 0.55, metalness: 0.45 })
  );
  pegboard.position.set(0, 2.0, -0.38);
  // Dual glowing telemetry monitors on the workbench
  for (const mx of [-0.65, 0.65]) {
    const monTex = makeCanvasTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#091220';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = mx < 0 ? '#2aa8ff' : '#ff6a2a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 10; x < w - 10; x += 14) {
        const y = h * 0.65 - Math.sin(x * 0.04 + (mx < 0 ? 0 : 1.4)) * 28 - (x / w) * 20;
        if (x === 10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(226,232,240,0.65)';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(mx < 0 ? 'DYNO // 780 HP' : 'AERO // 342 KG', 16, 26);
    }, [1, 1], true);
    const mon = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.54, 0.05),
      new THREE.MeshBasicMaterial({ map: monTex })
    );
    mon.position.set(mx, 1.65, -0.18);
    benchGroup.add(mon);
  }
  benchGroup.add(benchTop, pegboard);
  root.add(benchGroup);

  // (b) Trophy cabinet wall (left mid-bay — open glass showcase, Stage 3 Trophies target!)
  const trophyGroup = new THREE.Group();
  trophyGroup.position.set(-18.2, FLOOR_Y, -4.2);
  trophyGroup.rotation.y = Math.PI / 2;
  // Back panel, plinth base, crown top, and two side walls (leaving front open!)
  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 0.14), darkCabMat);
  cabBack.position.set(0, 1.8, -0.38);
  const cabBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 0.9), darkCabMat);
  cabBase.position.set(0, 0.45, 0);
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 0.92), darkCabMat);
  cabTop.position.set(0, 3.55, 0);
  const cabSideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.9), darkCabMat);
  cabSideL.position.set(-2.72, 1.8, 0);
  const cabSideR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 0.9), darkCabMat);
  cabSideR.position.set(2.72, 1.8, 0);
  const cabGlassFront = new THREE.Mesh(new THREE.PlaneGeometry(5.26, 2.52), glassMat);
  cabGlassFront.position.set(0, 2.18, 0.44);
  trophyGroup.add(cabBack, cabBase, cabTop, cabSideL, cabSideR, cabGlassFront);

  // Shelves + backlit LED strips + 8 gleaming metallic trophies clearly visible behind glass
  const trophyColors = [0xffd166, 0xe2e8f0, 0xd97706, 0xffd166, 0xe2e8f0, 0xffd166, 0xd97706, 0xe2e8f0];
  for (let row = 0; row < 2; row++) {
    const sy = 0.94 + row * 1.2;
    if (row === 1) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.32, 0.06, 0.78), brushedMat);
      shelf.position.set(0, sy - 0.03, 0.02);
      trophyGroup.add(shelf);
    }
    const shelfLed = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.05, 0.08), ledMatSecondary);
    shelfLed.position.set(0, sy + 1.04, 0.34);
    trophyGroup.add(shelfLed);
    for (let col = 0; col < 4; col++) {
      const idx = row * 4 + col;
      const cup = buildTrophyMesh(trophyColors[idx], 1.15 + (idx % 3) * 0.12);
      cup.position.set(-1.8 + col * 1.2, sy, 0.05);
      trophyGroup.add(cup);
    }
  }
  const trophyGlow = new THREE.PointLight(0xffe7b8, 1.5, 7.5, 1.2);
  trophyGlow.position.set(0, 2.2, 1.4);
  trophyGroup.add(trophyGlow);
  root.add(trophyGroup);

  // (c) Engine-on-stand display (front-left showroom corner)
  const engineDisplay = buildEngineOnStand();
  engineDisplay.position.set(-12.8, FLOOR_Y, 8.2);
  engineDisplay.rotation.y = 0.72;
  root.add(engineDisplay);

  // (d) Stacked tires & wheel rack (left wall)
  for (const [tx, tz, count] of [[-16.4, 2.2, 4], [-15.2, 3.1, 3], [-16.6, 10.6, 3]]) {
    for (let i = 0; i < count; i++) {
      const tire = buildWheelMesh(0.42, 0.28, i % 2 === 0 ? 0xdbe4ee : 0xd4af37);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(tx, FLOOR_Y + 0.14 + i * 0.29, tz);
      root.add(tire);
    }
  }

  // (e) Oil drums (`HYDRA-OIL` style ribbed barrels)
  const drumMatA = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.36, metalness: 0.72 });
  const drumMatB = new THREE.MeshStandardMaterial({ color: 0xd94826, roughness: 0.36, metalness: 0.72 });
  for (const [dx, dz, m] of [[-17.4, -10.8, drumMatA], [-16.5, -10.1, drumMatB], [16.8, 10.2, drumMatA]]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.96, 18), m);
    barrel.position.set(dx, FLOOR_Y + 0.48, dz);
    root.add(barrel);
  }

  // (f) Modern Pit Lounge corner (rear-right bay)
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(14.5, FLOOR_Y, -9.8);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 5.2), new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.95 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.015;
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x262830, roughness: 0.78, metalness: 0.08 });
  const sofaSeat = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.44, 1.05), sofaMat);
  sofaSeat.position.set(0, 0.22, -1.35);
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.85, 0.28), sofaMat);
  sofaBack.position.set(0, 0.62, -1.78);
  const sofaWing = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.44, 2.2), sofaMat);
  sofaWing.position.set(1.38, 0.22, -0.35);
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 1.1), glassMat);
  tableTop.position.set(-0.25, 0.46, 0.05);
  const loungeNeon = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.8),
    new THREE.MeshBasicMaterial({ map: createNeonSignTexture('PIT LOUNGE', '#2aa8ff'), transparent: true })
  );
  loungeNeon.position.set(0, 3.6, -4.7);
  loungeGroup.add(rug, sofaSeat, sofaBack, sofaWing, tableTop, loungeNeon);
  root.add(loungeGroup);

  // Architectural glass partition separating Pit Lounge from the main turntable bay
  const partition = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.4, 5.8), glassMat);
  partition.position.set(10.6, FLOOR_Y + 1.7, -9.8);
  const partFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 5.8), steelMat);
  partFrame.position.set(10.6, FLOOR_Y + 3.4, -9.8);
  root.add(partition, partFrame);

  // Potted architectural plants
  for (const [px, pz] of [[10.8, -12.6], [17.8, -5.8], [-17.6, 5.6], [11.2, 12.6]]) {
    const plant = buildPottedPlant();
    plant.position.set(px, FLOOR_Y, pz);
    root.add(plant);
  }

  // Floor-standing studio spotlights on tripods around the turntable
  for (const [sx, sz, rotY] of [[-8.2, -5.8, 0.72], [7.8, -5.8, -0.72], [-8.0, 6.2, 2.35], [7.8, 6.0, -2.35]]) {
    const tripod = new THREE.Group();
    tripod.position.set(sx, FLOOR_Y, sz);
    tripod.rotation.y = rotY;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 8), steelMat);
    pole.position.y = 1.1;
    // 3 splayed tripod legs
    for (let li = 0; li < 3; li++) {
      const ang = (li / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.92, 8), steelMat);
      leg.position.set(Math.cos(ang) * 0.28, 0.3, Math.sin(ang) * 0.28);
      leg.rotation.z = -Math.cos(ang) * 0.68;
      leg.rotation.x = Math.sin(ang) * 0.68;
      tripod.add(leg);
    }
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.38, 12), steelMat);
    head.rotation.x = Math.PI / 2 - 0.35;
    head.position.set(0, 2.28, 0.1);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12), softboxMat);
    lens.position.set(0, 2.22, 0.29);
    lens.rotation.x = -0.35;
    tripod.add(pole, head, lens);
    root.add(tripod);
  }

  // ======================
  // 9. BACKGROUND DISPLAY CARS (LAZY, READ-ONLY EXISTING GLBs)
  // ======================
  const bgDraco = new DRACOLoader();
  bgDraco.setDecoderPath('./assets/draco/');
  const bgGltf = new GLTFLoader();
  bgGltf.setDRACOLoader(bgDraco);

  const bgCars = [
    { url: './assets/models/cars/porsche_911.glb', x: 14.2, z: 3.4, rotY: -2.15, scaleTarget: 5.5 },
    { url: './assets/models/ferrari.glb', x: -13.6, z: -2.4, rotY: 1.95, scaleTarget: 5.5 },
  ];
  bgCars.forEach((spec) => {
    bgGltf.load(
      spec.url,
      (gltf) => {
        const m = gltf.scene;
        const box = new THREE.Box3().setFromObject(m);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.z, 0.001);
        const s = spec.scaleTarget / maxDim;
        m.scale.setScalar(s);
        box.setFromObject(m);
        const center = box.getCenter(new THREE.Vector3());
        m.position.set(spec.x - center.x, FLOOR_Y - box.min.y, spec.z - center.z);
        m.rotation.y = spec.rotY;
        m.traverse((child) => {
          if (child.isMesh && child.material) {
            // Subtle dim finish so background cars stay atmospheric without distracting from the hero car
            child.material = child.material.clone();
            if ('envMapIntensity' in child.material) child.material.envMapIntensity = 0.65;
            if ('color' in child.material && child.material.color) {
              child.material.color.multiplyScalar(0.72);
            }
          }
        });
        root.add(m);
      },
      undefined,
      () => {}
    );
  });

  // ======================
  // 10. DRIFTING DUST & HAZE PARTICLES
  // ======================
  const DUST_COUNT = 260;
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustPhase = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * (HALL_W - 4);
    dustPos[i * 3 + 1] = 0.4 + Math.random() * (HALL_H - 1.5);
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * (HALL_D - 4);
    dustPhase[i] = Math.random() * Math.PI * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffd2a6,
    size: 0.085,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  root.add(dustPoints);

  // ======================
  // 11. DEDICATED HIGH-RES SHOWROOM LIGHTING RIG
  // ======================
  const showroomKey = new THREE.SpotLight(0xffdfb8, 3.1, 44, Math.PI / 3.2, 0.55, 0.65);
  showroomKey.position.set(-7.5, 10.2, 7.8);
  showroomKey.target.position.set(TURN_X + 0.5, 0.7, TURN_Z);
  showroomKey.castShadow = true;
  showroomKey.shadow.mapSize.set(2048, 2048);
  showroomKey.shadow.camera.near = 2;
  showroomKey.shadow.camera.far = 32;
  showroomKey.shadow.bias = -0.0004;
  showroomKey.shadow.normalBias = 0.025;

  const showroomFill = new THREE.SpotLight(0x7fa8dc, 1.1, 42, Math.PI / 2.6, 0.75, 0.7);
  showroomFill.position.set(10.5, 8.0, 7.5);
  showroomFill.target.position.set(TURN_X, 0.7, TURN_Z);

  const showroomRim = new THREE.SpotLight(0x2aa8ff, 2.5, 42, Math.PI / 3.0, 0.65, 0.65);
  showroomRim.position.set(7.8, 7.6, -10.2);
  showroomRim.target.position.set(TURN_X, 0.9, TURN_Z);

  const showroomTop = new THREE.PointLight(0xffefe0, 2.6, 30, 1.0);
  showroomTop.position.set(TURN_X, 9.2, TURN_Z);

  const wallWashBack = new THREE.PointLight(0xff6a2a, 1.6, 26, 1.2);
  wallWashBack.position.set(0, 6.2, -11.5);

  const showroomHemi = new THREE.HemisphereLight(0x9b7294, 0x241d29, 0.88);
  root.add(
    showroomKey, showroomKey.target,
    showroomFill, showroomFill.target,
    showroomRim, showroomRim.target,
    showroomTop, wallWashBack, showroomHemi
  );

  let activeThemeId = getSavedLobbyTheme();
  let activeTheme = LOBBY_THEMES[activeThemeId];

  function applyTheme(themeId) {
    const t = LOBBY_THEMES[themeId] || LOBBY_THEMES.sunset;
    activeThemeId = t.id;
    activeTheme = t;
    saveLobbyTheme(t.id);

    wallMats.forEach((m) => m.color.setHex(t.wallColor));
    wallSecMats.forEach((m) => m.color.setHex(t.wallSecondary));
    archMats.forEach((m) => m.color.setHex(t.archColor));
    softboxMats.forEach((m) => m.color.setHex(t.softboxColor));
    ledPrimaryMats.forEach((m) => m.color.setHex(t.ledPrimary));
    ledSecondaryMats.forEach((m) => m.color.setHex(t.ledSecondary));

    floorMat.uniforms.uFloorTint.value.setHex(t.floorTint);
    floorMat.uniforms.uReflectStrength.value = t.reflectionStrength;
    floorMat.uniforms.uAccentA.value.setHex(t.ledPrimary);
    floorMat.uniforms.uAccentB.value.setHex(t.ledSecondary);

    showroomKey.color.setHex(t.keyColor);
    showroomKey.intensity = t.keyIntensity;
    showroomFill.color.setHex(t.fillColor);
    showroomFill.intensity = t.fillIntensity;
    showroomRim.color.setHex(t.rimColor);
    showroomRim.intensity = t.rimIntensity;
    showroomTop.color.setHex(t.softboxColor);
    showroomTop.intensity = t.softboxIntensity;
    showroomHemi.color.setHex(t.hemiSky);
    showroomHemi.groundColor.setHex(t.hemiGround);
    showroomHemi.intensity = t.hemiIntensity;
    wallWashBack.color.setHex(t.ledPrimary);

    godRayMats.forEach((m, i) => {
      m.uniforms.uColor.value.setHex(i === godRayMats.length - 1 ? t.softboxColor : t.shaftColor);
      m.uniforms.uOpacity.value = i === godRayMats.length - 1 ? t.shaftOpacity * 0.52 : t.shaftOpacity;
    });

    dustMat.color.setHex(t.dustColor);
    dustMat.opacity = t.dustOpacity;

    skylineMat.uniforms.uSkyTop.value.set(t.skyTop);
    skylineMat.uniforms.uSkyMid.value.set(t.skyMid);
    skylineMat.uniforms.uSkyHorizon.value.set(t.skyHorizon);
    skylineMat.uniforms.uSunColor.value.set(t.sunColor);
    skylineMat.uniforms.uSunHeight.value = t.sunHeight;
    skylineMat.uniforms.uCityColor.value.set(t.cityColor);
    skylineMat.uniforms.uWindowLit.value.set(t.windowLit);
    skylineMat.uniforms.uTrafficGlow.value = t.trafficGlow;

    if (renderer) renderer.toneMappingExposure = t.exposure;
    if (brandWall) brandWall.applyTheme(t);
    return t;
  }

  applyTheme(activeThemeId);

  function updateQuality(preset) {
    if (!preset) return;
    const isLow = preset.shadowMapSize <= 512;
    const isMed = preset.shadowMapSize === 1024;
    const isUltra = preset.shadowMapSize >= 4096;
    const targetShadow = isLow ? 1024 : isUltra ? 4096 : 2048;
    if (showroomKey.shadow.mapSize.x !== targetShadow) {
      showroomKey.shadow.mapSize.set(targetShadow, targetShadow);
      if (showroomKey.shadow.map) {
        showroomKey.shadow.map.dispose();
        showroomKey.shadow.map = null;
      }
    }
    reflectEnabled = !isLow;
    reflectSize = isMed ? 512 : isUltra ? 768 : 512;
    if (reflectEnabled) ensureReflectRT(reflectSize);
  }

  const colA = new THREE.Color();
  const colB = new THREE.Color();
  function update(elapsedSec, dt, centerX = 0, groundY = 0, camYaw = 0) {
    root.visible = true;
    root.position.set(centerX, groundY, 0);

    // Animate skyline window parallax & traffic streaks
    skylineMat.uniforms.uTime.value = elapsedSec;
    skylineMat.uniforms.uParallaxOffset.value = Math.sin(camYaw) * 0.22;

    // Gentle floor shader pulse
    floorMat.uniforms.uTime.value = elapsedSec;

    // Animate turntable LED segments with sweeping orange/blue wave
    colA.setHex(activeTheme.ledPrimary);
    colB.setHex(activeTheme.ledSecondary);
    for (let i = 0; i < ttLedSegments.length; i++) {
      const seg = ttLedSegments[i];
      const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 2.1 - (i / SEG_COUNT) * Math.PI * 2);
      const pulse = 0.65 + 0.35 * wave;
      seg.mat.color.copy(colA).lerp(colB, wave).multiplyScalar(pulse * Math.min(1.4, activeTheme.neonBoost));
    }

    // Slow breathing light animation on ceiling LED bars
    for (const bar of ceilingLedBars) {
      const breath = 0.72 + 0.28 * Math.sin(elapsedSec * 1.15 + bar.phase);
      bar.mat.color.setHex(bar.isPrimary ? activeTheme.ledPrimary : activeTheme.ledSecondary).multiplyScalar(breath);
    }

    // Animate Stage 2 brand wall & LED video wall
    if (brandWall) brandWall.update(elapsedSec, dt, reduceMotion);

    // Animate garage door roll-up during Stage 3 START RACE launch transition
    garageDoor.position.y = FLOOR_Y + 2.7 + garageDoorOpen * 5.2;
    garageDoor.scale.y = Math.max(0.05, 1 - garageDoorOpen * 0.92);

    // Subtle god-ray breathing
    const rayPulse = 0.88 + 0.12 * Math.sin(elapsedSec * 0.65);
    for (const m of godRayMats) {
      m.uniforms.uPulse.value = rayPulse;
    }

    // Drifting dust particles
    const attr = dustGeo.getAttribute('position');
    const arr = attr.array;
    for (let i = 0; i < DUST_COUNT; i++) {
      const ph = dustPhase[i];
      arr[i * 3] += Math.sin(elapsedSec * 0.25 + ph) * dt * 0.08;
      arr[i * 3 + 1] += dt * (0.04 + (i % 3) * 0.018);
      if (arr[i * 3 + 1] > HALL_H - 0.8) arr[i * 3 + 1] = 0.4;
    }
    attr.needsUpdate = true;
  }

  function renderPlanarReflection(mainCamera) {
    if (!reflectEnabled || !reflectRT || !root.visible) {
      floorMat.uniforms.uHasReflect.value = 0.0;
      return;
    }

    floorMesh.updateWorldMatrix(true, false);
    reflectorWorldPos.setFromMatrixPosition(floorMesh.matrixWorld);
    cameraWorldPos.setFromMatrixPosition(mainCamera.matrixWorld);

    // Skip if camera is beneath the floor
    if (cameraWorldPos.y <= reflectorWorldPos.y + 0.05) {
      floorMat.uniforms.uHasReflect.value = 0.0;
      return;
    }

    normal.set(0, 1, 0);
    view.subVectors(reflectorWorldPos, cameraWorldPos);
    if (view.dot(normal) > 0) return;

    view.reflect(normal).negate();
    view.add(reflectorWorldPos);

    rotationMatrix.extractRotation(mainCamera.matrixWorld);
    lookAtPosition.set(0, 0, -1).applyMatrix4(rotationMatrix).add(cameraWorldPos);

    target.subVectors(reflectorWorldPos, lookAtPosition);
    target.reflect(normal).negate();
    target.add(reflectorWorldPos);

    virtualCamera.position.copy(view);
    virtualCamera.up.set(0, 1, 0).applyMatrix4(rotationMatrix).reflect(normal);
    virtualCamera.lookAt(target);
    virtualCamera.fov = mainCamera.fov;
    virtualCamera.aspect = mainCamera.aspect;
    virtualCamera.near = mainCamera.near;
    virtualCamera.far = mainCamera.far;
    virtualCamera.updateMatrixWorld();
    virtualCamera.projectionMatrix.copy(mainCamera.projectionMatrix);

    // Projective texture matrix matching floorMesh local plane coordinates
    textureMatrix.set(
      0.5, 0.0, 0.0, 0.5,
      0.0, 0.5, 0.0, 0.5,
      0.0, 0.0, 0.5, 0.5,
      0.0, 0.0, 0.0, 1.0
    );
    textureMatrix.multiply(virtualCamera.projectionMatrix);
    textureMatrix.multiply(virtualCamera.matrixWorldInverse);
    textureMatrix.multiply(floorMesh.matrixWorld);
    floorMat.uniforms.uTexMatrix.value.copy(textureMatrix);

    // Oblique near-plane clipping so nothing below the floor reflects back
    mirrorPlane.setFromNormalAndCoplanarPoint(normal, reflectorWorldPos);
    mirrorPlane.applyMatrix4(virtualCamera.matrixWorldInverse);
    clipPlane.set(mirrorPlane.normal.x, mirrorPlane.normal.y, mirrorPlane.normal.z, mirrorPlane.constant);
    const proj = virtualCamera.projectionMatrix;
    q.x = (Math.sign(clipPlane.x) + proj.elements[8]) / proj.elements[0];
    q.y = (Math.sign(clipPlane.y) + proj.elements[9]) / proj.elements[5];
    q.z = -1.0;
    q.w = (1.0 + proj.elements[10]) / proj.elements[14];
    clipPlane.multiplyScalar(2.0 / clipPlane.dot(q));
    proj.elements[2] = clipPlane.x;
    proj.elements[6] = clipPlane.y;
    proj.elements[10] = clipPlane.z + 1.0 - 0.002;
    proj.elements[14] = clipPlane.w;

    const prevTarget = renderer.getRenderTarget();
    const prevFloorVis = floorMesh.visible;
    const prevShadowVis = shadowCatcher.visible;
    const prevDustVis = dustPoints.visible;
    const prevAutoUpdate = renderer.shadowMap.autoUpdate;

    floorMesh.visible = false;
    shadowCatcher.visible = false;
    dustPoints.visible = false;
    renderer.shadowMap.autoUpdate = false;

    renderer.setRenderTarget(reflectRT);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear();
    renderer.render(scene, virtualCamera);

    floorMesh.visible = prevFloorVis;
    shadowCatcher.visible = prevShadowVis;
    dustPoints.visible = prevDustVis;
    renderer.shadowMap.autoUpdate = prevAutoUpdate;
    renderer.setRenderTarget(prevTarget);

    floorMat.uniforms.uHasReflect.value = 1.0;
  }

  function hide() {
    root.visible = false;
  }

  function getTheme() {
    return activeTheme;
  }

  function getThemeId() {
    return activeThemeId;
  }

  function setTurntableAngle(rad) {
    turntableAngle = rad;
    ttDeck.rotation.y = rad;
    ttLedGroup.rotation.y = -rad * 1.4; // counter-rotate LED ring for crisp motion effect
    carContactShadow.rotation.z = rad;
  }

  function setLedWallMode(mode) {
    if (brandWall) brandWall.setWallMode(mode);
  }

  function setReduceMotion(flag) {
    reduceMotion = Boolean(flag);
  }

  function setGarageDoorOpen(amount) {
    garageDoorOpen = Math.max(0, Math.min(1, amount));
  }

  return {
    root,
    update,
    hide,
    renderPlanarReflection,
    applyTheme,
    updateQuality,
    setLedWallMode,
    setReduceMotion,
    setGarageDoorOpen,
    setTurntableAngle,
    getTheme,
    getThemeId,
  };
}
