import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  LAUNCH_BASE_VELOCITY,
  MEGA_BASE_VELOCITY,
  FALL_GRAVITY_MULT,
  TAKEOFF_DUST_COUNT,
  speedFactor,
  slopeGain,
  launchVelocity,
  gravityScale,
  predictAirTime,
  flightForwardRef,
  flightPitchTarget,
  rampLoadProgress,
  suspensionRebound,
  landingDustCount,
} from '../src/game/rampFeel.js';

const GRAVITY = 26.0; // main.js GRAVITY
const LAUNCH_SLOPE = Math.atan2(3.0, 16); // launch ramp geometry
const MEGA_SLOPE = Math.atan2(7.8, 34); // mega ramp geometry
// Typical exit heights: rear-axle surface height at the lip.
const LAUNCH_EXIT_H = 2.7;
const MEGA_EXIT_H = 7.0;

// The pre-pack model: flat launch constants under uniform gravity.
function oldLaunchVelocity(kind, speed) {
  return (kind === 'mega' ? 20.5 : 12.2) * Math.max(0.48, Math.min(1.15, speed));
}
function oldAirTime(velY0, exitHeight) {
  return (velY0 + Math.sqrt(velY0 * velY0 + 2 * GRAVITY * exitHeight)) / GRAVITY;
}

// Semi-implicit Euler with the game's split gravity, mirroring main.js.
function simulatedAirTime(velY0, exitHeight, dt) {
  let velY = velY0;
  let relY = exitHeight;
  let t = 0;
  while (t < 10) {
    velY -= GRAVITY * gravityScale(velY) * dt;
    relY += velY * dt;
    t += dt;
    if (relY <= 0) return t;
  }
  throw new Error('never landed');
}

test('speedFactor preserves the old launch clamp', () => {
  assert.equal(speedFactor(0), 0.48);
  assert.equal(speedFactor(0.3), 0.48);
  assert.equal(speedFactor(0.8), 0.8);
  assert.equal(speedFactor(1.0), 1.0);
  assert.equal(speedFactor(1.15), 1.15);
  assert.equal(speedFactor(2.5), 1.15);
});

test('slopeGain is 1.0 at each ramp design slope', () => {
  assert.ok(Math.abs(slopeGain(LAUNCH_SLOPE, 'launch') - 1) < 1e-12);
  assert.ok(Math.abs(slopeGain(MEGA_SLOPE, 'mega') - 1) < 1e-12);
});

test('slopeGain rewards steeper ramps and clamps outliers', () => {
  assert.ok(slopeGain(LAUNCH_SLOPE * 1.2, 'launch') > 1);
  assert.ok(slopeGain(LAUNCH_SLOPE * 0.9, 'launch') < 1);
  assert.equal(slopeGain(Math.PI / 3, 'launch'), 1.3);
  assert.equal(slopeGain(0.01, 'launch'), 0.8);
});

test('launchVelocity hits the retuned bases at design slope, speedFactor 1', () => {
  assert.ok(Math.abs(launchVelocity('launch', LAUNCH_SLOPE, 1.0) - LAUNCH_BASE_VELOCITY) < 1e-9);
  assert.ok(Math.abs(launchVelocity('mega', MEGA_SLOPE, 1.0) - MEGA_BASE_VELOCITY) < 1e-9);
});

test('launchVelocity grows with exit speed and slope; mega stays bigger', () => {
  const slow = launchVelocity('launch', LAUNCH_SLOPE, 0.5);
  const fast = launchVelocity('launch', LAUNCH_SLOPE, 1.1);
  assert.ok(fast > slow);
  const shallow = launchVelocity('launch', LAUNCH_SLOPE * 0.9, 1.0);
  const steep = launchVelocity('launch', LAUNCH_SLOPE * 1.1, 1.0);
  assert.ok(steep > shallow);
  for (const speed of [0.48, 0.8, 1.0, 1.15]) {
    assert.ok(
      launchVelocity('mega', MEGA_SLOPE, speed) > launchVelocity('launch', LAUNCH_SLOPE, speed),
      `mega > launch at speed ${speed}`
    );
  }
});

test('gravityScale is 1 while rising, heavier while falling', () => {
  assert.equal(gravityScale(5), 1);
  assert.equal(gravityScale(0), 1);
  assert.equal(gravityScale(-0.01), FALL_GRAVITY_MULT);
  assert.equal(gravityScale(-20), FALL_GRAVITY_MULT);
  assert.ok(FALL_GRAVITY_MULT > 1);
});

test('air-time economy: new arcs match the old flat-gravity arcs at speedFactor 1', () => {
  const cases = [
    ['launch', LAUNCH_SLOPE, LAUNCH_EXIT_H],
    ['mega', MEGA_SLOPE, MEGA_EXIT_H],
  ];
  for (const [kind, slope, exitH] of cases) {
    const before = oldAirTime(oldLaunchVelocity(kind, 1.0), exitH);
    const after = predictAirTime(launchVelocity(kind, slope, 1.0), exitH, GRAVITY);
    const drift = Math.abs(after - before) / before;
    assert.ok(drift < 0.01, `${kind}: before ${before.toFixed(3)}s after ${after.toFixed(3)}s`);
  }
});

test('air-time economy: ballpark holds across the speedFactor range', () => {
  const cases = [
    ['launch', LAUNCH_SLOPE, LAUNCH_EXIT_H],
    ['mega', MEGA_SLOPE, MEGA_EXIT_H],
  ];
  for (const [kind, slope, exitH] of cases) {
    for (const speed of [0.48, 1.15]) {
      const before = oldAirTime(oldLaunchVelocity(kind, speed), exitH);
      const after = predictAirTime(launchVelocity(kind, slope, speed), exitH, GRAVITY);
      const drift = Math.abs(after - before) / before;
      assert.ok(drift < 0.06, `${kind} @${speed}: before ${before.toFixed(3)}s after ${after.toFixed(3)}s`);
    }
  }
});

test('numeric integration of the split-gravity arc matches predictAirTime', () => {
  const cases = [
    ['launch', LAUNCH_SLOPE, LAUNCH_EXIT_H],
    ['mega', MEGA_SLOPE, MEGA_EXIT_H],
  ];
  for (const [kind, slope, exitH] of cases) {
    const v0 = launchVelocity(kind, slope, 1.0);
    const analytic = predictAirTime(v0, exitH, GRAVITY);
    const simulated = simulatedAirTime(v0, exitH, 1 / 240);
    assert.ok(
      Math.abs(simulated - analytic) / analytic < 0.02,
      `${kind}: analytic ${analytic.toFixed(3)}s simulated ${simulated.toFixed(3)}s`
    );
  }
});

test('flight pitch starts at the ramp slope, levels at apex, drops on descent', () => {
  for (const [kind, slope] of [['launch', LAUNCH_SLOPE], ['mega', MEGA_SLOPE]]) {
    const v0 = launchVelocity(kind, slope, 1.0);
    const ref = flightForwardRef(v0, slope);
    assert.ok(ref > 0);
    // At the launch instant the target is exactly the ramp slope.
    assert.ok(Math.abs(flightPitchTarget(v0, ref) - slope) < 1e-9, `${kind} launch pitch`);
    // Apex: level. Descent: nose down, deepening as fall speed grows.
    assert.equal(flightPitchTarget(0, ref), 0);
    assert.ok(flightPitchTarget(-5, ref) < 0);
    assert.ok(flightPitchTarget(-20, ref) < flightPitchTarget(-5, ref));
  }
});

test('flight pitch falls back to the old cosmetic mapping without a ramp arc', () => {
  assert.equal(flightForwardRef(10, 0), 0);
  assert.equal(flightForwardRef(10, 0.005), 0);
  assert.equal(flightPitchTarget(10, 0), 0.25);
  assert.equal(flightPitchTarget(-30, 0), -0.35);
  assert.equal(flightPitchTarget(30, 0), 0.45);
});

test('rampLoadProgress tracks climb progress and clamps', () => {
  assert.equal(rampLoadProgress(0, 3.0), 0);
  assert.equal(rampLoadProgress(1.5, 3.0), 0.5);
  assert.equal(rampLoadProgress(3.0, 3.0), 1);
  assert.equal(rampLoadProgress(9.0, 3.0), 1);
  assert.equal(rampLoadProgress(1.0, 0), 0);
});

test('suspensionRebound scales with load and clamps', () => {
  assert.equal(suspensionRebound(0), 0);
  assert.ok(Math.abs(suspensionRebound(1) - 1.15) < 1e-12);
  assert.ok(Math.abs(suspensionRebound(0.5) - 0.575) < 1e-12);
  assert.equal(suspensionRebound(2), suspensionRebound(1));
});

test('landingDustCount is zero for soft touchdowns, scales with impact, caps', () => {
  assert.equal(landingDustCount(0), 0);
  assert.equal(landingDustCount(2.5), 0);
  assert.ok(landingDustCount(2.6) >= 8);
  assert.ok(landingDustCount(15) > landingDustCount(5));
  assert.equal(landingDustCount(60), 26);
  assert.ok(TAKEOFF_DUST_COUNT > 0);
});
