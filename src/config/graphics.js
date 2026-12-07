/**
 * AAA Graphics Quality Presets (LOW / HIGH / ULTRA) with automatic hardware
 * capability detection so weaker devices run smoothly while desktop GPUs push
 * full post-processing, contact AO, puddles, and high-res shadows.
 */
export const GRAPHICS_PRESETS = {
  LOW: {
    id: 'LOW',
    label: 'LOW',
    maxPixelRatio: 1.0,
    minAdaptiveRatio: 0.85,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    useComposer: false,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: false,
    useColorGrade: false,
    bloomStrengthScale: 0,
    motionBlurStrength: 0,
    fogDensityScale: 1.06,
    envMapSize: 128,
    foliageRatio: 0.45,
    lodDistanceScale: 0.72,
    anisotropyCap: 4,
  },
  HIGH: {
    id: 'HIGH',
    label: 'HIGH',
    maxPixelRatio: 1.2,
    minAdaptiveRatio: 0.85,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: true,
    useColorGrade: true,
    bloomStrengthScale: 0.82,
    motionBlurStrength: 0.2,
    fogDensityScale: 1.0,
    envMapSize: 256,
    foliageRatio: 0.85,
    lodDistanceScale: 1.0,
    anisotropyCap: 8,
  },
  ULTRA: {
    id: 'ULTRA',
    label: 'ULTRA',
    maxPixelRatio: 1.45,
    minAdaptiveRatio: 1.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: true,
    useColorGrade: true,
    bloomStrengthScale: 1.0,
    motionBlurStrength: 0.3,
    fogDensityScale: 0.92,
    envMapSize: 512,
    foliageRatio: 1.0,
    lodDistanceScale: 1.25,
    anisotropyCap: 16,
  },
};

export function detectRecommendedQuality(renderer = null) {
  const saved = localStorage.getItem('nitrox_quality');
  if (saved && GRAPHICS_PRESETS[saved]) return saved;

  const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMobile) return 'LOW';

  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  let maxTex = 4096;
  if (renderer?.capabilities) {
    maxTex = renderer.capabilities.maxTextureSize || 4096;
  }

  if (cores >= 8 && mem >= 8 && maxTex >= 8192) {
    return 'ULTRA';
  }
  if (cores >= 4 && mem >= 4) {
    return 'HIGH';
  }
  return 'LOW';
}
