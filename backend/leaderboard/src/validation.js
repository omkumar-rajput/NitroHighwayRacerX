/**
 * Pure validation & anti-cheat guardrails for the Nitro Highway Racer X
 * Leaderboard API contract (v1). Zero runtime dependencies so it runs
 * identically in Cloudflare Workers and Node's built-in test runner.
 */

export const CONTRACT_VERSION = 1;
export const MAX_SCORE_PER_SEC = 1100; // Hard continuous ceiling is ~939 pts/s + headroom
export const MAX_KM_PER_SEC = 0.125;   // 450 km/h boost cap = 0.125 km/s
export const MIN_DURATION_MS = 10_000; // 10 s minimum run
export const MAX_DURATION_MS = 6 * 60 * 60 * 1000; // 6 h sanity cap
export const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;   // 5 min clock skew allowance
export const RECONCILE_TOLERANCE = 0.01;           // ±1% rounding allowance
export const CHALLENGE_CYCLE_KM = 2.64;            // 2,640 m repeating cycle

export const CAR_BOOST_CAPS = Object.freeze({
  'apex-rs': 320,
  'viper-gtr': 355,
  'solaris-v10': 390,
  'nitro-xgt': 420,
  'hyperion-450': 450,
});

export const VALID_ENV_MODES = new Set([
  'sunny',
  'sunset',
  'rain',
  'night',
  'cloudy',
  'snow',
  'sunny afternoon',
  'golden sunset',
  'rainstorm',
  'night highway',
  'cloudy overcast',
  'snowfall',
]);

// Fixed per-item point values + approximate max items per 2.64 km cycle
export const FIXED_BONUS_RULES = Object.freeze({
  boostPad: Object.freeze({ unit: 600, maxPerCycle: 3 }),
  nitroPickup: Object.freeze({ unit: 350, maxPerCycle: 5 }),
  barrel: Object.freeze({ unit: 300, maxPerCycle: 3 }),
  barrier: Object.freeze({ unit: 200, maxPerCycle: 3 }),
});

// Variable bonus ceilings per event
export const VARIABLE_BONUS_RULES = Object.freeze({
  airTime: Object.freeze({ maxPerCount: 5600, maxPerCycle: 4 }), // ~4 s * 1400
  drift: Object.freeze({ maxPerCount: 5000, maxPerCycle: 10 }),  // generous bank cap
});

const BASIC_BLOCKLIST = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'dick', 'pussy', 'cunt',
  'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut', 'nazi', 'hitler',
];

export function sanitizeAndValidateName(raw) {
  if (typeof raw !== 'string') {
    return { ok: false, reason: 'playerName must be a string' };
  }
  const trimmed = raw.replace(/\s+/g, ' ').trim();
  if (trimmed.length < 1 || trimmed.length > 20) {
    return { ok: false, reason: 'playerName must be 1-20 characters' };
  }
  // Reject control characters and HTML angle brackets
  if (/[\u0000-\u001F\u007F<>]/.test(trimmed)) {
    return { ok: false, reason: 'playerName contains disallowed characters' };
  }
  const normalized = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const word of BASIC_BLOCKLIST) {
    if (normalized.includes(word)) {
      return { ok: false, reason: 'playerName blocked by profanity filter' };
    }
  }
  return { ok: true, value: trimmed };
}

function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * Validates one POST /api/scores submission against the v1 contract and
 * returns either { ok: true, entry } or { ok: false, reason }.
 */
export function validateScoreSubmission(payload, nowMs = Date.now()) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { ok: false, reason: 'body must be a JSON object' };
  }
  if (payload.version !== CONTRACT_VERSION) {
    return { ok: false, reason: 'unsupported contract version' };
  }

  const nameRes = sanitizeAndValidateName(payload.playerName);
  if (!nameRes.ok) return nameRes;

  const {
    score,
    continuousScore,
    distanceKm,
    durationMs,
    carId,
    envMode,
    peakSpeedKmh,
    bonusLedger,
    clientRunId,
    finishedAt,
  } = payload;

  if (typeof clientRunId !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(clientRunId)) {
    return { ok: false, reason: 'invalid clientRunId' };
  }

  if (typeof carId !== 'string' || !Object.hasOwn(CAR_BOOST_CAPS, carId)) {
    return { ok: false, reason: 'unknown carId' };
  }

  if (typeof envMode !== 'string' || envMode.trim().length === 0 || envMode.length > 40) {
    return { ok: false, reason: 'invalid envMode' };
  }

  if (!isFiniteNumber(durationMs) || durationMs < MIN_DURATION_MS || durationMs > MAX_DURATION_MS) {
    return { ok: false, reason: 'durationMs out of allowed range' };
  }
  const durationSeconds = durationMs / 1000;

  if (!isFiniteNumber(score) || score < 0) {
    return { ok: false, reason: 'invalid score' };
  }
  if (!isFiniteNumber(continuousScore) || continuousScore < 0) {
    return { ok: false, reason: 'invalid continuousScore' };
  }
  if (!isFiniteNumber(distanceKm) || distanceKm < 0) {
    return { ok: false, reason: 'invalid distanceKm' };
  }
  if (!isFiniteNumber(peakSpeedKmh) || peakSpeedKmh < 0) {
    return { ok: false, reason: 'invalid peakSpeedKmh' };
  }

  const finishedMs = Date.parse(finishedAt);
  if (typeof finishedAt !== 'string' || !Number.isFinite(finishedMs)) {
    return { ok: false, reason: 'invalid finishedAt timestamp' };
  }
  if (finishedMs > nowMs + MAX_FUTURE_SKEW_MS) {
    return { ok: false, reason: 'finishedAt is in the future' };
  }

  // Rule 3: per-car peak speed cap (+5 km/h margin)
  const speedCap = CAR_BOOST_CAPS[carId];
  if (peakSpeedKmh > speedCap + 5) {
    return { ok: false, reason: 'peakSpeedKmh exceeds car boost cap' };
  }

  // Rule 2: distance ceiling (450 km/h = 0.125 km/s)
  if (distanceKm > durationSeconds * MAX_KM_PER_SEC + 0.05) {
    return { ok: false, reason: 'distanceKm exceeds speed ceiling' };
  }

  // Rule 4: bonusLedger sanity
  if (!Array.isArray(bonusLedger) || bonusLedger.length > 16) {
    return { ok: false, reason: 'invalid bonusLedger' };
  }
  const seenTypes = new Set();
  const cleanLedger = [];
  let bonusPoints = 0;

  for (const item of bonusLedger) {
    if (!item || typeof item !== 'object') {
      return { ok: false, reason: 'invalid bonusLedger item' };
    }
    const { type, count, points } = item;
    if (typeof type !== 'string' || seenTypes.has(type)) {
      return { ok: false, reason: 'duplicate or invalid bonus type' };
    }
    if (!Number.isInteger(count) || count < 0 || !Number.isFinite(points) || points < 0) {
      return { ok: false, reason: 'invalid bonus count or points' };
    }
    seenTypes.add(type);

    if (Object.hasOwn(FIXED_BONUS_RULES, type)) {
      const rule = FIXED_BONUS_RULES[type];
      const maxCount = Math.floor((distanceKm / CHALLENGE_CYCLE_KM) * rule.maxPerCycle) + 2;
      if (count > maxCount) {
        return { ok: false, reason: `${type} count exceeds distance bound` };
      }
      if (Math.round(points) !== count * rule.unit) {
        return { ok: false, reason: `${type} points do not match count * unit` };
      }
    } else if (Object.hasOwn(VARIABLE_BONUS_RULES, type)) {
      const rule = VARIABLE_BONUS_RULES[type];
      const maxCount = Math.floor((distanceKm / CHALLENGE_CYCLE_KM) * rule.maxPerCycle) + 2;
      if (count > maxCount) {
        return { ok: false, reason: `${type} count exceeds distance bound` };
      }
      if (points > count * rule.maxPerCount) {
        return { ok: false, reason: `${type} points exceed per-event ceiling` };
      }
    } else {
      return { ok: false, reason: `unsupported bonus type: ${type}` };
    }

    const roundedPts = Math.round(points);
    bonusPoints += roundedPts;
    cleanLedger.push({ type, count, points: roundedPts });
  }

  // Reconcile continuousScore + sum(ledger.points) ≈ score (±1% rounding tolerance)
  const expectedTotal = continuousScore + bonusPoints;
  const maxDrift = Math.max(50, Math.abs(expectedTotal) * RECONCILE_TOLERANCE);
  if (Math.abs(score - expectedTotal) > maxDrift) {
    return { ok: false, reason: 'score does not reconcile with continuousScore + bonusLedger' };
  }

  // Rule 1: continuous score rate ceiling (1100 pts/sec > ~939 hard ceiling + margin)
  if (score > durationSeconds * MAX_SCORE_PER_SEC + bonusPoints) {
    return { ok: false, reason: 'score exceeds duration ceiling' };
  }

  return {
    ok: true,
    entry: {
      clientRunId,
      playerName: nameRes.value,
      score: Math.round(score),
      continuousScore: Math.round(continuousScore),
      bonusPoints,
      distanceKm: Number(distanceKm.toFixed(3)),
      durationMs: Math.round(durationMs),
      carId,
      envMode: envMode.trim().toLowerCase(),
      peakSpeedKmh: Number(peakSpeedKmh.toFixed(1)),
      bonusLedger: cleanLedger,
      finishedAt: new Date(finishedMs).toISOString(),
    },
  };
}
