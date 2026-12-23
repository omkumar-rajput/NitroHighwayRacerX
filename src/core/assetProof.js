/**
 * Live Active Asset Proof Registry (shown ONLY inside F3 Profiler Overlay).
 * Proves strict preset gating (BASE CORE vs HD REAL-WORLD PACK),
 * basic fallback leak count, KTX2/HDRI/LOD/CSM state, and VRAM telemetry.
 */
const state = {
  modeLabel: 'BASE CORE (LOW–ULTRA)',
  hdActive: false,
  tier: 'core',
  baseUrl: './assets',
  registryMapped: 0,
  registryTotal: 0,
  basicFallbackLeaks: 0,
  textures: new Map(),
  hdri: { slot: 'sunny', res: '1K Core', name: 'sunny.hdr' },
  models: new Set(),
  lods: { lod0: 0, lod1: 0, lod2: 0, lod3: 0 },
  csm: { enabled: false, cascades: 0, mapSize: 0, maxFar: 0 },
  ktx2Supported: false,
  ktx2LoadedCount: 0,
  hdVramMB: 0,
  renderScale: 1.0,
};

export function setAssetProofMode({ hdActive, presetId, baseUrl, registryMapped, registryTotal }) {
  state.hdActive = Boolean(hdActive);
  state.modeLabel = hdActive
    ? `HD REAL-WORLD PACK (${presetId} — ${registryMapped}/${registryTotal} Registered)`
    : `BASE CORE (${presetId} — LOW–ULTRA)`;
  state.tier = hdActive ? 'hd' : 'core';
  if (baseUrl !== undefined) state.baseUrl = baseUrl;
  if (registryMapped !== undefined) state.registryMapped = registryMapped;
  if (registryTotal !== undefined) state.registryTotal = registryTotal;
}

export function setAssetProofKtx2(supported, loadedCount) {
  state.ktx2Supported = Boolean(supported);
  if (loadedCount !== undefined) state.ktx2LoadedCount = loadedCount;
}

export function setAssetProofLeaks(count) {
  state.basicFallbackLeaks = count;
}

export function recordLoadedTexture(slot, width, fmt, url = '') {
  state.textures.set(slot, { res: width ? `${width}px` : 'pending', fmt, url });
}

export function recordLoadedHdri(slot, res, name = '') {
  state.hdri = { slot, res, name };
}

export function recordLoadedModel(name) {
  if (name) state.models.add(name);
}

export function setAssetProofLods(lods) {
  state.lods = { ...state.lods, ...lods };
}

export function setAssetProofCsm(info) {
  state.csm = { ...state.csm, ...info };
}

export function setAssetProofVram(hdVramMB, renderScale) {
  state.hdVramMB = hdVramMB;
  state.renderScale = renderScale;
}

export function getAssetProofSnapshot() {
  const texList = {};
  for (const [k, v] of state.textures.entries()) texList[k] = `${v.res} ${v.fmt}`;
  return {
    modeLabel: state.modeLabel,
    hdActive: state.hdActive,
    tier: state.tier,
    baseUrl: state.baseUrl,
    registryMapped: state.registryMapped,
    registryTotal: state.registryTotal,
    basicFallbackLeaks: state.basicFallbackLeaks,
    ktx2: state.ktx2Supported,
    ktx2LoadedCount: state.ktx2LoadedCount,
    hdri: `${state.hdri.slot} · ${state.hdri.res} (${state.hdri.name})`,
    modelsLoaded: state.models.size,
    lods: state.lods,
    csm: state.csm,
    hdVramMB: state.hdVramMB,
    renderScale: state.renderScale,
    textures: texList,
  };
}

export function formatAssetProofText() {
  const s = getAssetProofSnapshot();
  return [
    `Mode: ${s.modeLabel}`,
    `Basic Fallback Leaks: ${s.basicFallbackLeaks} | KTX2: ${s.ktx2 ? `ON (${s.ktx2LoadedCount} loaded)` : 'OFF'} | HD VRAM: ${s.hdVramMB} MB | Scale: ${(s.renderScale * 100).toFixed(0)}%`,
    `Asphalt: ${s.textures.asphalt || 'core'} | Terrain: ${s.textures.terrain || 'core'} | Cliff: ${s.textures.cliff || 'core'}`,
    `HDRI: ${s.hdri}`,
    `Shadows: ${s.csm.enabled ? `CSM ${s.csm.cascades}x${s.csm.mapSize}px (${s.csm.maxFar}m)` : 'PCFSoft'} | LODs: L0:${s.lods.lod0} L1:${s.lods.lod1} L2:${s.lods.lod2} L3:${s.lods.lod3}`,
    `HD Models Active: ${s.modelsLoaded}`,
  ].join('\n');
}
