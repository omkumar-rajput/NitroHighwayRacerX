import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createTouchControls } from '../src/game/input.js';

function stubEl() {
  const listeners = {};
  const classes = new Set();
  return {
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      contains: (c) => classes.has(c),
    },
    addEventListener: (type, fn) => {
      (listeners[type] ||= []).push(fn);
    },
    fire: (type, ev = {}) => {
      if (typeof ev.preventDefault !== 'function') ev.preventDefault = () => {};
      for (const fn of listeners[type] || []) fn(ev);
    },
  };
}

function setup() {
  const keys = {};
  let firstInteractions = 0;
  let slams = 0;
  const controls = createTouchControls({
    keys,
    onFirstInteraction: () => firstInteractions++,
    onSlam: () => slams++,
  });
  return { keys, controls, stats: () => ({ firstInteractions, slams }) };
}

test('hold button: press sets the key, release clears it', () => {
  const { keys, controls, stats } = setup();
  const el = stubEl();
  controls.bindTouchHoldButton(el, 'ArrowUp');
  el.fire('pointerdown', { pointerId: 1 });
  assert.equal(keys['ArrowUp'], true);
  assert.ok(el.classList.contains('is-pressed'));
  assert.equal(stats().firstInteractions, 1);
  el.fire('pointerup', { pointerId: 1 });
  assert.equal(keys['ArrowUp'], false);
  assert.ok(!el.classList.contains('is-pressed'));
});

test('hold button: key stays down until the LAST pointer releases', () => {
  const { keys, controls } = setup();
  const el = stubEl();
  controls.bindTouchHoldButton(el, 'Space');
  el.fire('pointerdown', { pointerId: 1 });
  el.fire('pointerdown', { pointerId: 2 });
  el.fire('pointerup', { pointerId: 1 });
  assert.equal(keys['Space'], true);
  el.fire('pointercancel', { pointerId: 2 });
  assert.equal(keys['Space'], false);
});

test('hold button: missing element is a no-op', () => {
  const { controls } = setup();
  assert.doesNotThrow(() => controls.bindTouchHoldButton(null, 'ArrowLeft'));
  assert.doesNotThrow(() => controls.bindTouchHoldButton(undefined, 'ArrowLeft'));
});

test('slam button: pointerdown triggers the slam callback once per press', () => {
  const { controls, stats } = setup();
  const el = stubEl();
  controls.bindSlamButton(el);
  el.fire('pointerdown', { pointerId: 7 });
  assert.equal(stats().slams, 1);
  assert.ok(el.classList.contains('is-pressed'));
  el.fire('pointerup', { pointerId: 7 });
  assert.ok(!el.classList.contains('is-pressed'));
  assert.doesNotThrow(() => controls.bindSlamButton(null));
});

test('clearTouchControls resets every bound key and pressed style', () => {
  const { keys, controls } = setup();
  const a = stubEl();
  const b = stubEl();
  const slam = stubEl();
  controls.bindTouchHoldButton(a, 'ArrowLeft');
  controls.bindTouchHoldButton(b, 'ArrowRight');
  a.fire('pointerdown', { pointerId: 1 });
  b.fire('pointerdown', { pointerId: 2 });
  slam.classList.add('is-pressed');
  controls.clearTouchControls(
    [
      { el: a, key: 'ArrowLeft' },
      { el: b, key: 'ArrowRight' },
      { el: null, key: 'Space' },
    ],
    slam
  );
  assert.equal(keys['ArrowLeft'], false);
  assert.equal(keys['ArrowRight'], false);
  assert.equal(keys['Space'], false);
  assert.ok(!a.classList.contains('is-pressed'));
  assert.ok(!slam.classList.contains('is-pressed'));
});
