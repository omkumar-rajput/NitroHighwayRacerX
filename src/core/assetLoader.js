/**
 * Stage 2 — Manifest-driven Asset Loader with Primary -> Mirror -> Core Fallback,
 * parallel 16 MiB chunk reassembly, Cache Storage persistence, and SHA-256 verification.
 */
export const CDN_ENDPOINTS = {
  core: 'https://nitro-assets-core.pages.dev',
  hd: 'https://nitro-assets-hd.pages.dev',
};

/**
 * Returns true when running with real local 4K Poly Haven assets mounted
 * (e.g. via `node scripts/serve_4k_local.mjs` -> http://127.0.0.1:8132/?hd4k=1).
 */
export function isHd4kLocalActive() {
  try {
    return new URLSearchParams(window.location.search).get('hd4k') === '1';
  } catch {
    return false;
  }
}

export function getHd4kBaseUrl() {
  return isHd4kLocalActive() ? '/hd4k' : null;
}

const PACK_CACHE_NAME = 'nitro-hd-pack-v1';

export async function sha256Hex(arrayBuffer) {
  const hash = await crypto.subtle.digest('SHA-256', arrayBuffer);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function fetchVerifiedAsset(entry) {
  const candidates = [entry.primaryUrl, entry.mirrorUrl, `./${entry.path}`].filter(Boolean);
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      if (entry.sha256 && crypto?.subtle) {
        const digest = await sha256Hex(buf);
        if (digest !== entry.sha256) continue;
      }
      return { url, buffer: buf, size: buf.byteLength };
    } catch (_) {
      // Try next fallback URL
    }
  }
  throw new Error(`Failed to load verified asset: ${entry.path}`);
}

export async function fetchChunkedAsset(entry, baseUrl, signal) {
  const chunkBufs = await Promise.all(
    entry.chunks.map(async (chunk) => {
      const res = await fetch(`${baseUrl}/${chunk.file}`, { signal });
      if (!res.ok) throw new Error(`Chunk ${chunk.file} failed (${res.status})`);
      const buf = await res.arrayBuffer();
      if (chunk.sha256 && crypto?.subtle) {
        const digest = await sha256Hex(buf);
        if (digest !== chunk.sha256) throw new Error(`Chunk checksum mismatch: ${chunk.file}`);
      }
      return new Uint8Array(buf);
    })
  );
  const totalLen = chunkBufs.reduce((s, b) => s + b.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const b of chunkBufs) {
    merged.set(b, offset);
    offset += b.byteLength;
  }
  if (entry.sha256 && crypto?.subtle) {
    const fullDigest = await sha256Hex(merged.buffer);
    if (fullDigest !== entry.sha256) throw new Error(`Full checksum mismatch: ${entry.path}`);
  }
  return merged.buffer;
}

export function getDownloadedPackState(tier = 'hd') {
  try {
    const raw = localStorage.getItem(`nitrox_pack_${tier}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function downloadAssetPack(tier = 'hd', { onProgress, signal } = {}) {
  const baseUrl = CDN_ENDPOINTS[tier];
  if (!baseUrl) throw new Error(`Unknown asset tier: ${tier}`);
  const manifestRes = await fetch(`${baseUrl}/manifest.json`, { signal });
  if (!manifestRes.ok) throw new Error(`Manifest fetch failed (${manifestRes.status})`);
  const manifest = await manifestRes.json();
  const totalBytes = manifest.totals?.bytes || 0;
  let loadedBytes = 0;

  const cache = 'caches' in window ? await caches.open(PACK_CACHE_NAME) : null;
  for (const entry of manifest.assets || []) {
    const buf = entry.chunked && entry.chunks?.length
      ? await fetchChunkedAsset(entry, baseUrl, signal)
      : await (async () => {
          const r = await fetch(entry.cdnProject || entry.primaryUrl, { signal });
          if (!r.ok) throw new Error(`Asset failed (${r.status}): ${entry.path}`);
          const b = await r.arrayBuffer();
          if (entry.sha256 && crypto?.subtle) {
            const d = await sha256Hex(b);
            if (d !== entry.sha256) throw new Error(`Checksum mismatch: ${entry.path}`);
          }
          return b;
        })();
    if (cache) {
      await cache.put(`${baseUrl}/${entry.path}`, new Response(buf, { headers: { 'Content-Type': 'application/octet-stream' } }));
    }
    loadedBytes += buf.byteLength;
    onProgress?.({ loadedBytes, totalBytes, pct: totalBytes ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100)) : 0, file: entry.path });
  }
  const state = { tier, baseUrl, bytes: loadedBytes, mb: Number((loadedBytes / 1048576).toFixed(1)), files: (manifest.assets || []).length, completedAt: new Date().toISOString() };
  localStorage.setItem(`nitrox_pack_${tier}`, JSON.stringify(state));
  return state;
}

export async function clearDownloadedPack(tier = 'hd') {
  if ('caches' in window) await caches.delete(PACK_CACHE_NAME);
  localStorage.removeItem(`nitrox_pack_${tier}`);
}

export function registerAssetServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
