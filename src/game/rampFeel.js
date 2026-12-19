/**
 * Ramp-jump feel math: slope-derived launch velocity, a weightier
 * falling arc, trajectory-following flight pitch, suspension load-up
 * and landing-dust sizing.
 *
 * Extracted from main.js so the tuning can be unit-tested without
 * booting the game. Before this module, a launch set a flat vertical
 * velocity (12.2 launch / 20.5 mega, scaled only by car speed) that
 * ignored the ramp's slope entirely, and the in-air pitch was a
 * cosmetic function of vertical velocity alone.
 *
 * Air-time budget: the air-time score bonus (airTime x 1400) is tuned
 * around the old flat-gravity arcs, so the base velocities below are
 * raised to compensate for the heavier falling gravity — total air
 * time at the design slopes and speedFactor 1.0 stays within ~0.1%
 * of the old arcs (launch ~1.12 s, mega ~1.87 s; see
 * test/ramp-feel.test.js for the before/after comparison).
 */

// Vertical launch velocity at each ramp's design slope, speedFactor 1.0.
// (Old flat constants were 12.2 / 20.5 under uniform gravity 26.)
export const LAUNCH_BASE_VELOCITY = 14.0;
export const MEGA_BASE_VELOCITY = 23.4;

// Gravity scale applied once the car is descending (velY < 0), so the
// arc peaks sharply and the car drops with weight instead of floating.
export const FALL_GRAVITY_MULT = 1.45;

const DESIGN_SLOPE = {
  launch: Math.atan2(3.0, 16), // launch ramp: 3.0 m rise over 16 m
  mega: Math.atan2(7.8, 34), // mega ramp: 7.8 m rise over 34 m
};

const BASE_VELOCITY = {
  launch: LAUNCH_BASE_VELOCITY,
  mega: MEGA_BASE_VELOCITY,
};

export const AIR_PITCH_MIN = -0.5;
export const AIR_PITCH_MAX = 0.6;

// Dust puffs spawned at the lip on takeoff (landing count is impact-scaled).
export const TAKEOFF_DUST_COUNT = 8;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Exit-speed factor, preserving the old launch clamp exactly. */
export function speedFactor(speed) {
  return clamp(speed, 0.48, 1.15);
}

/**
 * How much a ramp's actual slope amplifies (or softens) a launch
 * relative to that ramp kind's design slope. 1.0 at the shipped
 * geometry; a steeper-than-design ramp launches harder.
 */
export function slopeGain(slopeAngle, kind) {
  const design = DESIGN_SLOPE[kind] ?? DESIGN_SLOPE.launch;
  return clamp(Math.sin(slopeAngle) / Math.sin(design), 0.8, 1.3);
}

/**
 * Vertical launch velocity derived from the ramp's slope angle and
 * the car's exit speed. Steeper ramp or faster exit = bigger launch;
 * mega ramps stay bigger than launch ramps at any speed.
 */
export function launchVelocity(kind, slopeAngle, speed) {
  const base = BASE_VELOCITY[kind] ?? BASE_VELOCITY.launch;
  return base * speedFactor(speed) * slopeGain(slopeAngle, kind);
}

/** Gravity scale for the current vertical velocity (heavier descent). */
export function gravityScale(velY) {
  return velY < 0 ? FALL_GRAVITY_MULT : 1;
}

/**
 * Analytic air time from `exitHeight` back to ground level under the
 * split-gravity model: rise at `gravity`, fall at `gravity * fallMult`.
 */
export function predictAirTime(velY0, exitHeight, gravity, fallMult = FALL_GRAVITY_MULT) {
  const riseTime = velY0 / gravity;
  const apexHeight = exitHeight + (velY0 * velY0) / (2 * gravity);
  const fallTime = Math.sqrt((2 * apexHeight) / (gravity * fallMult));
  return riseTime + fallTime;
}

/**
 * Forward-speed reference for the flight-pitch arc, chosen so the
 * pitch target at the launch instant equals the ramp slope exactly:
 * atan2(velY0, velY0 / tan(slope)) = slope. Returns 0 when the slope
 * is too flat to define an arc (caller falls back to level flight).
 */
export function flightForwardRef(velY0, slopeAngle) {
  const tan = Math.tan(slopeAngle);
  if (!(tan > 0.02) || !(velY0 > 0)) return 0;
  return velY0 / tan;
}

/**
 * In-air pitch target: follows the velocity arc — pitched up at the
 * ramp slope on exit, levelling at the apex, nose dropping as the
 * descent steepens. With no valid forward reference (non-ramp
 * airborne), falls back to the old cosmetic velY mapping.
 */
export function flightPitchTarget(velY, forwardRef) {
  if (!(forwardRef > 0)) {
    return clamp(velY * 0.025, -0.35, 0.45);
  }
  return clamp(Math.atan2(velY, forwardRef), AIR_PITCH_MIN, AIR_PITCH_MAX);
}

/** How far up a ramp the car has climbed, 0..1 (suspension load-up). */
export function rampLoadProgress(groundHeight, rampHeight) {
  if (!(rampHeight > 0)) return 0;
  return clamp(groundHeight / rampHeight, 0, 1);
}

/** Suspension rebound velocity released at the lip, scaled by load-up. */
export function suspensionRebound(loadProgress) {
  return 1.15 * clamp(loadProgress, 0, 1);
}

/**
 * Landing dust count, scaled by impact. 0 at or below the old
 * landing-effects threshold (impact 2.5), so soft touchdowns stay clean.
 */
export function landingDustCount(impact) {
  if (!(impact > 2.5)) return 0;
  return clamp(Math.round(4 + impact * 0.55), 8, 26);
}
