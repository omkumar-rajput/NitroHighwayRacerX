/**
 * Pure zero-dependency deterministic terrain elevation math shared by:
 * - src/assets/terrainAsset.js (mesh vertices)
 * - src/core/worldPlacement.js (authoritative grounding & clearance contract)
 * - node --test unit tests (zero Three.js dependency!)
 */
import { getHighwayBiomeAtDistanceInto, createBiomeResult } from './roadSpline.js';

const _heightBiome = createBiomeResult();

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Multi-octave ridged geological elevation function with continuous 6-biome modulation
 * (Mountain Peaks, Carved Parallel Riverbank/Riverbed, Timberland Forest, Red-Rock Canyon,
 * Grand Valley, and Elevated Skyline Viaduct) — zero per-frame allocations!
 */
export function ridgedTerrainHeight(distFromRoad, s, sideSign = 1) {
  if (distFromRoad <= 2.2) return -0.18;

  const b = getHighwayBiomeAtDistanceInto(_heightBiome, s);
  const viaductDrop = b.viaductWeight;
  const valleyOpen = b.valleyWeight;
  const canyonSteep = b.canyonWeight;

  const worldAbsOffset = 19.35 + distFromRoad;
  const xFromCenter = sideSign * worldAbsOffset;

  let baseH;
  if (distFromRoad < 9.5) {
    const t = (distFromRoad - 2.2) / 7.3;
    const swale = -0.35 * Math.sin(t * Math.PI);
    const noise = Math.sin(s * 0.019 + sideSign) * 0.14;
    const viadShoulder = -t * 14.5 * viaductDrop;
    baseH = swale + noise * t + viadShoulder;
  } else {
    const d = distFromRoad - 9.5;
    const asymPhase = sideSign > 0 ? 1.85 : -1.15;

    const foothill =
      (Math.sin(s * 0.0029 + asymPhase) * 0.5 + 0.5) *
      (Math.cos(d * 0.011 + s * 0.0012) * 0.45 + 0.55) *
      Math.min(1, d / 48) *
      26;

    const ridgeRawA = 1.0 - Math.abs(Math.sin(s * 0.0019 + d * 0.0038 + asymPhase * 0.8));
    const ridgeRawB = 1.0 - Math.abs(Math.sin(s * 0.0041 - d * 0.0052 + sideSign * 2.1));
    const ridgeFactor = Math.pow(ridgeRawA, 1.85) * 0.68 + Math.pow(ridgeRawB, 2.2) * 0.32;

    const spur =
      Math.sin(s * 0.012 + d * 0.026 + sideSign * 1.4) *
      Math.cos(s * 0.0085 - d * 0.019) *
      Math.min(1, d / 26) *
      14;

    const terrace = Math.sin(d * 0.085 + s * 0.022) * 2.1 * Math.min(1, d / 16);

    const distGain = Math.pow(Math.min(d, 1080) / 1080, 1.08);
    const valleyAtten = 1.0 - valleyOpen * Math.max(0, 1 - d / 210) * 0.78;
    const canyonWall = canyonSteep * (1.0 - Math.exp(-d / 28)) * (46 + distGain * 110);
    const farHorizonSil = Math.max(0, d - 160) * 0.15 * (0.55 + 0.45 * Math.sin(s * 0.0014 + sideSign * 2.1));
    const mountainMass = (ridgeFactor * (32 + distGain * 390) + foothill + spur + terrace + farHorizonSil) * valleyAtten;
    const viaductValleyFloor = -14.8 * viaductDrop * Math.exp(-d / 85);

    baseH = Math.max(-16.0, mountainMass + canyonWall + viaductValleyFloor - 0.8);
  }

  if (b.riverPresence > 0.02 && Math.sign(b.riverCenterOffset) === sideSign) {
    const absRiverCenter = Math.abs(b.riverCenterOffset);
    const distFromRiver = Math.abs(xFromCenter - b.riverCenterOffset);
    const chHalf = b.riverHalfWidth;
    const bankOuter = chHalf + 20.0;
    if (worldAbsOffset < absRiverCenter - chHalf) {
      const shoulderToRiverT = Math.max(0, Math.min(1, distFromRoad / Math.max(4.0, absRiverCenter - chHalf - 19.35)));
      const slopeTarget = -0.35 - shoulderToRiverT * 2.35;
      baseH = lerp(baseH, slopeTarget, b.riverPresence * 0.96);
    }
    if (distFromRiver < bankOuter) {
      const bankT = Math.max(0, Math.min(1, (bankOuter - distFromRiver) / 20.0));
      const smoothBank = bankT * bankT * (3 - 2 * bankT);
      const bedDepth = distFromRiver < chHalf ? -6.2 : -2.45 * smoothBank;
      baseH = lerp(baseH, bedDepth, b.riverPresence * smoothBank);
    }
  }

  return baseH;
}
