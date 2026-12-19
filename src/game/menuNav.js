// Step 5a — Home Hub menu navigation (pure logic, unit-tested).
//
// The old lobby was one screen with everything on it. Step 5a splits it
// into screens: hub (home), garage (car/driver), trophies, leaderboard,
// settings. This module owns the screen list and the mode-card actions so
// the rules stay testable without a DOM.

export const MENU_SCREENS = ['hub', 'garage', 'trophies', 'leaderboard', 'settings'];

export const DEFAULT_MENU_SCREEN = 'hub';

export function isMenuScreen(id) {
  return MENU_SCREENS.includes(id);
}

/** Resolve a navigation request: unknown targets keep the current screen. */
export function resolveMenuScreen(current, target) {
  if (isMenuScreen(target)) return target;
  return isMenuScreen(current) ? current : DEFAULT_MENU_SCREEN;
}

// Mode cards on the hub. `step` marks modes that are NOT built yet in 5a:
// they must render as "coming soon" and must never start a race or fake a
// matchmaking search. Only Endless (existing solo race) and Race a Friend
// (existing room-code multiplayer) are live in 5a.
export const MODE_CARDS = [
  { id: 'endless', label: 'Endless', step: null },
  { id: 'sprint', label: 'Sprint', step: '5c' },
  { id: 'challenge', label: 'Challenge', step: '5c' },
  { id: 'quick-race', label: 'Quick Race', step: '5d' },
  { id: 'race-a-friend', label: 'Race a Friend', step: null },
];

export function getModeCard(id) {
  return MODE_CARDS.find((c) => c.id === id) || null;
}

export function isModeLive(id) {
  const card = getModeCard(id);
  return Boolean(card) && card.step === null;
}

/**
 * What activating a mode card is allowed to do:
 * - endless        -> start the existing solo race flow
 * - race-a-friend  -> open the garage on the existing multiplayer panel
 * - anything else  -> coming-soon (no race start, no fake searching)
 */
export function modeCardAction(id) {
  const card = getModeCard(id);
  if (!card) return { type: 'none' };
  if (card.step !== null) return { type: 'coming-soon', step: card.step };
  if (card.id === 'endless') return { type: 'start-solo' };
  if (card.id === 'race-a-friend') return { type: 'open-multiplayer' };
  return { type: 'none' };
}
