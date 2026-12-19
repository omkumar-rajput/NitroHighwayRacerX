/**
 * Load-shedding quality governor.
 *
 * The renderer already adapts pixel ratio a little (an EMA nudge inside
 * reportFrameTime); this governor replaces that ad-hoc logic with a
 * principled ladder + hysteresis controller:
 *
 * LADDER (what sheds, in order — derived from src/config/graphics.js):
 * quality is shed in the cheapest-to-notice order. Within the current
 * preset tier, pixel ratio steps down first (1 → 0.88 → 0.78 → the
 * preset's own minAdaptiveRatio floor) because it costs no features.
 * Only in AUTO mode, once the floor is reached and overload persists,
 * does the governor step the preset TIER itself down (EXTREME → ULTRA →
 * HIGH → MEDIUM → LOW), which is where the expensive features live in
 * the preset table (shadow map size, SMAA, bloom, draw distance,
 * foliage/traffic ratios). At a lower tier the ladder restarts at a
 * reduced pixel-ratio scale so quality keeps moving monotonically down.
 *
 * MANUAL MODE: if the player picked a preset themselves, the governor
 * works WITHIN that preset only — the ladder contains just that tier's
 * pixel-ratio rungs. It never changes the player's preset, silently or
 * otherwise. AUTO is the default mode for players who never picked one.
 *
 * HYSTERESIS (no oscillation):
 * - Step DOWN only when the frame-time EMA stays above
 *   target × downRatio (1.15) continuously for downSustainMs (1200 ms).
 * - Step UP only when the EMA stays below target × upRatio (0.78)
 *   continuously for upDwellMs (5000 ms) — recovery must prove itself
 *   four times longer than overload.
 * - A cooldown (2500 ms) after every change blocks any further change.
 * - The target is the START preset's targetFps, fixed when the governor
 *   is (re)created — stepping down to a tier with a lower targetFps
 *   never relaxes the goalposts, which is what would cause flapping.
 *
 * Pure and deterministic: feed it (frameMs, dtMs) pairs, read events
 * from observe() and the full state from getState().
 */

export const GOVERNOR_MODES = { AUTO: 'auto', MANUAL: 'manual' };

export const GOVERNOR_DEFAULTS = {
  downRatio: 1.15,
  upRatio: 0.78,
  downSustainMs: 1200,
  upDwellMs: 5000,
  cooldownMs: 2500,
  emaAlpha: 0.08,
};

// Pixel-ratio scales shed within a tier before the tier itself drops.
const TIER_ENTRY_SCALES = [1, 0.88, 0.78];
const LOWER_TIER_SCALES = [0.88];

/**
 * Build the rung ladder for a starting preset.
 * @param {string[]} tierOrder preset ids ordered best → worst (e.g. ['EXTREME', …, 'LOW']); the ladder starts at startPresetId and sheds toward the end of the list
 * @param {object} presets GRAPHICS_PRESETS map
 * @param {string} startPresetId where the ladder starts
 * @param {'auto'|'manual'} mode manual = pixel-ratio rungs of the start tier only
 * @returns {{presetId: string, prScale: number}[]} rung 0 = full quality
 */
export function buildGovernorLadder(tierOrder, presets, startPresetId, mode) {
  const startIdx = tierOrder.indexOf(startPresetId);
  if (startIdx < 0) throw new Error(`unknown preset: ${startPresetId}`);
  const tiers = mode === GOVERNOR_MODES.MANUAL ? [startPresetId] : tierOrder.slice(startIdx);
  const rungs = [];
  tiers.forEach((presetId, tierIdx) => {
    const floor = presets[presetId]?.minAdaptiveRatio ?? 0.72;
    const scales = tierIdx === 0 ? [...TIER_ENTRY_SCALES, floor] : [...LOWER_TIER_SCALES, floor];
    for (const s of scales) {
      const prScale = Math.max(floor, s);
      const prev = rungs[rungs.length - 1];
      if (prev && prev.presetId === presetId && prev.prScale === prScale) continue;
      rungs.push({ presetId, prScale });
    }
  });
  return rungs;
}

export function createQualityGovernor({
  ladder,
  targetFps = 60,
  mode = GOVERNOR_MODES.AUTO,
  ...overrides
} = {}) {
  if (!Array.isArray(ladder) || ladder.length === 0) throw new Error('governor needs a ladder');
  const cfg = { ...GOVERNOR_DEFAULTS, ...overrides };
  const targetMs = 1000 / Math.max(30, targetFps);

  let rungIndex = 0;
  let emaMs = targetMs;
  let overMs = 0;
  let underMs = 0;
  let sinceChangeMs = Number.POSITIVE_INFINITY;
  let changes = 0;
  let lastEvent = null;

  function applyChange(nextIndex, reason, nowEma) {
    rungIndex = nextIndex;
    changes += 1;
    overMs = 0;
    underMs = 0;
    sinceChangeMs = 0;
    lastEvent = { rungIndex, reason, emaMs: +nowEma.toFixed(2), ...ladder[rungIndex] };
    return { ...lastEvent };
  }

  return {
    /**
     * Observe one rendered frame.
     * @returns {null|{rungIndex:number, reason:string, presetId:string, prScale:number}}
     *          a change event when the governor sheds/restores a rung.
     */
    observe(frameMs, dtMs) {
      if (!(frameMs > 0) || !(dtMs > 0)) return null;
      emaMs = emaMs * (1 - cfg.emaAlpha) + frameMs * cfg.emaAlpha;
      sinceChangeMs += dtMs;

      if (emaMs > targetMs * cfg.downRatio) {
        overMs += dtMs;
        underMs = 0;
      } else if (emaMs < targetMs * cfg.upRatio) {
        underMs += dtMs;
        overMs = 0;
      } else {
        overMs = 0;
        underMs = 0;
      }

      if (sinceChangeMs < cfg.cooldownMs) return null;

      if (overMs >= cfg.downSustainMs && rungIndex < ladder.length - 1) {
        return applyChange(rungIndex + 1, 'shed', emaMs);
      }
      if (underMs >= cfg.upDwellMs && rungIndex > 0) {
        return applyChange(rungIndex - 1, 'restore', emaMs);
      }
      return null;
    },

    getState() {
      return {
        mode,
        rungIndex,
        rungCount: ladder.length,
        current: { ...ladder[rungIndex] },
        emaMs: +emaMs.toFixed(2),
        targetMs: +targetMs.toFixed(2),
        overMs: Math.round(overMs),
        underMs: Math.round(underMs),
        changes,
        lastEvent,
      };
    },
  };
}
