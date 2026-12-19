import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  MENU_SCREENS,
  DEFAULT_MENU_SCREEN,
  isMenuScreen,
  resolveMenuScreen,
  MODE_CARDS,
  getModeCard,
  isModeLive,
  modeCardAction,
} from '../src/game/menuNav.js';

test('menu screens are exactly hub/garage/trophies/leaderboard/settings', () => {
  assert.deepEqual(MENU_SCREENS, ['hub', 'garage', 'trophies', 'leaderboard', 'settings']);
  assert.equal(DEFAULT_MENU_SCREEN, 'hub');
});

test('isMenuScreen accepts only known screens', () => {
  for (const s of MENU_SCREENS) assert.equal(isMenuScreen(s), true);
  assert.equal(isMenuScreen('lobby'), false);
  assert.equal(isMenuScreen(''), false);
  assert.equal(isMenuScreen(undefined), false);
});

test('resolveMenuScreen navigates to valid targets', () => {
  assert.equal(resolveMenuScreen('hub', 'garage'), 'garage');
  assert.equal(resolveMenuScreen('garage', 'settings'), 'settings');
  assert.equal(resolveMenuScreen('settings', 'hub'), 'hub');
});

test('resolveMenuScreen keeps current screen for unknown targets', () => {
  assert.equal(resolveMenuScreen('garage', 'nope'), 'garage');
  assert.equal(resolveMenuScreen('garage', null), 'garage');
  assert.equal(resolveMenuScreen('bogus', 'also-bogus'), 'hub');
});

test('mode cards list the five hub modes in order', () => {
  assert.deepEqual(
    MODE_CARDS.map((c) => c.id),
    ['endless', 'sprint', 'challenge', 'quick-race', 'race-a-friend']
  );
});

test('only endless and race-a-friend are live in 5a', () => {
  assert.equal(isModeLive('endless'), true);
  assert.equal(isModeLive('race-a-friend'), true);
  assert.equal(isModeLive('sprint'), false);
  assert.equal(isModeLive('challenge'), false);
  assert.equal(isModeLive('quick-race'), false);
  assert.equal(isModeLive('unknown-mode'), false);
});

test('unbuilt modes are tagged with the step that will build them', () => {
  assert.equal(getModeCard('sprint').step, '5c');
  assert.equal(getModeCard('challenge').step, '5c');
  assert.equal(getModeCard('quick-race').step, '5d');
  assert.equal(getModeCard('endless').step, null);
  assert.equal(getModeCard('nope'), null);
});

test('modeCardAction wires endless to the existing solo start', () => {
  assert.deepEqual(modeCardAction('endless'), { type: 'start-solo' });
});

test('modeCardAction wires race-a-friend to the existing multiplayer panel', () => {
  assert.deepEqual(modeCardAction('race-a-friend'), { type: 'open-multiplayer' });
});

test('modeCardAction never starts anything for unbuilt modes', () => {
  assert.deepEqual(modeCardAction('sprint'), { type: 'coming-soon', step: '5c' });
  assert.deepEqual(modeCardAction('challenge'), { type: 'coming-soon', step: '5c' });
  assert.deepEqual(modeCardAction('quick-race'), { type: 'coming-soon', step: '5d' });
  assert.deepEqual(modeCardAction('bogus'), { type: 'none' });
});
