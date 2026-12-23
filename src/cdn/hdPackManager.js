/**
 * Phase 3A — Opt-In Real-World HD Pack Manager (1.92 GB KTX2 + LOD0-3 + 4K HDRIs + Audio).
 *
 * Strict rules:
 *   - ZERO automatic CDN downloads on first visit (bundled 41 MB Core always boots first).
 *   - LOW / MED / HIGH / ULTRA presets ALWAYS render base Core (assets/), even after download.
 *   - EXTREME & 4K NATIVE ONLY activate the downloaded HD Pack (no ?hd4k=1 flag needed!).
 *   - Production: https://nitro-assets-hd.pages.dev -> mirror https://nitro-assets-hd-mirror.pages.dev
 *   - Localhost / 127.0.0.1: same-origin /cdn-local/ (zero weakening of production CORS).
 */
export const HD_CDN_PRIMARY = 'https://nitro-assets-hd.pages.dev';
export const HD_CDN_MIRROR = 'https://nitro-assets-hd-mirror.pages.dev';
export const HD_LOCAL_BASE = '/cdn-local';
export const HD_CACHE_NAME = 'nitro-hd-pack-v2';
const HD_STATE_KEY = 'nitrox_hd_pack_v2';
const HD_PRESETS = new Set(['EXTREME', 'ULTRA_4K']);

export function isLocalDevHost() {
  try {
    return location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  } catch {
    return false;
  }
}

export function getHdBaseCandidates() {
  if (isLocalDevHost()) {
    return [HD_LOCAL_BASE];
  }
  return [HD_CDN_PRIMARY, HD_CDN_MIRROR];
}

export function getPackStatus() {
  try {
    const raw = localStorage.getItem(HD_STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function isHdPackInstalled() {
  const s = getPackStatus();
  return Boolean(s && s.installed && s.totalEntries > 0);
}

export function isHdPreset(presetId) {
  return HD_PRESETS.has(presetId);
}

export function isHdPackActiveForPreset(presetId) {
  return isHdPreset(presetId) && isHdPackInstalled();
}

export async function getStorageInfo() {
  try {
    if (!navigator.storage?.estimate) return { quotaMB: null, usageMB: null, freeMB: null, persisted: false };
    const est = await navigator.storage.estimate();
    const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
    const quotaMB = est.quota ? Math.round(est.quota / 1048576) : null;
    const usageMB = est.usage ? Math.round(est.usage / 1048576) : null;
    return {
      quotaMB,
      usageMB,
      freeMB: quotaMB !== null && usageMB !== null ? Math.max(0, quotaMB - usageMB) : null,
      persisted,
    };
  } catch {
    return { quotaMB: null, usageMB: null, freeMB: null, persisted: false };
  }
}

async function sha256Hex(arrayBuffer) {
  if (!crypto?.subtle?.digest) return null;
  const hash = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const bytes = new Uint8Array(hash);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

let cachedManifestPromise = null;
export async function loadHdManifest({ forceReload = false } = {}) {
  if (cachedManifestPromise && !forceReload) return cachedManifestPromise;
  cachedManifestPromise = (async () => {
    const bases = getHdBaseCandidates();
    for (const base of bases) {
      try {
        const res = await fetch(`${base}/assetManifest.json`, { cache: 'no-cache' });
        if (!res.ok) continue;
        const manifest = await res.json();
        return { manifest, activeBase: base };
      } catch {
        // Fallback to mirror / bundled docs copy
      }
    }
    const res = await fetch('./docs/assetManifest.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('Could not reach HD asset manifest');
    return { manifest: await res.json(), activeBase: bases[0] };
  })();
  try {
    return await cachedManifestPromise;
  } catch (e) {
    cachedManifestPromise = null;
    throw e;
  }
}

function getEntryCandidates(entry, activeBase) {
  if (isLocalDevHost()) return [`${HD_LOCAL_BASE}/${entry.path}`];
  const out = [];
  if (activeBase) out.push(`${activeBase}/${entry.path}`);
  if (entry.primaryUrl && !out.includes(entry.primaryUrl)) out.push(entry.primaryUrl);
  if (entry.mirrorUrl && !out.includes(entry.mirrorUrl)) out.push(entry.mirrorUrl);
  return out;
}

function getChunkCandidates(chunkPath, activeBase) {
  if (isLocalDevHost()) return [`${HD_LOCAL_BASE}/${chunkPath}`];
  return [
    `${activeBase || HD_CDN_PRIMARY}/${chunkPath}`,
    `${HD_CDN_PRIMARY}/${chunkPath}`,
    `${HD_CDN_MIRROR}/${chunkPath}`,
  ].filter((v, i, a) => a.indexOf(v) === i);
}

async function fetchWithFailover(urls, expectedSha, signal) {
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) { lastErr = new Error(`HTTP ${res.status} ${url}`); continue; }
      const buf = await res.arrayBuffer();
      if (expectedSha) {
        const hex = await sha256Hex(buf);
        if (hex && hex !== expectedSha) {
          lastErr = new Error(`SHA mismatch on ${url}`);
          continue;
        }
      }
      return buf;
    } catch (e) {
      if (e?.name === 'AbortError') throw e;
      lastErr = e;
    }
  }
  throw lastErr || new Error('All CDN endpoints failed');
}

const _cacheKeyFor = (entryPath) => `https://nitro-hd-cache.local/${entryPath}`;

/**
 * Downloads (or resumes!) the full 1.92 GB HD pack into Cache Storage with bounded concurrency,
 * chunk reassembly, SHA-256 integrity checks, and live speed/progress callbacks.
 */
export async function downloadHdPack({
  onProgress,
  signal,
  concurrency = 6,
  isDrivingFast = () => false,
  onComplete,
} = {}) {
  try { await navigator.storage?.persist?.(); } catch { /* optional */ }
  const { manifest, activeBase } = await loadHdManifest();
  const entries = manifest.assets || [];
  const totalBytes = manifest.totalBytes || entries.reduce((s, e) => s + (e.bytes || 0), 0);
  const cache = 'caches' in window ? await caches.open(HD_CACHE_NAME) : null;

  let loadedBytes = 0;
  let completedFiles = 0;
  const startMs = performance.now();
  let nextIdx = 0;
  let downloadedAny = 0;

  async function worker() {
    while (nextIdx < entries.length) {
      if (signal?.aborted) throw new DOMException('Paused', 'AbortError');
      if (isDrivingFast()) {
        await new Promise((r) => setTimeout(r, 120)); // gentle bandwidth/CPU throttle while racing fast
      }
      const entry = entries[nextIdx++];
      const cKey = _cacheKeyFor(entry.path);

      // Resume: skip files already cached!
      if (cache) {
        const hit = await cache.match(cKey);
        if (hit) {
          loadedBytes += entry.bytes || 0;
          completedFiles++;
          onProgress?.({
            loadedBytes,
            totalBytes,
            completedFiles,
            totalFiles: entries.length,
            pct: Math.min(100, Math.round((loadedBytes / Math.max(1, totalBytes)) * 100)),
            speedMBs: 0,
            file: entry.path,
            resumed: true,
          });
          continue;
        }
      }

      let buf;
      if (entry.chunks?.length) {
        const parts = [];
        for (const ch of entry.chunks) {
          const pBuf = await fetchWithFailover(getChunkCandidates(ch.path, activeBase), ch.sha256, signal);
          parts.push(new Uint8Array(pBuf));
        }
        const total = parts.reduce((s, p) => s + p.byteLength, 0);
        const joined = new Uint8Array(total);
        let off = 0;
        for (const p of parts) { joined.set(p, off); off += p.byteLength; }
        const fullHex = await sha256Hex(joined.buffer);
        if (fullHex && entry.sha256 && fullHex !== entry.sha256) {
          throw new Error(`Reassembled SHA mismatch: ${entry.path}`);
        }
        buf = joined.buffer;
      } else {
        buf = await fetchWithFailover(getEntryCandidates(entry, activeBase), entry.sha256, signal);
      }

      if (cache) {
        await cache.put(
          cKey,
          new Response(buf, {
            headers: {
              'Content-Type': entry.path.endsWith('.ktx2') ? 'image/ktx2'
                : entry.path.endsWith('.glb') ? 'model/gltf-binary'
                : entry.path.endsWith('.webp') ? 'image/webp'
                : entry.path.endsWith('.ogg') ? 'audio/ogg'
                : entry.path.endsWith('.wav') ? 'audio/wav'
                : 'application/octet-stream',
              'X-Nitro-Sha256': entry.sha256 || '',
            },
          })
        );
      }
      loadedBytes += buf.byteLength;
      downloadedAny += buf.byteLength;
      completedFiles++;
      const elapsedSec = Math.max(0.1, (performance.now() - startMs) / 1000);
      if (completedFiles % 4 === 0 || completedFiles === entries.length) {
        onProgress?.({
          loadedBytes,
          totalBytes,
          completedFiles,
          totalFiles: entries.length,
          pct: Math.min(100, Math.round((loadedBytes / Math.max(1, totalBytes)) * 100)),
          speedMBs: +(downloadedAny / 1048576 / elapsedSec).toFixed(1),
          file: entry.path,
          resumed: false,
        });
      }
    }
  }

  // Persist partial state in case of pause
  const workerCount = Math.min(concurrency, Math.max(1, entries.length));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const status = {
    installed: true,
    packVersion: manifest.packVersion,
    activeBase,
    totalEntries: entries.length,
    totalFiles: manifest.totalFiles,
    bytes: totalBytes,
    mb: +(totalBytes / 1048576).toFixed(1),
    verifiedAt: new Date().toISOString(),
  };
  localStorage.setItem(HD_STATE_KEY, JSON.stringify(status));
  onComplete?.(status);
  return status;
}

export async function verifyHdPack({ onProgress, signal } = {}) {
  const { manifest } = await loadHdManifest();
  const entries = manifest.assets || [];
  const cache = 'caches' in window ? await caches.open(HD_CACHE_NAME) : null;
  if (!cache) return { ok: false, checked: 0, missing: entries.length, corrupt: 0 };

  let checked = 0;
  let missing = 0;
  let corrupt = 0;
  for (const entry of entries) {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const hit = await cache.match(_cacheKeyFor(entry.path));
    if (!hit) { missing++; continue; }
    const buf = await hit.arrayBuffer();
    const hex = await sha256Hex(buf);
    if (hex && entry.sha256 && hex !== entry.sha256) corrupt++;
    checked++;
    if (checked % 50 === 0 || checked + missing === entries.length) {
      onProgress?.({ checked, missing, corrupt, total: entries.length });
    }
  }
  const ok = missing === 0 && corrupt === 0;
  if (ok) {
    const prev = getPackStatus() || {};
    localStorage.setItem(HD_STATE_KEY, JSON.stringify({ ...prev, installed: true, verifiedAt: new Date().toISOString() }));
  }
  return { ok, checked, missing, corrupt, total: entries.length };
}

export async function deleteHdPack() {
  if ('caches' in window) {
    await caches.delete(HD_CACHE_NAME);
  }
  localStorage.removeItem(HD_STATE_KEY);
  localStorage.removeItem('nitrox_pack_hd');
  cachedManifestPromise = null;
}

/**
 * Fetches an HD asset from Cache Storage (preferred, 0 network) or falls back to
 * same-origin /cdn-local/ on localhost when pack is marked installed.
 */
export async function fetchHdPackArrayBuffer(entry) {
  if (!entry) return null;
  if ('caches' in window) {
    const cache = await caches.open(HD_CACHE_NAME);
    const hit = await cache.match(_cacheKeyFor(entry.path));
    if (hit) return await hit.arrayBuffer();
  }
  if (isLocalDevHost()) {
    if (entry.chunks?.length) {
      const parts = [];
      for (const ch of entry.chunks) {
        const r = await fetch(`${HD_LOCAL_BASE}/${ch.path}`);
        if (!r.ok) return null;
        parts.push(new Uint8Array(await r.arrayBuffer()));
      }
      const total = parts.reduce((s, p) => s + p.byteLength, 0);
      const joined = new Uint8Array(total);
      let off = 0;
      for (const p of parts) { joined.set(p, off); off += p.byteLength; }
      return joined.buffer;
    }
    const r = await fetch(`${HD_LOCAL_BASE}/${entry.path}`);
    return r.ok ? await r.arrayBuffer() : null;
  }
  return null;
}
