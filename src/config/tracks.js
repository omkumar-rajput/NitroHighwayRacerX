/**
 * Unified Endless Highway Definition:
 * Endless Mountain-River Expressway traversing 6 dynamically blended world biomes.
 */
// Scratch-object spline evaluation: writes the spline sample into `out`
// instead of allocating a fresh result object per call. The road helpers
// run this hundreds of times per frame, so the Into form is the hot path;
// `splineFn` below delegates to it so both forms always agree exactly.
function evaluateEndlessSplineInto(out, s) {
  out.x = 28 * Math.sin(s * 0.00205) + 15 * Math.sin(s * 0.00098 + 0.72) + 8 * Math.cos(s * 0.00042);
  out.dxds =
    28 * 0.00205 * Math.cos(s * 0.00205) +
    15 * 0.00098 * Math.cos(s * 0.00098 + 0.72) -
    8 * 0.00042 * Math.sin(s * 0.00042);
  out.d2xds2 =
    -28 * 0.00205 * 0.00205 * Math.sin(s * 0.00205) -
    15 * 0.00098 * 0.00098 * Math.sin(s * 0.00098 + 0.72) -
    8 * 0.00042 * 0.00042 * Math.cos(s * 0.00042);
  out.y = 13.5 * Math.sin(s * 0.00265) + 7.2 * Math.cos(s * 0.00145) - 6.5;
  out.dyds = 13.5 * 0.00265 * Math.cos(s * 0.00265) - 7.2 * 0.00145 * Math.sin(s * 0.00145);
  return out;
}

export const ENDLESS_HIGHWAY = {
  id: 'endless',
  name: 'Endless Expressway',
  badge: 'ENDLESS HIGHWAY',
  isClosed: false,
  lapLength: 0,
  defaultLaps: 0,
  description: 'Dynamic mountain peaks, riverside expressway, dense alpine forest, rocky canyon & viaduct',
  minimapPoints: null,
  splineFn: (s) => evaluateEndlessSplineInto({}, s),
  splineFnInto: evaluateEndlessSplineInto,
};

export const TRACK_MAPS = [ENDLESS_HIGHWAY];

export function getTrackById() {
  return ENDLESS_HIGHWAY;
}
