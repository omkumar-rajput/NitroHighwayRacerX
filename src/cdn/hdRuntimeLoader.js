import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadHdManifest, fetchHdPackArrayBuffer } from './hdPackManager.js';
import { buildHdAssetRegistry, createHdVramCache } from './hdAssetRegistry.js';
import {
  setAssetProofKtx2,
  setAssetProofMode,
  setAssetProofVram,
  recordLoadedModel,
  recordLoadedTexture,
  recordLoadedHdri,
} from '../core/assetProof.js';

/**
 * Phase 3A — Live HD Runtime Loader (KTX2 + Meshopt/Draco LOD0-3 + 4K HDRI + Opus Audio).
 * Strictly inactive on LOW / MED / HIGH / ULTRA. Only streams when EXTREME / 4K NATIVE
 * AND the HD pack is downloaded. Disposes ALL GPU resources immediately when deactivated.
 */
export function createHdRuntimeLoader(renderer) {
  const ktx2Loader = new KTX2Loader();
  ktx2Loader.setTranscoderPath('./vendor/three@0.165.0/examples/jsm/libs/basis/');
  let ktx2Ready = false;
  try {
    ktx2Loader.detectSupport(renderer);
    ktx2Ready = true;
  } catch {
    ktx2Ready = false;
  }
  setAssetProofKtx2(ktx2Ready, 0);

  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('./assets/draco/');

  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  const rgbeLoader = new RGBELoader();
  const texLoader = new THREE.TextureLoader();
  const vramCache = createHdVramCache(64);
  const blobUrls = new Set();

  let registry = null;
  let manifestMeta = null;
  let active = false;
  let ktx2LoadedCount = 0;

  async function ensureRegistry() {
    if (registry) return registry;
    const { manifest, activeBase } = await loadHdManifest();
    registry = buildHdAssetRegistry(manifest);
    manifestMeta = { activeBase, packVersion: manifest.packVersion, totalFiles: manifest.totalFiles };
    return registry;
  }

  function makeBlobUrl(buf, mime) {
    const u = URL.createObjectURL(new Blob([buf], { type: mime }));
    blobUrls.add(u);
    return u;
  }

  async function loadKtx2Entry(entry, { srgb = true, repeat = 1, anisotropy = 16, slot = null } = {}) {
    if (!active || !entry) return null;
    const cKey = `ktx2:${entry.path}`;
    const hit = vramCache.get(cKey);
    if (hit) return hit;

    const buf = await fetchHdPackArrayBuffer(entry);
    if (!buf || !active) return null;
    const url = makeBlobUrl(buf, 'image/ktx2');
    const tex = await ktx2Loader.loadAsync(url).catch((e) => {
      console.warn('[KTX2] loadAsync failed:', entry.path, e);
      return null;
    });
    URL.revokeObjectURL(url);
    blobUrls.delete(url);
    if (!tex || !active) { tex?.dispose?.(); return null; }

    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (repeat !== 1) tex.repeat.set(repeat, repeat);
    tex.anisotropy = Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy() || 8);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;

    ktx2LoadedCount++;
    setAssetProofKtx2(ktx2Ready, ktx2LoadedCount);
    if (slot) recordLoadedTexture(slot, tex.image?.width || 2048, 'KTX2', entry.path);
    vramCache.touch(cKey, tex, entry.bytes || 0, () => tex.dispose());
    setAssetProofVram(vramCache.getStats().vramMB, 1.0);
    return tex;
  }

  async function loadGlbEntry(entry) {
    if (!active || !entry) return null;
    const cKey = `glb:${entry.path}`;
    const hit = vramCache.get(cKey);
    if (hit) return hit;
    const buf = await fetchHdPackArrayBuffer(entry);
    if (!buf || !active) return null;
    const gltf = await new Promise((resolve, reject) => {
      gltfLoader.parse(buf, '', resolve, reject);
    }).catch(() => null);
    if (!gltf || !active) return null;

    recordLoadedModel(entry.id);
    vramCache.touch(cKey, gltf, entry.bytes || 0, () => {
      gltf.scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of mats) {
          for (const k of Object.keys(m)) if (m[k]?.isTexture) m[k].dispose();
          m.dispose?.();
        }
      });
    });
    setAssetProofVram(vramCache.getStats().vramMB, 1.0);
    return gltf;
  }

  async function loadImpostorEntry(entry) {
    if (!active || !entry) return null;
    const cKey = `imp:${entry.path}`;
    const hit = vramCache.get(cKey);
    if (hit) return hit;
    const buf = await fetchHdPackArrayBuffer(entry);
    if (!buf || !active) return null;
    const url = makeBlobUrl(buf, 'image/webp');
    const tex = await texLoader.loadAsync(url).catch(() => null);
    URL.revokeObjectURL(url);
    blobUrls.delete(url);
    if (!tex || !active) { tex?.dispose?.(); return null; }
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    vramCache.touch(cKey, tex, entry.bytes || 0, () => tex.dispose());
    return tex;
  }

  async function loadHdriEntry(entry, slotName = 'sunny') {
    if (!active || !entry) return null;
    const cKey = `hdr:${entry.path}`;
    const hit = vramCache.get(cKey);
    if (hit) return hit;
    const buf = await fetchHdPackArrayBuffer(entry);
    if (!buf || !active) return null;
    const url = makeBlobUrl(buf, 'application/octet-stream');
    const tex = await rgbeLoader.loadAsync(url).catch(() => null);
    URL.revokeObjectURL(url);
    blobUrls.delete(url);
    if (!tex || !active) { tex?.dispose?.(); return null; }
    tex.mapping = THREE.EquirectangularReflectionMapping;
    recordLoadedHdri(slotName, '4K HDR', entry.id);
    vramCache.touch(cKey, tex, entry.bytes || 0, () => tex.dispose());
    return tex;
  }

  async function activate(presetId) {
    const reg = await ensureRegistry();
    active = true;
    setAssetProofMode({
      hdActive: true,
      presetId,
      baseUrl: manifestMeta?.activeBase || 'https://nitro-assets-hd.pages.dev',
      registryMapped: reg.getAllMappedIds().size,
      registryTotal: reg.totalBaseAssets,
    });
    return reg;
  }

  function deactivate(presetId) {
    active = false;
    vramCache.disposeAll();
    for (const u of blobUrls) URL.revokeObjectURL(u);
    blobUrls.clear();
    ktx2LoadedCount = 0;
    setAssetProofKtx2(ktx2Ready, 0);
    setAssetProofVram(0, 1.0);
    setAssetProofMode({
      hdActive: false,
      presetId,
      baseUrl: './assets',
      registryMapped: registry ? registry.getAllMappedIds().size : 0,
      registryTotal: registry ? registry.totalBaseAssets : 0,
    });
  }

  return {
    isActive: () => active,
    isKtx2Supported: () => ktx2Ready,
    getRegistry: () => registry,
    ensureRegistry,
    activate,
    deactivate,
    loadKtx2Entry,
    loadGlbEntry,
    loadImpostorEntry,
    loadHdriEntry,
    getVramStats: () => vramCache.getStats(),
  };
}
