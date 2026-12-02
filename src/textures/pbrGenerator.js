import * as THREE from 'three';

/**
 * Fast deterministic pseudo-random hash for procedural PBR synthesis.
 */
function hash2d(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

/**
 * Fast Sobel heightfield -> RGB Normal Map Texture using Uint8ClampedArray.
 */
function buildNormalFromHeight(heights, size, strength, repeatX, repeatY, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const dst = img.data;
  const mask = size - 1; // power of 2 wrapping

  for (let y = 0; y < size; y++) {
    const ym1 = (y - 1) & mask;
    const yp1 = (y + 1) & mask;
    const row = y * size;
    const rowM1 = ym1 * size;
    const rowP1 = yp1 * size;

    for (let x = 0; x < size; x++) {
      const xm1 = (x - 1) & mask;
      const xp1 = (x + 1) & mask;

      const tl = heights[rowM1 + xm1];
      const t = heights[rowM1 + x];
      const tr = heights[rowM1 + xp1];
      const l = heights[row + xm1];
      const r = heights[row + xp1];
      const bl = heights[rowP1 + xm1];
      const b = heights[rowP1 + x];
      const br = heights[rowP1 + xp1];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);

      const idx = (row + x) * 4;
      dst[idx] = ((-dx * invLen) * 0.5 + 0.5) * 255;
      dst[idx + 1] = ((-dy * invLen) * 0.5 + 0.5) * 255;
      dst[idx + 2] = (invLen * 0.5 + 0.5) * 255;
      dst[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * 2048x2048 PBR Asphalt Highway Textures (Albedo, Normal, Roughness).
 */
export function createAsphaltPBR(anisotropy = 16) {
  const size = 1024;
  const repeatY = 120;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  const aImg = actx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const aData = aImg.data;
  const rData = rImg.data;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const pIdx = idx * 4;

      // Subtle fine tarmac micro-grain (smooth, not static noise)
      const fine = hash2d(x, y);
      const med = hash2d(x >> 2, y >> 2);
      const h = fine * 0.55 + med * 0.45;
      heights[idx] = h * 0.28;

      const base = 28 + h * 11;
      aData[pIdx] = base;
      aData[pIdx + 1] = base + 1;
      aData[pIdx + 2] = base + 3;
      aData[pIdx + 3] = 255;

      const rough = 175 + (1 - h) * 35;
      rData[pIdx] = rough;
      rData[pIdx + 1] = rough;
      rData[pIdx + 2] = rough;
      rData[pIdx + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  // Polished tire tracks in 4 highway lanes (darker + smoother)
  const laneCenters = [184, 396, 628, 840];
  for (const cx of laneCenters) {
    for (const off of [-34, 34]) {
      const gx = cx + off;
      const aGrad = actx.createLinearGradient(gx - 30, 0, gx + 30, 0);
      aGrad.addColorStop(0, 'rgba(10,11,14,0)');
      aGrad.addColorStop(0.5, 'rgba(10,11,14,0.38)');
      aGrad.addColorStop(1, 'rgba(10,11,14,0)');
      actx.fillStyle = aGrad;
      actx.fillRect(gx - 30, 0, 60, size);

      const rGrad = rctx.createLinearGradient(gx - 30, 0, gx + 30, 0);
      rGrad.addColorStop(0, 'rgba(55,55,55,0)');
      rGrad.addColorStop(0.5, 'rgba(55,55,55,0.72)');
      rGrad.addColorStop(1, 'rgba(55,55,55,0)');
      rctx.fillStyle = rGrad;
      rctx.fillRect(gx - 30, 0, 60, size);
    }
  }

  // Realistic tar-sealed asphalt cracks
  actx.strokeStyle = 'rgba(10, 10, 12, 0.6)';
  actx.lineWidth = 2.2;
  rctx.strokeStyle = 'rgba(40, 40, 40, 0.75)';
  rctx.lineWidth = 2.5;
  for (let i = 0; i < 8; i++) {
    let cx = 80 + hash2d(i, 11) * (size - 160);
    let cy = hash2d(i, 23) * size;
    actx.beginPath();
    rctx.beginPath();
    actx.moveTo(cx, cy);
    rctx.moveTo(cx, cy);
    for (let s = 0; s < 7; s++) {
      cx += (hash2d(i * 10 + s, 31) - 0.5) * 48;
      cy += hash2d(i * 10 + s, 47) * 38;
      actx.lineTo(cx, cy);
      rctx.lineTo(cx, cy);
    }
    actx.stroke();
    rctx.stroke();
  }

  // Paved shoulder & milled rumble strips
  actx.fillStyle = '#3b3e44';
  actx.fillRect(0, 0, 42, size);
  actx.fillRect(size - 42, 0, 42, size);
  for (let y = 0; y < size; y += 32) {
    actx.fillStyle = 'rgba(15,16,20,0.55)';
    actx.fillRect(10, y, 20, 12);
    actx.fillRect(size - 30, y, 20, 12);
  }

  // Solid reflective yellow shoulder lines
  actx.fillStyle = '#eab308';
  actx.fillRect(48, 0, 10, size);
  actx.fillRect(size - 58, 0, 10, size);

  // Crisp dashed lane dividers (lanes 1-2 and 3-4)
  actx.fillStyle = 'rgba(241, 245, 249, 0.9)';
  for (let y = 0; y < size; y += 128) {
    actx.fillRect(284, y + 12, 8, 56);
    actx.fillRect(732, y + 12, 8, 56);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, repeatY);
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, repeatY);
  roughnessMap.anisotropy = anisotropy;

  const normalMap = buildNormalFromHeight(heights, size, 0.85, 1, repeatY, anisotropy);

  return { map, normalMap, roughnessMap };
}

/**
 * 1024x1024 PBR Terrain Textures (Grass / Soil / Rock detail).
 */
export function createTerrainPBR(anisotropy = 16) {
  const size = 1024;
  const repeat = 110;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const pIdx = idx * 4;
      const f1 = hash2d(x, y);
      const f2 = hash2d(x >> 2, y >> 2);
      const f3 = hash2d(x >> 4, y >> 4);
      const h = f1 * 0.45 + f2 * 0.35 + f3 * 0.2;
      heights[idx] = h;

      // Neutral white-tinted organic modulation so vertexColors drive biome hue cleanly
      const v = 140 + h * 110;
      data[pIdx] = v * 0.96;
      data[pIdx + 1] = v;
      data[pIdx + 2] = v * 0.92;
      data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeat, repeat);
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = buildNormalFromHeight(heights, size, 2.4, repeat, repeat, anisotropy);
  return { map, normalMap };
}

/**
 * 512x512 2x2 Twill Carbon Fiber PBR Texture (Albedo + Normal).
 */
export function createCarbonFiberPBR(anisotropy = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const cellX = Math.floor(x / 8);
      const cellY = Math.floor(y / 8);
      const diag = ((cellX + cellY) % 4) < 2;
      const u = (x % 8) / 8;
      const v = (y % 8) / 8;
      const weave = diag ? Math.sin(u * Math.PI) : Math.sin(v * Math.PI);
      heights[idx] = weave;

      const shade = 16 + weave * 28;
      const pIdx = idx * 4;
      img.data[pIdx] = shade;
      img.data[pIdx + 1] = shade;
      img.data[pIdx + 2] = shade + 3;
      img.data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = buildNormalFromHeight(heights, size, 1.6, 16, 16, anisotropy);
  return { map, normalMap };
}

/**
 * 512x512 Concrete PBR Texture (barriers, bridge piers, kerbs).
 */
export function createConcretePBR(anisotropy = 8) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const h = hash2d(x, y) * 0.5 + hash2d(x >> 2, y >> 2) * 0.5;
      heights[idx] = h;
      const v = 135 + h * 48;
      const pIdx = idx * 4;
      img.data[pIdx] = v;
      img.data[pIdx + 1] = v - 2;
      img.data[pIdx + 2] = v - 5;
      img.data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = buildNormalFromHeight(heights, size, 1.5, 1, 1, anisotropy);
  return { map, normalMap };
}

/**
 * 512x512 Furrowed Tree Bark PBR Texture.
 */
export function createBarkPBR(anisotropy = 8) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const ridge = Math.sin(x * 0.35 + Math.sin(y * 0.08) * 1.8) * 0.5 + 0.5;
      const noise = hash2d(x, y >> 1);
      const h = ridge * 0.65 + noise * 0.35;
      heights[idx] = h;
      const pIdx = idx * 4;
      img.data[pIdx] = 48 + h * 45;
      img.data[pIdx + 1] = 34 + h * 30;
      img.data[pIdx + 2] = 22 + h * 18;
      img.data[pIdx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3);
  map.anisotropy = anisotropy;
  map.colorSpace = THREE.SRGBColorSpace;

  const normalMap = buildNormalFromHeight(heights, size, 2.4, 2, 3, anisotropy);
  return { map, normalMap };
}

/**
 * Crisp 1024x512 Highway Overhead Gantry Sign Texture.
 */
export function createHighwaySignTexture(routeCode, destination, distanceText) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Interstate retroreflective green background
  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle retroreflective sheen border
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 14;
  ctx.strokeRect(18, 18, 988, 476);

  // Route shield badge
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(54, 56, 170, 120, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(58, 60, 162, 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('INTERSTATE', 139, 85);
  ctx.font = 'bold 58px Arial, sans-serif';
  ctx.fillText(routeCode, 139, 152);

  // Main destination text
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = 'bold 52px Arial, sans-serif';
  ctx.fillText(destination, 255, 138);

  // Divider bar
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(56, 224, 912, 4);

  // Exit distance & down arrows
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.fillText(distanceText, 64, 320);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 90px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('⬇        ⬇', 512, 438);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * High-res 512x512 Soft Volumetric Cloud Deck Texture.
 */
export function createCloudTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 48; i++) {
    const cx = 110 + hash2d(i, 3) * 292;
    const cy = 120 + hash2d(i, 7) * 272;
    const r = 42 + hash2d(i, 13) * 90;
    const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
    grad.addColorStop(0.5, 'rgba(244, 248, 255, 0.12)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Radial Soft Glow Sprite Texture (headlights, taillights, sun flare).
 */
export function createGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.22, 'rgba(255, 246, 225, 0.6)');
  grad.addColorStop(0.55, 'rgba(255, 220, 165, 0.16)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
