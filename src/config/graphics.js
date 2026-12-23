/**
 * AAA Graphics Quality Presets (LOW / HIGH / ULTRA) with automatic hardware
 * capability detection so weaker devices run smoothly while desktop GPUs push
 * full post-processing, contact AO, puddles, and high-res shadows.
 */
export const GRAPHICS_PRESETS = {
  COOL: {
    id: 'COOL',
    label: 'COOL',
    isHdTier: false,
    useCSM: false,
    useSSR: false,
    targetFps: 45,
    maxPixelRatio: 0.8,
    minAdaptiveRatio: 0.65,
    shadowMapSize: 512,
    shadowsEnabled: true,
    useComposer: false,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: false,
    useColorGrade: false,
    bloomStrengthScale: 0,
    motionBlurStrength: 0,
    fogDensityScale: 1.05,
    envMapSize: 128,
    foliageRatio: 0.5,
    trafficRatio: 0.65,
    drawDistance: 1500,
    lodDistanceScale: 0.8,
    anisotropyCap: 4,
  },
  LOW: {
    id: 'LOW',
    label: 'LOW',
    isHdTier: false,
    useCSM: false,
    useSSR: false,
    targetFps: 60,
    maxPixelRatio: 1.0,
    minAdaptiveRatio: 0.65,
    shadowMapSize: 0,
    shadowsEnabled: false,
    useComposer: false,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: false,
    useColorGrade: false,
    bloomStrengthScale: 0,
    motionBlurStrength: 0,
    fogDensityScale: 1.12,
    envMapSize: 128,
    foliageRatio: 0.35,
    trafficRatio: 0.5,
    drawDistance: 1250,
    lodDistanceScale: 0.65,
    anisotropyCap: 4,
  },
  MEDIUM: {
    id: 'MEDIUM',
    label: 'MEDIUM',
    isHdTier: false,
    useCSM: false,
    useSSR: false,
    targetFps: 60,
    maxPixelRatio: 1.25,
    minAdaptiveRatio: 0.65,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: false,
    useColorGrade: true,
    bloomStrengthScale: 0,
    motionBlurStrength: 0.12,
    fogDensityScale: 1.04,
    envMapSize: 192,
    foliageRatio: 0.6,
    trafficRatio: 0.7,
    drawDistance: 1650,
    lodDistanceScale: 0.85,
    anisotropyCap: 4,
  },
  HIGH: {
    id: 'HIGH',
    label: 'HIGH',
    isHdTier: false,
    useCSM: false,
    useSSR: false,
    targetFps: 60,
    maxPixelRatio: 1.5,
    minAdaptiveRatio: 0.65,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: false,
    useBloom: true,
    useColorGrade: true,
    bloomStrengthScale: 0.75,
    motionBlurStrength: 0.28,
    fogDensityScale: 1.0,
    envMapSize: 256,
    foliageRatio: 0.78,
    trafficRatio: 0.8,
    drawDistance: 1950,
    lodDistanceScale: 1.0,
    anisotropyCap: 8,
  },
  ULTRA: {
    id: 'ULTRA',
    label: 'ULTRA',
    isHdTier: false,
    useCSM: false,
    useSSR: false,
    targetFps: 60,
    maxPixelRatio: 1.5,
    minAdaptiveRatio: 0.7,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: true,
    useBloom: true,
    useColorGrade: true,
    bloomStrengthScale: 1.0,
    motionBlurStrength: 0.3,
    fogDensityScale: 0.92,
    envMapSize: 512,
    foliageRatio: 1.0,
    trafficRatio: 1.0,
    drawDistance: 2600,
    lodDistanceScale: 1.2,
    anisotropyCap: 16,
  },
  EXTREME: {
    id: 'EXTREME',
    label: 'EXTREME',
    isHdTier: true,
    useCSM: true,
    useSSR: false,
    targetFps: 60,
    maxPixelRatio: 1.5,
    minAdaptiveRatio: 0.65,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: true,
    useBloom: true,
    useColorGrade: true,
    bloomStrengthScale: 1.05,
    motionBlurStrength: 0.35,
    fogDensityScale: 0.86,
    envMapSize: 512,
    foliageRatio: 1.0,
    trafficRatio: 1.0,
    drawDistance: 3200,
    lodDistanceScale: 1.4,
    anisotropyCap: 16,
  },
  ULTRA_4K: {
    id: 'ULTRA_4K',
    label: '4K NATIVE',
    isHdTier: true,
    useCSM: true,
    useSSR: true,
    heatWarning: true,
    targetFps: 60,
    maxPixelRatio: 2.0,
    minAdaptiveRatio: 1.0,
    shadowMapSize: 4096,
    shadowsEnabled: true,
    useComposer: true,
    msaaSamples: 0,
    useSMAA: true,
    useBloom: true,
    useColorGrade: true,
    bloomStrengthScale: 1.1,
    motionBlurStrength: 0.32,
    fogDensityScale: 0.82,
    envMapSize: 512,
    foliageRatio: 1.0,
    trafficRatio: 1.0,
    drawDistance: 3600,
    lodDistanceScale: 1.6,
    anisotropyCap: 16,
  },
};

export function detectRecommendedQuality(renderer = null) {
  const saved = localStorage.getItem('nitrox_quality');
  if (saved && GRAPHICS_PRESETS[saved]) return saved;

  // iPads on iPadOS 13+ request desktop sites and send a Macintosh user
  // agent, slipping past the mobile UA check — and with deviceMemory
  // unavailable in Safari they could be handed a desktop-class preset and
  // overheat. A multi-touch Macintosh UA is an iPad (real Macs report
  // maxTouchPoints === 0), so treat it as mobile: phones and tablets
  // always start on the thermally safe LOW preset.
  const ua = navigator.userAgent;
  const isIPadDesktopUA = /Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1;
  const isMobile = /Mobi|Android|iPhone|iPad/i.test(ua) || isIPadDesktopUA;
  if (isMobile) return 'LOW';

  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  let maxTex = 4096;
  if (renderer?.capabilities) {
    maxTex = renderer.capabilities.maxTextureSize || 4096;
  }

  // Default laptops (including Apple Silicon MacBooks) to thermally safe HIGH
  // instead of ULTRA to prevent fan spin / heat buildup; users can opt up anytime.
  if (cores >= 4 && mem >= 4) {
    return 'HIGH';
  }
  return 'LOW';
}
