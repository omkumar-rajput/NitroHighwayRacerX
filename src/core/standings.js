/**
 * Multiplayer standings ordering.
 *
 * Extracted from main.js (Tier 4 structure pass) with zero behaviour
 * change: compareStandingsEntries is the exact comparator that used to
 * be inlined in buildMultiplayerStandings(). Keeping it pure makes the
 * ordering — including the M7 winner-bug fix (finished racers sort by
 * their real finishTime, never by a missing/zero one) — unit-testable.
 *
 * Ordering rules:
 *   1. Two finished racers: earlier finishTime wins (id breaks ties).
 *   2. Finished racers rank ahead of unfinished ones.
 *   3. DNF racers rank behind racers still running.
 *   4. Otherwise: greater race distance wins (id breaks ties).
 */
export function compareStandingsEntries(a, b) {
  if (a.finished && b.finished) {
    const dtFin = (a.finishTime || 0) - (b.finishTime || 0);
    if (Math.abs(dtFin) > 0.001) return dtFin;
    return a.id.localeCompare(b.id);
  }
  if (a.finished !== b.finished) return a.finished ? -1 : 1;
  if (a.dnf !== b.dnf) return a.dnf ? 1 : -1;
  const dd = b.dist - a.dist;
  if (Math.abs(dd) > 0.01) return dd;
  return a.id.localeCompare(b.id);
}

export function sortStandings(entries) {
  return entries.sort(compareStandingsEntries);
}
