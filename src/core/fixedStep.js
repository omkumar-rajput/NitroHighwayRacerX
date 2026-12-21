/**
 * Fixed-timestep simulation clock.
 *
 * The game's tuning constants are all expressed in "per 1/60s frame" units
 * (the main loop historically computed `step = dt * 60` and multiplied
 * accelerations, drag, timers, etc. by it). Running the simulation at a
 * fixed 60 Hz therefore reproduces the existing tuning EXACTLY at the
 * reference rate, while making the simulated outcome independent of the
 * display's frame rate: a 120 Hz screen steps every other vsync, a 30 Hz
 * screen steps twice per frame, and both cover the same simulated time
 * with the same sequence of step sizes.
 *
 * Why not 120 Hz? Halving the step would change the integration of every
 * non-linear term in the physics (per-step lerps, threshold timers,
 * per-call random spawns) and silently re-tune the game — a balance
 * change, which this step explicitly is not. The ramp-feel module's own
 * numeric validation used a high rate for ITS pure functions, but the
 * main-loop tuning base is 60.
 *
 * The accumulator clamps the number of steps per frame (spiral-of-death
 * protection): if a frame arrives so late that more than `maxSteps` steps
 * are owed, the excess time is DISCARDED (counted in `droppedSec`) rather
 * than simulated — the game slows down for that frame instead of
 * entering a catch-up loop that makes the next frame later still.
 *
 * No render interpolation: at the 60 Hz step rate, a high-refresh display
 * simply re-renders the latest state on the in-between vsync (visually
 * identical to running on a 60 Hz display). Interpolation would require
 * keeping previous/current copies of every simulated transform in the
 * main loop's monolith — invasive, and pointless at this step rate.
 */

export const FIXED_STEP_HZ = 60;
export const FIXED_STEP_SEC = 1 / FIXED_STEP_HZ;
export const FIXED_MAX_STEPS = 5;

// Tolerance so that frame slicings whose durations sum to the same total
// (1/30, 1/60, 1/120, irregular) yield the exact same step count despite
// binary floating-point accumulation error (~1e-13 over test horizons).
const EPS = 1e-9;

export function createFixedStepClock({ stepHz = FIXED_STEP_HZ, maxSteps = FIXED_MAX_STEPS } = {}) {
  const stepSec = 1 / stepHz;
  let accumulator = 0;
  let totalSteps = 0;
  let droppedSec = 0;

  return {
    stepSec,
    stepHz,
    maxSteps,

    /**
     * Feed one rendered frame's duration; returns how many fixed steps
     * the simulation must run for this frame (0..maxSteps).
     */
    advance(frameDtSec) {
      if (!(frameDtSec > 0)) return 0;
      accumulator += frameDtSec;
      let steps = 0;
      while (accumulator + EPS >= stepSec && steps < maxSteps) {
        accumulator -= stepSec;
        steps += 1;
      }
      if (steps === maxSteps && accumulator + EPS >= stepSec) {
        // Spiral-of-death clamp: drop the un-payable time debt.
        droppedSec += accumulator;
        accumulator = 0;
      }
      if (accumulator < 0 && accumulator > -EPS) accumulator = 0;
      totalSteps += steps;
      return steps;
    },

    reset() {
      accumulator = 0;
      totalSteps = 0;
      droppedSec = 0;
    },

    getState() {
      return {
        stepHz,
        maxSteps,
        totalSteps,
        simTimeSec: +(totalSteps * stepSec).toFixed(4),
        pendingSec: +accumulator.toFixed(5),
        droppedSec: +droppedSec.toFixed(4),
      };
    },
  };
}
