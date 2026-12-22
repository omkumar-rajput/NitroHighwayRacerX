import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeAndValidateName,
  validateScoreSubmission,
} from '../backend/leaderboard/src/validation.js';

const NOW = Date.parse('2026-12-22T12:00:00.000Z');

function makeValidRun(overrides = {}) {
  return {
    version: 1,
    playerName: 'Omkumar',
    score: 123456,
    continuousScore: 106356,
    distanceKm: 42.318,
    durationMs: 612000,
    carId: 'hyperion-450',
    envMode: 'sunset',
    peakSpeedKmh: 438,
    bonusLedger: [
      { type: 'boostPad', count: 4, points: 2400 },
      { type: 'nitroPickup', count: 6, points: 2100 },
      { type: 'barrel', count: 3, points: 900 },
      { type: 'barrier', count: 2, points: 400 },
      { type: 'airTime', count: 5, points: 9800 },
      { type: 'drift', count: 2, points: 1500 },
    ],
    clientRunId: 'run-uuid-12345678',
    finishedAt: '2026-12-22T11:59:30.000Z',
    ...overrides,
  };
}

test('accepts a valid contract payload from the PDF', () => {
  const res = validateScoreSubmission(makeValidRun(), NOW);
  assert.equal(res.ok, true);
  assert.equal(res.entry.bonusPoints, 17100);
  assert.equal(res.entry.playerName, 'Omkumar');
  assert.equal(res.entry.carId, 'hyperion-450');
});

test('rejects lazy 999,999 score above duration ceiling', () => {
  const res = validateScoreSubmission(
    makeValidRun({ score: 999999, continuousScore: 982899, durationMs: 60000, distanceKm: 6 }),
    NOW
  );
  assert.equal(res.ok, false);
});

test('rejects distance exceeding 450 km/h boost ceiling', () => {
  const res = validateScoreSubmission(
    makeValidRun({ durationMs: 60000, distanceKm: 15 }),
    NOW
  );
  assert.equal(res.ok, false);
  assert.match(res.reason, /distanceKm/);
});

test('rejects peakSpeedKmh above per-car boost cap + 5', () => {
  const res = validateScoreSubmission(
    makeValidRun({ carId: 'apex-rs', peakSpeedKmh: 330 }),
    NOW
  );
  assert.equal(res.ok, false);
  assert.match(res.reason, /peakSpeedKmh/);
});

test('rejects tampered fixed bonus unit math', () => {
  const bad = makeValidRun();
  bad.bonusLedger[0] = { type: 'boostPad', count: 4, points: 9999 };
  const res = validateScoreSubmission(bad, NOW);
  assert.equal(res.ok, false);
  assert.match(res.reason, /boostPad/);
});

test('rejects bonus count exceeding distance cycle bound', () => {
  const bad = makeValidRun({ durationMs: 30000, distanceKm: 1.5 });
  bad.bonusLedger = [{ type: 'boostPad', count: 10, points: 6000 }];
  bad.score = 10000;
  bad.continuousScore = 4000;
  const res = validateScoreSubmission(bad, NOW);
  assert.equal(res.ok, false);
  assert.match(res.reason, /distance bound/);
});

test('rejects score that does not reconcile with continuousScore + ledger', () => {
  const res = validateScoreSubmission(
    makeValidRun({ score: 150000 }),
    NOW
  );
  assert.equal(res.ok, false);
  assert.match(res.reason, /reconcile/);
});

test('rejects runs shorter than 10s or finished in the future', () => {
  assert.equal(validateScoreSubmission(makeValidRun({ durationMs: 5000 }), NOW).ok, false);
  assert.equal(
    validateScoreSubmission(makeValidRun({ finishedAt: '2026-12-22T12:30:00.000Z' }), NOW).ok,
    false
  );
});

test('name sanitizer trims, enforces length, and blocks profanity', () => {
  assert.deepEqual(sanitizeAndValidateName('  Speed  King  '), { ok: true, value: 'Speed King' });
  assert.equal(sanitizeAndValidateName('').ok, false);
  assert.equal(sanitizeAndValidateName('A'.repeat(21)).ok, false);
  assert.equal(sanitizeAndValidateName('<b>hi</b>').ok, false);
  assert.equal(sanitizeAndValidateName('f*u*c*k').ok, false);
});
