import { ENDLESS_HIGHWAY } from '../config/tracks.js';

export function setActiveTrack() {
  return ENDLESS_HIGHWAY;
}

export function getActiveTrack() {
  return ENDLESS_HIGHWAY;
}

// Scratch-object variants (`...Into`) of the road helpers below. The game
// evaluates the road spline hundreds of times per frame (road/terrain
// ribbons, traffic, challenges, skids, minimap), and the allocating forms
// used to create two fresh objects per evaluation — a steady source of GC
// churn. Hot call sites pass a reusable scratch object (see the per-module
// `_frame` / `_biome` objects, same discipline as main.js's scratch
// vectors); cold one-shot call sites keep the allocating forms. Both forms
// run the exact same math and return identical values.

const _splineScratch = {};

/** Fresh scratch object for `evaluateRoadAtDistanceInto` / `getRoadFrameInto`. */
export function createRoadFrame() {
  return { x: 0, y: 0, yaw: 0, pitch: 0, bank: 0, dxds: 0, dyds: 0 };
}

/** Fresh scratch object for `getHighwayBiomeAtDistanceInto`. */
export function createBiomeResult() {
  return {
    weights: { mountain: 0, river: 0, forest: 0, canyon: 0, valley: 0, viaduct: 0 },
    dominantId: 'mountain',
    dominantLabel: 'ALPINE PEAKS',
    riverPresence: 0,
    riverSide: -1,
    riverCenterOffset: 0,
    riverHalfWidth: 0,
    viaductWeight: 0,
    canyonWeight: 0,
    forestWeight: 0,
    valleyWeight: 0,
    mountainWeight: 0,
  };
}

/**
 * Continuous 3D Endless Highway spline evaluating lateral sweep, elevation hill,
 * road heading yaw, pitch slope, and super-elevation banking.
 * Scratch form: writes the frame into `out` and returns it.
 */
export function evaluateRoadAtDistanceInto(out, s) {
  const sp = ENDLESS_HIGHWAY.splineFnInto(_splineScratch, s);
  out.x = sp.x;
  out.y = sp.y;
  out.yaw = -Math.atan(sp.dxds);
  out.pitch = Math.atan(sp.dyds);
  out.bank = Math.max(-0.095, Math.min(0.095, sp.d2xds2 * 750));
  out.dxds = sp.dxds;
  out.dyds = sp.dyds;
  return out;
}

export function evaluateRoadAtDistance(s) {
  return evaluateRoadAtDistanceInto({}, s);
}

/** Scratch form of `getRoadFrame`: writes the frame into `out` and returns it. */
export function getRoadFrameInto(out, roadDistance, z) {
  return evaluateRoadAtDistanceInto(out, roadDistance - z);
}

export function getRoadFrame(roadDistance, z) {
  return evaluateRoadAtDistance(roadDistance - z);
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

const BIOME_CYCLE = 6600; // meters per full geographic biome cycle
const BIOME_DEFS = [
  { id: 'mountain', label: 'ALPINE PEAKS', center: 0.08, width: 0.14 },
  { id: 'river', label: 'RIVERSIDE EXPRESS', center: 0.25, width: 0.17 },
  { id: 'forest', label: 'TIMBERLAND PINES', center: 0.42, width: 0.15 },
  { id: 'canyon', label: 'RED ROCK CANYON', center: 0.59, width: 0.14 },
  { id: 'valley', label: 'GRAND VALLEY', center: 0.76, width: 0.14 },
  { id: 'viaduct', label: 'SKYLINE VIADUCT', center: 0.92, width: 0.13 },
];

/**
 * Computes smooth environmental biome weights & parallel river geometry parameters
 * at any Endless Highway distance `s`.
 * Ensures continuous, realistic geographical transitions (NOT separate selectable maps).
 * Scratch form: writes the result into `out` (reusing `out.weights`) and returns it.
 */
export function getHighwayBiomeAtDistanceInto(out, s) {
  const posS = Math.max(0, s);
  const phase = ((posS % BIOME_CYCLE) + BIOME_CYCLE) % BIOME_CYCLE / BIOME_CYCLE;

  const weights = out.weights || (out.weights = { mountain: 0, river: 0, forest: 0, canyon: 0, valley: 0, viaduct: 0 });
  let total = 0;
  let dominantId = 'mountain';
  let dominantLabel = 'ALPINE PEAKS';
  let maxW = -1;

  // Indexed loops (not for-of/for-in): this runs ~4,400× per frame via
  // ridgedTerrainHeight, and iterator/enumeration machinery would allocate.
  for (let i = 0; i < BIOME_DEFS.length; i++) {
    const b = BIOME_DEFS[i];
    let dist = Math.abs(phase - b.center);
    if (dist > 0.5) dist = 1 - dist;
    const w = 1 - smoothstep(b.width * 0.38, b.width * 1.15, dist);
    weights[b.id] = w;
    total += w;
    if (w > maxW) {
      maxW = w;
      dominantId = b.id;
      dominantLabel = b.label;
    }
  }

  if (total > 0.001) {
    for (let i = 0; i < BIOME_DEFS.length; i++) weights[BIOME_DEFS[i].id] /= total;
  } else {
    weights.mountain = 1;
  }

  // Parallel river runs smoothly through intro showcase + river + valley/viaduct spans
  const introRiverBoost = smoothstep(20, 140, posS) * (1 - smoothstep(820, 1150, posS)) * 0.92;
  const riverPresence = Math.max(
    introRiverBoost,
    Math.min(1, weights.river * 1.4 + weights.valley * 0.55 + weights.viaduct * 0.88)
  );
  // Alternate side gently per biome macro cycle (left -1 on first cycle, right +1 on second)
  const macroIdx = Math.floor(posS / BIOME_CYCLE);
  const riverSide = macroIdx % 2 === 0 ? -1 : 1;
  // Wide 56-64m meandering river alongside the expressway, clearly visible over guardrails
  const meander = 6.5 * Math.sin(posS * 0.0041) + 3.5 * Math.cos(posS * 0.0017);
  const riverCenterOffset = riverSide * (56.0 + weights.viaduct * 10 + meander);
  const riverHalfWidth = 28.0 + 4.0 * Math.sin(posS * 0.0033);

  out.weights = weights;
  out.dominantId = dominantId;
  out.dominantLabel = dominantLabel;
  out.riverPresence = riverPresence;
  out.riverSide = riverSide;
  out.riverCenterOffset = riverCenterOffset;
  out.riverHalfWidth = riverHalfWidth;
  out.viaductWeight = weights.viaduct;
  out.canyonWeight = weights.canyon;
  out.forestWeight = weights.forest;
  out.valleyWeight = weights.valley;
  out.mountainWeight = weights.mountain;
  return out;
}

export function getHighwayBiomeAtDistance(s) {
  return getHighwayBiomeAtDistanceInto(createBiomeResult(), s);
}
