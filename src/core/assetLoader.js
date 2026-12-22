/**
 * Stage 2 — Manifest-driven Asset Loader with Primary -> Mirror -> Core Fallback
 * and SHA-256 integrity verification via Web Crypto API.
 */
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

export function registerAssetServiceWorker() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}
