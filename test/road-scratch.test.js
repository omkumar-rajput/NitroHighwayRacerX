import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  evaluateRoadAtDistance,
  evaluateRoadAtDistanceInto,
  getRoadFrame,
  getRoadFrameInto,
  getHighwayBiomeAtDistance,
  getHighwayBiomeAtDistanceInto,
  createRoadFrame,
  createBiomeResult,
} from '../src/core/roadSpline.js';
import { ENDLESS_HIGHWAY } from '../src/config/tracks.js';

test('splineFnInto writes identical values to splineFn', () => {
  const out = {};
  for (let s = -500; s <= 60000; s += 173.3) {
    const viaInto = ENDLESS_HIGHWAY.splineFnInto(out, s);
    assert.equal(viaInto, out);
    assert.deepEqual({ ...out }, ENDLESS_HIGHWAY.splineFn(s));
  }
});

test('evaluateRoadAtDistanceInto matches the allocating form exactly', () => {
  const scratch = createRoadFrame();
  for (let s = 0; s <= 60000; s += 137.5) {
    const result = evaluateRoadAtDistanceInto(scratch, s);
    assert.equal(result, scratch, 'returns the scratch object itself');
    assert.deepEqual({ ...scratch }, evaluateRoadAtDistance(s), `frame at s=${s}`);
  }
});

test('getRoadFrameInto matches getRoadFrame for ahead/behind samples', () => {
  const scratch = createRoadFrame();
  for (const [roadDistance, z] of [[0, 0], [1000, 250], [1000, -100], [54321.9, -3200], [250, 95]]) {
    getRoadFrameInto(scratch, roadDistance, z);
    assert.deepEqual({ ...scratch }, getRoadFrame(roadDistance, z), `frame ${roadDistance}/${z}`);
  }
});

test('frame scratch reuse leaves no stale fields', () => {
  const scratch = createRoadFrame();
  evaluateRoadAtDistanceInto(scratch, 0);
  evaluateRoadAtDistanceInto(scratch, 99999);
  assert.deepEqual({ ...scratch }, evaluateRoadAtDistance(99999));
  getRoadFrameInto(scratch, 500, -2600);
  assert.deepEqual({ ...scratch }, getRoadFrame(500, -2600));
});

test('getHighwayBiomeAtDistanceInto matches the allocating form exactly', () => {
  const scratch = createBiomeResult();
  for (let s = -500; s <= 40000; s += 211) {
    const result = getHighwayBiomeAtDistanceInto(scratch, s);
    assert.equal(result, scratch, 'returns the scratch object itself');
    assert.deepEqual(
      { ...scratch, weights: { ...scratch.weights } },
      getHighwayBiomeAtDistance(s),
      `biome at s=${s}`
    );
  }
});

test('biome scratch reuse across macro cycles renormalises weights', () => {
  const scratch = createBiomeResult();
  getHighwayBiomeAtDistanceInto(scratch, 100);
  assert.equal(scratch.riverSide, -1); // cycle 0
  getHighwayBiomeAtDistanceInto(scratch, 6700);
  assert.equal(scratch.riverSide, 1); // cycle 1 — no stale side/weights
  const sum = Object.values(scratch.weights).reduce((acc, w) => acc + w, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9, `weights sum ${sum} after reuse`);
  assert.deepEqual(
    { ...scratch, weights: { ...scratch.weights } },
    getHighwayBiomeAtDistance(6700)
  );
});

test('scratch factories expose the full result shape before first use', () => {
  assert.deepEqual(
    Object.keys(createRoadFrame()).sort(),
    Object.keys(evaluateRoadAtDistance(0)).sort()
  );
  assert.deepEqual(
    Object.keys(createBiomeResult()).sort(),
    Object.keys(getHighwayBiomeAtDistance(0)).sort()
  );
  assert.deepEqual(
    Object.keys(createBiomeResult().weights).sort(),
    Object.keys(getHighwayBiomeAtDistance(0).weights).sort()
  );
});
