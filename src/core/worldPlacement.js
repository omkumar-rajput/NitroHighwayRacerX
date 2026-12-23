/**
 * Phase 3 — Single Authoritative World Placement & Clearance Contract.
 * Every tree, shrub, rock, house, chalet, gas station, lamp, barrier, pylon,
 * and wind turbine queries this module so NO object ever clips the road,
 * stands in a river, overlaps guardrails, or floats above a slope.
 */
import { getHighwayBiomeAtDistanceInto, createBiomeResult } from './roadSpline.js';
import { ridgedTerrainHeight } from './terrainMath.js';

export const CLEARANCE_BANDS = Object.freeze({
  roadHalfWidth: 19.0,         // [0 .. 19.0] drivable 4-lane asphalt ONLY
  curbOuter: 19.55,            // [19.0 .. 19.55] curb & drainage edge
  guardrailX: 19.62,           // W-beam steel guardrail line
  lampMinDist: 20.6,           // [20.6 .. 22.8] street lamps / signs / mile markers
  lampMaxDist: 22.8,
  skirtOuterDist: 26.5,        // [19.55 .. 26.5] gravel-to-grass transition skirt
  treeMinOffsetFromRoad: 6.2,  // distFromRoad >= 6.2m past shoulder edge (25.55m from centerline)
  riverBankBuffer: 12.0,       // trees/chalets/turbines keep >= 12m clear of water edge
  turbineMinDist: 78.0,        // wind turbines stay well off shoulder & river
  chaletMaxSlopeDiff: 4.0,     // max footprint corner elevation delta (meters)
  foundationDepth: 5.5,        // retaining stone/concrete foundation depth below hMin
});

const _bpBiome = createBiomeResult();

/** Exact terrain height relative to road deck Y at lateral distance `distFromRoad` from shoulder. */
export function getTerrainHeight(distFromRoad, s, sideSign = 1) {
  return ridgedTerrainHeight(distFromRoad, s, sideSign);
}

/** Finite-difference terrain surface normal (outward pointing). */
export function getTerrainNormal(distFromRoad, s, sideSign = 1, eps = 3.0) {
  const hL = ridgedTerrainHeight(Math.max(0.5, distFromRoad - eps), s, sideSign);
  const hR = ridgedTerrainHeight(distFromRoad + eps, s, sideSign);
  const hB = ridgedTerrainHeight(distFromRoad, s - eps, sideSign);
  const hF = ridgedTerrainHeight(distFromRoad, s + eps, sideSign);
  const dx = (hR - hL) / (2 * eps) * sideSign;
  const dz = (hF - hB) / (2 * eps);
  const len = Math.hypot(dx, 1, dz) || 1;
  return { x: -dx / len, y: 1 / len, z: -dz / len };
}

/** River bounds at world distance `s`. */
export function getRiverBounds(s, out = _bpBiome) {
  const b = getHighwayBiomeAtDistanceInto(out, s);
  return {
    presence: b.riverPresence,
    centerX: b.riverCenterOffset,
    halfWidth: b.riverHalfWidth,
    sideSign: Math.sign(b.riverCenterOffset),
  };
}

/** True if signed lateral offset `lx` (from road centerline) clears the river + buffer. */
export function isClearOfRiver(lx, s, extraBuffer = CLEARANCE_BANDS.riverBankBuffer) {
  const b = getHighwayBiomeAtDistanceInto(_bpBiome, s);
  if (b.riverPresence <= 0.15) return true;
  if (Math.sign(b.riverCenterOffset) !== Math.sign(lx)) return true;
  return Math.abs(lx - b.riverCenterOffset) >= b.riverHalfWidth * 1.15 + extraBuffer;
}

/** True if tree/shrub at `distFromRoad`, `s`, `sideSign` respects all clearance bands. */
export function isTreePlacementValid(distFromRoad, s, sideSign, radiusPad = 0) {
  if (distFromRoad < CLEARANCE_BANDS.treeMinOffsetFromRoad + radiusPad) return false;
  const b = getHighwayBiomeAtDistanceInto(_bpBiome, s);
  if (b.viaductWeight > 0.42 && distFromRoad < 34) return false;
  const lx = sideSign * (CLEARANCE_BANDS.curbOuter + distFromRoad);
  if (!isClearOfRiver(lx, s, CLEARANCE_BANDS.riverBankBuffer + radiusPad)) return false;
  return true;
}

/** Sample 4-corner footprint heights + slope spread for buildings, chalets, pylons & turbines. */
export function sampleFootprint(distFromRoad, s, sideSign, halfX = 6, halfS = 10) {
  const hC = ridgedTerrainHeight(distFromRoad, s, sideSign);
  const hL = ridgedTerrainHeight(Math.max(3, distFromRoad - halfX), s, sideSign);
  const hR = ridgedTerrainHeight(distFromRoad + halfX, s, sideSign);
  const hF = ridgedTerrainHeight(distFromRoad, s + halfS, sideSign);
  const hB = ridgedTerrainHeight(distFromRoad, s - halfS, sideSign);
  const hMin = Math.min(hC, hL, hR, hF, hB);
  const hMax = Math.max(hC, hL, hR, hF, hB);
  return { hC, hMin, hMax, slopeDiff: hMax - hMin };
}

/** Embedded Y position sinking base firmly into the slope (never floating!). */
export function getEmbeddedY(distFromRoad, s, sideSign, sinkDepth = 0.55) {
  const fp = sampleFootprint(distFromRoad, s, sideSign, 2.5, 4.0);
  return fp.hMin - sinkDepth;
}

export function isStructurePlacementValid(distFromRoad, s, sideSign, halfX = 8, halfS = 14, maxSlopeDiff = CLEARANCE_BANDS.chaletMaxSlopeDiff) {
  if (distFromRoad < 12.0) return { ok: false, fp: null };
  const b = getHighwayBiomeAtDistanceInto(_bpBiome, s);
  if (b.canyonWeight > 0.45) return { ok: false, fp: null };
  const lx = sideSign * (CLEARANCE_BANDS.curbOuter + distFromRoad);
  if (!isClearOfRiver(lx, s, CLEARANCE_BANDS.riverBankBuffer + halfX * 0.5)) return { ok: false, fp: null };
  const fp = sampleFootprint(distFromRoad, s, sideSign, halfX, halfS);
  if (fp.hMin < -2.0 || fp.slopeDiff > maxSlopeDiff) return { ok: false, fp };
  return { ok: true, fp };
}
