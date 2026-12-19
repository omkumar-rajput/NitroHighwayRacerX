import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createFixedStepClock,
  FIXED_STEP_HZ,
  FIXED_STEP_SEC,
  FIXED_MAX_STEPS,
} from '../src/core/fixedStep.js';

test('clock constants: 60 Hz step matches the game tuning base (step = dt * 60)', () => {
  assert.equal(FIXED_STEP_HZ, 60);
  assert.equal(FIXED_STEP_SEC, 1 / 60);
  assert.ok(FIXED_MAX_STEPS >= 3);
});

test('advance: a 1/60 frame yields exactly one step, a 1/30 frame two', () => {
  const clock = createFixedStepClock();
  assert.equal(clock.advance(1 / 60), 1);
  assert.equal(clock.advance(1 / 30), 2);
  assert.equal(clock.advance(1 / 120), 0);
  assert.equal(clock.advance(1 / 120), 1);
});

test('advance: non-positive frame times yield no steps', () => {
  const clock = createFixedStepClock();
  assert.equal(clock.advance(0), 0);
  assert.equal(clock.advance(-0.5), 0);
  assert.equal(clock.advance(NaN), 0);
});

test('advance: spiral-of-death clamp caps steps and discards the debt', () => {
  const clock = createFixedStepClock({ maxSteps: 5 });
  const steps = clock.advance(10); // a 10-second hitch must not simulate 600 steps
  assert.equal(steps, 5);
  const st = clock.getState();
  assert.ok(st.droppedSec > 9.8, `dropped ${st.droppedSec}`);
  assert.equal(st.pendingSec, 0);
  // …and the next normal frame behaves normally again.
  assert.equal(clock.advance(1 / 60), 1);
});

test('reset clears accumulator and counters', () => {
  const clock = createFixedStepClock();
  clock.advance(1 / 30);
  clock.advance(0.02);
  clock.reset();
  const st = clock.getState();
  assert.equal(st.totalSteps, 0);
  assert.equal(st.pendingSec, 0);
  assert.equal(clock.advance(1 / 60), 1);
});

/**
 * Determinism harness: a miniature of the game's own per-step motion
 * integration (accelerate toward a cap, advance distance, decay a timer —
 * the same shapes main.js applies with step = dt * 60, here step = 1 at
 * the fixed rate). If the fixed-step clock is correct, ANY frame slicing
 * covering the same total time must execute the same number of steps and
 * produce bit-identical final state.
 */
function runSlicedSimulation(frameDurations) {
  const clock = createFixedStepClock();
  const sim = { speed: 0, distance: 0, score: 0, timer: 3 };
  const stepOnce = () => {
    const step = 1; // FIXED_STEP_SEC * 60 — the game's per-step unit
    if (sim.timer > 0) sim.timer = Math.max(0, sim.timer - FIXED_STEP_SEC);
    sim.speed += 0.011 * step * (sim.speed < 2.4 ? 1 : 0.2);
    if (sim.speed > 3.1) sim.speed = 3.1;
    sim.distance += sim.speed * 0.000545 * step;
    sim.score += sim.speed * 6.5 * step;
  };
  let frames = 0;
  for (const dt of frameDurations) {
    frames += 1;
    const n = clock.advance(dt);
    for (let i = 0; i < n; i++) stepOnce();
  }
  return { sim, steps: clock.getState().totalSteps, frames };
}

const repeat = (dt, count) => Array.from({ length: count }, () => dt);
// Irregular slicing: a repeating pattern summing to exactly 0.05 s.
const irregular = Array.from({ length: 200 }, () => [0.007, 0.021, 0.013, 0.009]).flat();

test('determinism: 30 / 60 / 120 fps and irregular slicings of 10 s are identical', () => {
  const total = 10; // seconds
  const runs = [
    runSlicedSimulation(repeat(1 / 30, total * 30)),
    runSlicedSimulation(repeat(1 / 60, total * 60)),
    runSlicedSimulation(repeat(1 / 120, total * 120)),
    runSlicedSimulation(irregular),
  ];
  for (const run of runs) {
    assert.equal(run.steps, total * FIXED_STEP_HZ, `steps ${run.steps}`);
  }
  const [reference, ...others] = runs;
  for (const run of others) {
    assert.deepEqual(run.sim, reference.sim);
  }
});

test('determinism: a dropped-time hitch is the only divergence, and it is accounted', () => {
  const clock = createFixedStepClock();
  clock.advance(1 / 60);
  clock.advance(5); // tab-switch class hitch: clamped, debt dropped
  const st = clock.getState();
  assert.equal(st.totalSteps, 1 + FIXED_MAX_STEPS);
  assert.ok(st.droppedSec > 4.8);
});
