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
