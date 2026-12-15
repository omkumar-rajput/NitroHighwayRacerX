import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  evaluateRoadAtDistance,
  getRoadFrame,
  getHighwayBiomeAtDistance,
} from '../src/core/roadSpline.js';

test('getRoadFrame(s, 0) equals evaluateRoadAtDistance(s)', () => {
  for (const s of [0, 123.4, 5000, 54321.9]) {
    assert.deepEqual(getRoadFrame(s, 0), evaluateRoadAtDistance(s));
  }
});

test('getRoadFrame shifts along the spline by z', () => {
  assert.deepEqual(getRoadFrame(1000, 250), evaluateRoadAtDistance(750));
  assert.deepEqual(getRoadFrame(1000, -100), evaluateRoadAtDistance(1100));
});

test('road frame values are finite and bank is clamped', () => {
  for (let s = 0; s <= 60000; s += 137.5) {
    const f = evaluateRoadAtDistance(s);
    for (const k of ['x', 'y', 'yaw', 'pitch', 'bank']) {
      assert.ok(Number.isFinite(f[k]), `${k} at s=${s}`);
    }
    assert.ok(f.bank >= -0.095 && f.bank <= 0.095, `bank ${f.bank} at s=${s}`);
  }
});

test('spline is continuous (no teleporting road)', () => {
  for (let s = 0; s <= 20000; s += 333) {
    const a = evaluateRoadAtDistance(s);
    const b = evaluateRoadAtDistance(s + 0.5);
    assert.ok(Math.abs(b.x - a.x) < 0.5, `x jump at s=${s}: ${a.x} -> ${b.x}`);
    assert.ok(Math.abs(b.y - a.y) < 0.5, `y jump at s=${s}: ${a.y} -> ${b.y}`);
  }
});

test('biome weights are normalised and within [0, 1]', () => {
  for (let s = 0; s <= 40000; s += 211) {
    const bio = getHighwayBiomeAtDistance(s);
    const values = Object.values(bio.weights);
    const sum = values.reduce((acc, w) => acc + w, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `weights sum ${sum} at s=${s}`);
    for (const w of values) assert.ok(w >= 0 && w <= 1, `weight ${w} at s=${s}`);
    // Dominant biome agrees with the largest weight.
    const maxId = Object.entries(bio.weights).sort((x, y) => y[1] - x[1])[0][0];
    assert.equal(bio.dominantId, maxId, `dominant at s=${s}`);
    assert.ok(bio.riverPresence >= 0 && bio.riverPresence <= 1);
    assert.ok(bio.riverHalfWidth > 0);
  }
});

test('river side alternates per biome macro cycle', () => {
  assert.equal(getHighwayBiomeAtDistance(100).riverSide, -1); // cycle 0
  assert.equal(getHighwayBiomeAtDistance(6700).riverSide, 1); // cycle 1
  assert.equal(getHighwayBiomeAtDistance(13300).riverSide, -1); // cycle 2
});

test('negative distances are clamped, not NaN', () => {
  const bio = getHighwayBiomeAtDistance(-500);
  assert.ok(Number.isFinite(bio.riverCenterOffset));
  const sum = Object.values(bio.weights).reduce((acc, w) => acc + w, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
});
