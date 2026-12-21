import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createQualityGovernor,
  buildGovernorLadder,
  GOVERNOR_MODES,
} from '../src/core/qualityGovernor.js';
import { GRAPHICS_PRESETS } from '../src/config/graphics.js';

// Best → worst, matching the ladder's shedding direction.
const ORDER = ['EXTREME', 'ULTRA', 'HIGH', 'MEDIUM', 'LOW'];
const FRAME_MS = 1000 / 60;

function feed(governor, frameMs, seconds) {
  const events = [];
  const frames = Math.round((seconds * 1000) / FRAME_MS);
  for (let i = 0; i < frames; i++) {
    const ev = governor.observe(frameMs, FRAME_MS);
    if (ev) events.push(ev);
  }
  return events;
}

test('ladder: auto from HIGH sheds pixel ratio first, then tiers down to LOW', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'HIGH', GOVERNOR_MODES.AUTO);
  assert.equal(ladder[0].presetId, 'HIGH');
  assert.equal(ladder[0].prScale, 1);
  // Within-tier rungs keep the preset and only drop pixel ratio…
  const highRungs = ladder.filter((r) => r.presetId === 'HIGH');
  assert.ok(highRungs.length >= 3);
  assert.equal(highRungs[highRungs.length - 1].prScale, GRAPHICS_PRESETS.HIGH.minAdaptiveRatio);
  // …then tiers descend in order and the ladder ends at LOW's floor.
  const tierSequence = [...new Set(ladder.map((r) => r.presetId))];
  assert.deepEqual(tierSequence, ['HIGH', 'MEDIUM', 'LOW']);
  const last = ladder[ladder.length - 1];
  assert.equal(last.presetId, 'LOW');
  assert.equal(last.prScale, GRAPHICS_PRESETS.LOW.minAdaptiveRatio);
});

test('ladder: manual mode never leaves the player-chosen preset', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'ULTRA', GOVERNOR_MODES.MANUAL);
  assert.ok(ladder.every((r) => r.presetId === 'ULTRA'));
  assert.equal(ladder[ladder.length - 1].prScale, GRAPHICS_PRESETS.ULTRA.minAdaptiveRatio);
});

test('governor: sustained overload sheds rungs one at a time, down to the floor', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'HIGH', GOVERNOR_MODES.AUTO);
  const gov = createQualityGovernor({ ladder, targetFps: 60 });
  // 30 ms frames = half the target rate, sustained for a long time.
  const events = feed(gov, 30, 40);
  const st = gov.getState();
  assert.ok(events.length >= 3, `events ${events.length}`);
  assert.equal(st.rungIndex, ladder.length - 1, 'bottomed out at the ladder floor');
  assert.equal(st.current.presetId, 'LOW');
  // Every event moved exactly one rung.
  for (let i = 1; i < events.length; i++) {
    assert.equal(events[i].rungIndex, events[i - 1].rungIndex + 1);
  }
});

test('governor: brief overload blips do not shed (sustain window)', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'HIGH', GOVERNOR_MODES.AUTO);
  const gov = createQualityGovernor({ ladder, targetFps: 60 });
  const events = feed(gov, 30, 0.5); // half a second of overload — not sustained
  assert.equal(events.length, 0);
  assert.equal(gov.getState().rungIndex, 0);
});

test('governor: recovery restores only after the full dwell, one rung at a time', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'HIGH', GOVERNOR_MODES.AUTO);
  const gov = createQualityGovernor({ ladder, targetFps: 60 });
  feed(gov, 30, 10); // shed several rungs
  const shedTo = gov.getState().rungIndex;
  assert.ok(shedTo >= 2, `shedTo ${shedTo}`);
  // 2 s of perfect frames: inside the 5 s dwell — nothing restored yet.
  const early = feed(gov, 8, 2);
  assert.equal(early.length, 0);
  assert.equal(gov.getState().rungIndex, shedTo);
  // Keep feeding headroom: rungs come back singly, never in a jump.
  const later = feed(gov, 8, 30);
  assert.ok(later.length >= 1);
  for (let i = 1; i < later.length; i++) {
    assert.equal(later[i].rungIndex, later[i - 1].rungIndex - 1);
  }
  assert.equal(gov.getState().rungIndex, 0, 'fully restored with enough headroom');
});

test('governor: alternating load does not flap', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'HIGH', GOVERNOR_MODES.AUTO);
  const gov = createQualityGovernor({ ladder, targetFps: 60 });
  // 0.5 s bad / 0.5 s good, repeating for 30 s: neither the 1.2 s shed
  // sustain nor the 5 s restore dwell is ever reached.
  let events = 0;
  for (let cycle = 0; cycle < 30; cycle++) {
    events += feed(gov, 30, 0.5).length;
    events += feed(gov, 8, 0.5).length;
  }
  assert.equal(events, 0);
  assert.equal(gov.getState().changes, 0);
});

test('governor: manual mode sheds pixel ratio only, preset untouched', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'ULTRA', GOVERNOR_MODES.MANUAL);
  const gov = createQualityGovernor({ ladder, targetFps: 60, mode: GOVERNOR_MODES.MANUAL });
  feed(gov, 40, 40);
  const st = gov.getState();
  assert.equal(st.current.presetId, 'ULTRA');
  assert.equal(st.current.prScale, GRAPHICS_PRESETS.ULTRA.minAdaptiveRatio);
  assert.equal(st.rungIndex, ladder.length - 1);
});

test('governor: healthy frames at full quality change nothing', () => {
  const ladder = buildGovernorLadder(ORDER, GRAPHICS_PRESETS, 'HIGH', GOVERNOR_MODES.AUTO);
  const gov = createQualityGovernor({ ladder, targetFps: 60 });
  const events = feed(gov, 16.7, 20);
  assert.equal(events.length, 0);
  assert.equal(gov.getState().rungIndex, 0);
});
