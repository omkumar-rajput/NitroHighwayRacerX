/**
 * Unified Endless Highway Definition:
 * Endless Mountain-River Expressway traversing 6 dynamically blended world biomes.
 */
export const ENDLESS_HIGHWAY = {
  id: 'endless',
  name: 'Endless Expressway',
  badge: 'ENDLESS HIGHWAY',
  isClosed: false,
  lapLength: 0,
  defaultLaps: 0,
  description: 'Dynamic mountain peaks, riverside expressway, dense alpine forest, rocky canyon & viaduct',
  minimapPoints: null,
  splineFn: (s) => {
    const x = 28 * Math.sin(s * 0.00205) + 15 * Math.sin(s * 0.00098 + 0.72) + 8 * Math.cos(s * 0.00042);
    const dxds =
      28 * 0.00205 * Math.cos(s * 0.00205) +
      15 * 0.00098 * Math.cos(s * 0.00098 + 0.72) -
      8 * 0.00042 * Math.sin(s * 0.00042);
    const d2xds2 =
      -28 * 0.00205 * 0.00205 * Math.sin(s * 0.00205) -
      15 * 0.00098 * 0.00098 * Math.sin(s * 0.00098 + 0.72) -
      8 * 0.00042 * 0.00042 * Math.cos(s * 0.00042);
    const y = 13.5 * Math.sin(s * 0.00265) + 7.2 * Math.cos(s * 0.00145) - 6.5;
    const dyds = 13.5 * 0.00265 * Math.cos(s * 0.00265) - 7.2 * 0.00145 * Math.sin(s * 0.00145);
    return { x, dxds, d2xds2, y, dyds };
  },
};

export const TRACK_MAPS = [ENDLESS_HIGHWAY];

export function getTrackById() {
  return ENDLESS_HIGHWAY;
}
