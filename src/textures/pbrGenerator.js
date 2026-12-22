import * as THREE from 'three';
import { getHd4kBaseUrl } from '../core/assetLoader.js';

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
 * AAA 1024x1024 Modern Highway Asphalt PBR Suite:
 * - Multi-octave mineral aggregate tarmac + cold-patch wear variation
 * - Lane tire-track polish & weathered rubber streaks
 * - Wet puddle roughness mask + AO darkening in wheel grooves & cracks
 * - High-definition Sobel NormalMap + BumpMap
 */
export function createAsphaltPBR(anisotropy = 16) {
  const hdBase = getHd4kBaseUrl();
  const size = hdBase ? 2048 : 1024;
  const repeatY = 1;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = size;
  aoCanvas.height = size;
  const aoctx = aoCanvas.getContext('2d');

  const wetRoughCanvas = document.createElement('canvas');
  wetRoughCanvas.width = size;
  wetRoughCanvas.height = size;
  const wrctx = wetRoughCanvas.getContext('2d');

  const aImg = actx.createImageData(size, size);
  const rImg = rctx.createImageData(size, size);
  const wrImg = wrctx.createImageData(size, size);
  const aoImg = aoctx.createImageData(size, size);
  const aData = aImg.data;
  const rData = rImg.data;
  const wrData = wrImg.data;
  const aoData = aoImg.data;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const pIdx = idx * 4;

      // Fine modern highway asphalt mineral grain + macro asphalt patchwork
      const fine = hash2d(x, y);
      const med = hash2d(x >> 2, y >> 2);
      const macro = Math.sin(x * 0.015) * Math.cos(y * 0.018) * 0.5 + 0.5;
      const h = fine * 0.48 + med * 0.34 + macro * 0.18;
      heights[idx] = h * 0.22;

      const warmSpeck = fine > 0.9 ? 6 : 0;
      const base = 26 + h * 13 + macro * 5;
      aData[pIdx] = base + warmSpeck;
      aData[pIdx + 1] = base + 1 + warmSpeck * 0.6;
      aData[pIdx + 2] = base + 3;
      aData[pIdx + 3] = 255;

      // Dry highway roughness (matte worn mineral tarmac, smooth slightly in macro patches)
      const dryRough = 212 + (1 - h) * 32;
      rData[pIdx] = dryRough;
      rData[pIdx + 1] = dryRough;
      rData[pIdx + 2] = dryRough;
      rData[pIdx + 3] = 255;

      // Wet rain puddle map (irregular organic water pooling in low troughs & grooves)
      const w1 = Math.sin(x * 0.013 + macro * 2.4) * Math.cos(y * 0.009 - x * 0.006);
      const w2 = Math.sin(x * 0.031 - y * 0.022) * 0.45;
      const wetFactor = Math.max(0, Math.min(1, (w1 + w2 - 0.18) * 1.9));
      const wetRough = Math.round(175 - wetFactor * 135 + fine * 12);
      wrData[pIdx] = wetRough;
      wrData[pIdx + 1] = wetRough;
      wrData[pIdx + 2] = wetRough;
      wrData[pIdx + 3] = 255;

      const aoVal = 200 + h * 55;
      aoData[pIdx] = aoVal;
      aoData[pIdx + 1] = aoVal;
      aoData[pIdx + 2] = aoVal;
      aoData[pIdx + 3] = 255;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);
  wrctx.putImageData(wrImg, 0, 0);
  aoctx.putImageData(aoImg, 0, 0);

  // Polished wheel-track grooves across the 4 highway lanes (darker albedo + glossy rubber sheen + subtle AO)
  const laneCenters = [170, 390, 634, 854];
  for (const cx of laneCenters) {
    for (const off of [-38, 38]) {
      const gx = cx + off;
      const aGrad = actx.createLinearGradient(gx - 34, 0, gx + 34, 0);
      aGrad.addColorStop(0, 'rgba(8,9,12,0)');
      aGrad.addColorStop(0.5, 'rgba(8,9,12,0.44)');
      aGrad.addColorStop(1, 'rgba(8,9,12,0)');
      actx.fillStyle = aGrad;
      actx.fillRect(gx - 34, 0, 68, size);

      const rGrad = rctx.createLinearGradient(gx - 34, 0, gx + 34, 0);
      rGrad.addColorStop(0, 'rgba(155,155,155,0)');
      rGrad.addColorStop(0.5, 'rgba(155,155,155,0.62)');
      rGrad.addColorStop(1, 'rgba(155,155,155,0)');
      rctx.fillStyle = rGrad;
      rctx.fillRect(gx - 34, 0, 68, size);
    }
  }

  // Tar-sealed fracture cracks & maintenance cold patches
  actx.strokeStyle = 'rgba(7, 7, 10, 0.72)';
  actx.lineWidth = 2.4;
  rctx.strokeStyle = 'rgba(28, 28, 28, 0.82)';
  rctx.lineWidth = 2.8;
  for (let i = 0; i < 12; i++) {
    let cx = 75 + hash2d(i, 11) * (size - 150);
    let cy = hash2d(i, 23) * size;
    actx.beginPath();
    rctx.beginPath();
    actx.moveTo(cx, cy);
    rctx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (hash2d(i * 10 + s, 31) - 0.5) * 44;
      cy += hash2d(i * 10 + s, 47) * 34;
      actx.lineTo(cx, cy);
      rctx.lineTo(cx, cy);
    }
    actx.stroke();
    rctx.stroke();
  }

  // Paved shoulder, milled rumble strips & shoulder AO gutter shadow
  actx.fillStyle = '#2d3036';
  actx.fillRect(0, 0, 44, size);
  actx.fillRect(size - 44, 0, 44, size);
  aoctx.fillStyle = 'rgba(120,120,120,0.45)';
  aoctx.fillRect(0, 0, 28, size);
  aoctx.fillRect(size - 28, 0, 28, size);

  for (let y = 0; y < size; y += 32) {
    actx.fillStyle = 'rgba(10,12,16,0.62)';
    actx.fillRect(12, y, 20, 12);
    actx.fillRect(size - 32, y, 20, 12);
  }

  // Solid weathered thermoplastic yellow shoulder lines
  actx.fillStyle = '#eab308';
  actx.fillRect(48, 0, 10, size);
  actx.fillRect(size - 58, 0, 10, size);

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

  const wetRoughnessMap = new THREE.CanvasTexture(wetRoughCanvas);
  wetRoughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  wetRoughnessMap.wrapT = THREE.RepeatWrapping;
  wetRoughnessMap.repeat.set(1, repeatY);
  wetRoughnessMap.anisotropy = anisotropy;

  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.wrapS = THREE.ClampToEdgeWrapping;
  aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.repeat.set(1, repeatY);

  const normalMap = buildNormalFromHeight(heights, size, 0.72, 1, repeatY, anisotropy);

  // Overlay real 1K PolyHaven Photogrammetry Asphalt (preserve yellow shoulder & wheel wear overlays)
  const overlayImg = (url, targetCanvas, onComposite) => {
    const im = new Image();
    im.src = url;
    im.onload = () => {
      onComposite(im);
    };
  };

  const asphaltDiffUrl = hdBase ? `${hdBase}/pbr/asphalt_04/asphalt_04_4k_diffuse.jpg` : './assets/pbr/ph/asphalt_04_diff.webp';
  const asphaltNorUrl = hdBase ? `${hdBase}/pbr/asphalt_04/asphalt_04_4k_nor_gl.jpg` : './assets/pbr/ph/asphalt_04_nor_gl.webp';
  const asphaltRoughUrl = hdBase ? `${hdBase}/pbr/asphalt_04/asphalt_04_4k_rough.jpg` : './assets/pbr/ph/asphalt_04_rough.webp';

  overlayImg(asphaltDiffUrl, albedoCanvas, (im) => {
    actx.save();
    actx.globalAlpha = 0.9;
    actx.drawImage(im, 0, 0, size, size);
    actx.globalAlpha = 0.1;
    actx.fillStyle = '#0c0f14';
    actx.fillRect(0, 0, size, size);
    actx.restore();
    // Re-draw crisp wheel tracks, shoulders & yellow shoulder lines on top (scaled cleanly to canvas size)
    const sc = size / 1024;
    for (const cx of laneCenters) {
      for (const off of [-38, 38]) {
        const gx = (cx + off) * sc;
        const hw = 34 * sc;
        const g = actx.createLinearGradient(gx - hw, 0, gx + hw, 0);
        g.addColorStop(0, 'rgba(6,8,12,0)');
        g.addColorStop(0.5, 'rgba(6,8,12,0.42)');
        g.addColorStop(1, 'rgba(6,8,12,0)');
        actx.fillStyle = g;
        actx.fillRect(gx - hw, 0, hw * 2, size);
      }
    }
    actx.fillStyle = '#25282e';
    actx.fillRect(0, 0, 44 * sc, size);
    actx.fillRect(size - 44 * sc, 0, 44 * sc, size);
    actx.fillStyle = '#eab308';
    actx.fillRect(48 * sc, 0, 10 * sc, size);
    actx.fillRect(size - 58 * sc, 0, 10 * sc, size);
    map.needsUpdate = true;
  });

  overlayImg(asphaltNorUrl, null, (im) => {
    const nc = normalMap.image;
    const nctx = nc.getContext('2d');
    nctx.drawImage(im, 0, 0, size, size);
    normalMap.needsUpdate = true;
  });

  overlayImg(asphaltRoughUrl, roughCanvas, (im) => {
    rctx.save();
    rctx.globalAlpha = 0.72;
    rctx.drawImage(im, 0, 0, size, size);
    rctx.restore();
    roughnessMap.needsUpdate = true;
  });

  // High-frequency seamless asphalt aggregate tile (full native 4096x4096 in local 4K mode!)
  const loader = new THREE.TextureLoader();
  const detailDiff = loader.load(asphaltDiffUrl, () => {
    detailDiff.needsUpdate = true;
  });
  detailDiff.wrapS = THREE.RepeatWrapping;
  detailDiff.wrapT = THREE.RepeatWrapping;
  detailDiff.colorSpace = THREE.SRGBColorSpace;
  detailDiff.anisotropy = anisotropy;

  const detailNor = loader.load(asphaltNorUrl, () => {
    detailNor.needsUpdate = true;
  });
  detailNor.wrapS = THREE.RepeatWrapping;
  detailNor.wrapT = THREE.RepeatWrapping;
  detailNor.anisotropy = anisotropy;

  return { map, normalMap, roughnessMap, wetRoughnessMap, aoMap, detailDiff, detailNor };
}

function loadTiledWebP(loader, url, anisotropy, isSRGB = true) {
  const tex = loader.load(url, () => {
    tex.needsUpdate = true;
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Multi-Scale Stratified Rock, Pebbles, Damp Sand & Alpine Meadow PBR Terrain Textures.
 */
export function createTerrainPBR(anisotropy = 16) {
  const size = 512;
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
      const strata = Math.sin((x * 0.04 + y * 0.07) + f3 * 2.5) * 0.5 + 0.5;
      const h = f1 * 0.32 + f2 * 0.3 + f3 * 0.22 + strata * 0.16;
      heights[idx] = h;

      const v = 132 + h * 112;
      data[pIdx] = v * 0.96;
      data[pIdx + 1] = v * 0.99;
      data[pIdx + 2] = v * 0.93;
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

  const normalMap = buildNormalFromHeight(heights, size, 3.0, repeat, repeat, anisotropy);

  const hdBase = getHd4kBaseUrl();
  const loader = new THREE.TextureLoader();
  const grassMap = loadTiledWebP(loader, hdBase ? `${hdBase}/pbr/aerial_grass_rock/aerial_grass_rock_4k_diffuse.jpg` : './assets/pbr/ph/aerial_grass_rock_diff.webp', anisotropy, true);
  const grassNor = loadTiledWebP(loader, hdBase ? `${hdBase}/pbr/aerial_grass_rock/aerial_grass_rock_4k_nor_gl.jpg` : './assets/pbr/ph/aerial_grass_rock_nor_gl.webp', anisotropy, false);
  grassNor.repeat.set(4.2, 4.2);
  const cliffMap = loadTiledWebP(loader, hdBase ? `${hdBase}/pbr/rock_face_03/rock_face_03_4k_diffuse.jpg` : './assets/pbr/ph/rock_face_03_diff.webp', anisotropy, true);
  const cliffNor = loadTiledWebP(loader, hdBase ? `${hdBase}/pbr/rock_face_03/rock_face_03_4k_nor_gl.jpg` : './assets/pbr/ph/rock_face_03_nor_gl.webp', anisotropy, false);
  const pebbleMap = loadTiledWebP(loader, './assets/pbr/ganges_river_pebbles_Diffuse.webp', anisotropy, true);
  const sandMap = loadTiledWebP(loader, './assets/pbr/damp_sand_Diffuse.webp', anisotropy, true);
  const snowMap = loadTiledWebP(loader, './assets/pbr/snow_diff.jpg', anisotropy, true);

  return { map, normalMap, grassMap, grassNor, cliffMap, cliffNor, pebbleMap, sandMap, snowMap };
}

/**
 * High-Detail 512x512 Botanical Leaf & Needle Cluster Sprite Sheet (Alpha Cutout).
 */
export function createFoliageClusterTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 190; i++) {
    const ang = hash2d(i, 1) * Math.PI * 2;
    const rad = Math.pow(hash2d(i, 2), 0.72) * 195;
    const cx = 256 + Math.cos(ang) * rad;
    const cy = 256 + Math.sin(ang) * rad;
    const len = 18 + hash2d(i, 3) * 30;
    const wid = len * (0.28 + hash2d(i, 5) * 0.24);
    const depth = 1 - rad / 210;
    const l = Math.floor(110 + depth * 95 + hash2d(i, 4) * 40);
    ctx.fillStyle = `rgba(${Math.floor(l * 0.78)}, ${Math.min(255, l)}, ${Math.floor(l * 0.64)}, 0.96)`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, len, wid, ang + (hash2d(i, 6) - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp leaf highlight vein
    ctx.strokeStyle = `rgba(${Math.min(255, l + 28)}, ${Math.min(255, l + 40)}, ${Math.floor(l * 0.72)}, 0.45)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(ang) * len * 0.7, cy - Math.sin(ang) * len * 0.7);
    ctx.lineTo(cx + Math.cos(ang) * len * 0.7, cy + Math.sin(ang) * len * 0.7);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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

  const hdBase = getHd4kBaseUrl();
  const conIm = new Image();
  conIm.src = hdBase ? `${hdBase}/pbr/concrete_layers/concrete_layers_4k_diffuse.jpg` : './assets/pbr/concrete_panels_Diffuse.webp';
  conIm.onload = () => {
    ctx.drawImage(conIm, 0, 0, size, size);
    map.needsUpdate = true;
  };
  const conNorIm = new Image();
  conNorIm.src = hdBase ? `${hdBase}/pbr/concrete_layers/concrete_layers_4k_nor_gl.jpg` : './assets/pbr/concrete_panels_nor_gl.webp';
  conNorIm.onload = () => {
    normalMap.image.getContext('2d').drawImage(conNorIm, 0, 0, size, size);
    normalMap.needsUpdate = true;
  };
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

  const hdBase = getHd4kBaseUrl();
  const bIm = new Image();
  bIm.src = hdBase ? `${hdBase}/pbr/bark_brown_02/bark_brown_02_4k_diffuse.jpg` : './assets/pbr/bark_diff.jpg';
  bIm.onload = () => {
    ctx.drawImage(bIm, 0, 0, size, size);
    map.needsUpdate = true;
  };
  const bnIm = new Image();
  bnIm.src = hdBase ? `${hdBase}/pbr/bark_brown_02/bark_brown_02_4k_nor_gl.jpg` : './assets/pbr/bark_nor.jpg';
  bnIm.onload = () => {
    normalMap.image.getContext('2d').drawImage(bnIm, 0, 0, size, size);
    normalMap.needsUpdate = true;
  };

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
