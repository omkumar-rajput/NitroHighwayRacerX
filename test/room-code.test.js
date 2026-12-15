import { test } from 'node:test';
import assert from 'node:assert/strict';

import { generateRoomCode, MultiplayerClient } from '../src/core/multiplayer.js';

// Room codes are read aloud / typed by hand, so the alphabet deliberately
// excludes look-alike characters (no O/0, I/1, etc.).
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

test('generateRoomCode returns 6 unambiguous characters', () => {
  for (let i = 0; i < 500; i++) {
    const code = generateRoomCode();
    assert.match(code, CODE_PATTERN, `code ${code}`);
  }
});

test('generateRoomCode is not constant', () => {
  const codes = new Set(Array.from({ length: 50 }, () => generateRoomCode()));
  assert.ok(codes.size > 40, `only ${codes.size} distinct codes in 50 draws`);
});

test('default peer config is exactly the three Google STUN servers', () => {
  const client = new MultiplayerClient({});
  const cfg = client._getPeerConfig();
  assert.deepEqual(cfg.config.iceServers, [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ]);
});
