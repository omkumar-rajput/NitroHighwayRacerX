import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MultiplayerClient,
  computeStartDelayMs,
  START_SYNC_LEAD_MS,
  MAX_START_DELAY_MS,
} from '../src/core/multiplayer.js';

test('computeStartDelayMs: missing/invalid startAt returns null (legacy fallback)', () => {
  assert.equal(computeStartDelayMs(undefined), null);
  assert.equal(computeStartDelayMs(null), null);
  assert.equal(computeStartDelayMs(NaN), null);
  assert.equal(computeStartDelayMs('123456789'), null);
  assert.equal(computeStartDelayMs(Infinity), null);
});

test('computeStartDelayMs: future startAt yields the remaining delay', () => {
  const now = 1_000_000;
  assert.equal(computeStartDelayMs(now + 2000, now), 2000);
  assert.equal(computeStartDelayMs(now + 1, now), 1);
});

test('computeStartDelayMs: past startAt means start immediately (0, never negative)', () => {
  const now = 1_000_000;
  assert.equal(computeStartDelayMs(now - 1, now), 0);
  assert.equal(computeStartDelayMs(now - 999_999, now), 0);
});

test('computeStartDelayMs: absurd future timestamps are clamped', () => {
  const now = 1_000_000;
  assert.equal(computeStartDelayMs(now + MAX_START_DELAY_MS + 5000, now), MAX_START_DELAY_MS);
});

test('broadcastStart stamps a shared startAt ~START_SYNC_LEAD_MS ahead and returns it', () => {
  const client = new MultiplayerClient({});
  client.role = 'host';
  let sent = null;
  client._broadcastToGuests = (payload) => {
    sent = payload;
  };
  const before = Date.now();
  const startAt = client.broadcastStart({ seed: 424242, sprintKm: 10 });
  const after = Date.now();
  assert.ok(sent, 'payload was broadcast');
  assert.equal(sent.type, 'start');
  assert.equal(sent.seed, 424242);
  assert.equal(sent.sprintKm, 10);
  assert.equal(sent.startAt, startAt);
  assert.ok(startAt >= before + START_SYNC_LEAD_MS - 5, `startAt ${startAt} vs before ${before}`);
  assert.ok(startAt <= after + START_SYNC_LEAD_MS + 5, `startAt ${startAt} vs after ${after}`);
  // A guest receiving this payload right now would wait ~the lead time.
  const delay = computeStartDelayMs(sent.startAt);
  assert.ok(delay > START_SYNC_LEAD_MS - 250 && delay <= START_SYNC_LEAD_MS, `guest delay ${delay}`);
});

test('broadcastStart from a non-host sends nothing and returns null', () => {
  const client = new MultiplayerClient({});
  client.role = 'guest';
  let calls = 0;
  client._broadcastToGuests = () => calls++;
  assert.equal(client.broadcastStart({ seed: 1 }), null);
  assert.equal(calls, 0);
});
