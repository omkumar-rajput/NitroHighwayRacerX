import { test } from 'node:test';
import assert from 'node:assert/strict';

import { sortStandings, compareStandingsEntries } from '../src/core/standings.js';

const entry = (over = {}) => ({
  id: 'p1',
  finished: false,
  dnf: false,
  finishTime: 0,
  dist: 0,
  ...over,
});
const ids = (list) => list.map((e) => e.id);

// Regression test for the M7 "winner bug": buildMultiplayerStandings
// used to omit finishTime from the local player's entry, so a local
// finish was compared as finishTime 0 and the local player sorted
// first even when a rival had genuinely finished earlier. With real
// finish times on every entry, the earlier finisher must win.
test('winner-bug regression: earlier finisher wins, even against the local player', () => {
  const self = entry({ id: 'self', finished: true, finishTime: 95.4, dist: 10000 });
  const rival = entry({ id: 'rival', finished: true, finishTime: 90.1, dist: 10000 });
  assert.deepEqual(ids(sortStandings([self, rival])), ['rival', 'self']);
  assert.deepEqual(ids(sortStandings([rival, self])), ['rival', 'self']);
});

test('winner-bug regression: local player wins when genuinely first', () => {
  const self = entry({ id: 'self', finished: true, finishTime: 88.0, dist: 10000 });
  const rival = entry({ id: 'rival', finished: true, finishTime: 90.1, dist: 10000 });
  assert.deepEqual(ids(sortStandings([rival, self])), ['self', 'rival']);
});

test('finished racers rank ahead of unfinished ones regardless of distance', () => {
  const fin = entry({ id: 'fin', finished: true, finishTime: 120, dist: 10000 });
  const running = entry({ id: 'run', finished: false, dist: 15000 });
  assert.deepEqual(ids(sortStandings([running, fin])), ['fin', 'run']);
});

test('near-equal finish times fall back to id order (deterministic on all clients)', () => {
  const b = entry({ id: 'bravo', finished: true, finishTime: 100.0005 });
  const a = entry({ id: 'alpha', finished: true, finishTime: 100.0 });
  assert.deepEqual(ids(sortStandings([b, a])), ['alpha', 'bravo']);
  assert.ok(compareStandingsEntries(a, b) < 0);
});

test('DNF ranks behind racers still running, ahead of nobody else', () => {
  const dnf = entry({ id: 'dnf', dnf: true, dist: 9000 });
  const running = entry({ id: 'run', dist: 100 });
  const fin = entry({ id: 'fin', finished: true, finishTime: 99, dist: 10000 });
  assert.deepEqual(ids(sortStandings([dnf, running, fin])), ['fin', 'run', 'dnf']);
});

test('unfinished racers order by distance, ties by id', () => {
  const a = entry({ id: 'alpha', dist: 500 });
  const b = entry({ id: 'bravo', dist: 800 });
  const c = entry({ id: 'charlie', dist: 800 });
  assert.deepEqual(ids(sortStandings([a, c, b])), ['bravo', 'charlie', 'alpha']);
});

test('sortStandings sorts in place and returns the same array', () => {
  const list = [entry({ id: 'b', dist: 1 }), entry({ id: 'a', dist: 2 })];
  const out = sortStandings(list);
  assert.equal(out, list);
  assert.deepEqual(ids(list), ['a', 'b']);
});
