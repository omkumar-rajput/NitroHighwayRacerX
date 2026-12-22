import { CAR_BOOST_CAPS, validateScoreSubmission } from './validation.js';

const ALLOWED_ORIGINS = new Set([
  'https://omkumar-rajput.github.io',
  'http://127.0.0.1:8125',
  'http://localhost:8125',
]);

const RATE_LIMIT_WINDOW_SEC = 60;
const RATE_LIMIT_MAX_PER_WINDOW = 10;

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowAllDev = env?.ALLOW_LOCALHOST === 'true' && /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin);
  const allowedOrigin = ALLOWED_ORIGINS.has(origin) || allowAllDev
    ? origin
    : 'https://omkumar-rajput.github.io';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

async function checkRateLimit(db, ip) {
  const windowStart = Math.floor(Date.now() / 1000 / RATE_LIMIT_WINDOW_SEC) * RATE_LIMIT_WINDOW_SEC;
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (ip_key, window_start, hits)
       VALUES (?1, ?2, 1)
       ON CONFLICT(ip_key, window_start)
       DO UPDATE SET hits = hits + 1
       RETURNING hits`
    )
    .bind(ip, windowStart)
    .first();

  // Best-effort pruning of old windows
  if (Math.random() < 0.05) {
    await db
      .prepare('DELETE FROM rate_limits WHERE window_start < ?1')
      .bind(windowStart - RATE_LIMIT_WINDOW_SEC * 5)
      .run();
  }
  return (row?.hits || 1) <= RATE_LIMIT_MAX_PER_WINDOW;
}

async function computeRank(db, score, durationMs, id) {
  const row = await db
    .prepare(
      `SELECT COUNT(*) + 1 AS rank
       FROM scores
       WHERE score > ?1
          OR (score = ?1 AND duration_ms < ?2)
          OR (score = ?1 AND duration_ms = ?2 AND id < ?3)`
    )
    .bind(score, durationMs, id)
    .first();
  return row?.rank ?? 1;
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({ ok: true, service: 'nitro-highway-leaderboard' }, 200, headers);
    }

    if (request.method === 'GET' && url.pathname === '/api/scores') {
      const rawLimit = Number(url.searchParams.get('limit') || '50');
      const limit = Math.max(1, Math.min(100, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 50));
      const carId = (url.searchParams.get('carId') || 'all').trim();

      try {
        let rows;
        if (carId === 'all' || carId === '') {
          rows = await env.DB.prepare(
            `SELECT player_name AS playerName, score, distance_km AS distanceKm,
                    car_id AS carId, finished_at AS finishedAt
             FROM scores
             ORDER BY score DESC, duration_ms ASC, id ASC
             LIMIT ?1`
          )
            .bind(limit)
            .all();
        } else if (Object.hasOwn(CAR_BOOST_CAPS, carId)) {
          rows = await env.DB.prepare(
            `SELECT player_name AS playerName, score, distance_km AS distanceKm,
                    car_id AS carId, finished_at AS finishedAt
             FROM scores
             WHERE car_id = ?1
             ORDER BY score DESC, duration_ms ASC, id ASC
             LIMIT ?2`
          )
            .bind(carId, limit)
            .all();
        } else {
          return jsonResponse({ error: 'invalid_car_id' }, 400, headers);
        }

        const entries = (rows.results || []).map((r, i) => ({
          rank: i + 1,
          playerName: r.playerName,
          score: r.score,
          distanceKm: r.distanceKm,
          carId: r.carId,
          finishedAt: r.finishedAt,
        }));

        return jsonResponse({ carId: carId || 'all', entries }, 200, headers);
      } catch (err) {
        console.error(JSON.stringify({ event: 'scores_get_error', message: err.message }));
        return jsonResponse({ error: 'internal_error' }, 500, headers);
      }
    }

    if (request.method === 'POST' && url.pathname === '/api/scores') {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      try {
        const allowed = await checkRateLimit(env.DB, ip);
        if (!allowed) {
          return jsonResponse({ error: 'rate_limited' }, 429, headers);
        }

        let payload;
        try {
          payload = await request.json();
        } catch {
          return jsonResponse({ error: 'implausible', reason: 'invalid JSON body' }, 422, headers);
        }

        const check = validateScoreSubmission(payload);
        if (!check.ok) {
          console.log(JSON.stringify({ event: 'score_rejected', reason: check.reason }));
          return jsonResponse({ error: 'implausible', reason: check.reason }, 422, headers);
        }

        const e = check.entry;
        // Idempotent lookup by client_run_id
        const existing = await env.DB.prepare(
          'SELECT id, score_id AS scoreId, score, duration_ms AS durationMs FROM scores WHERE client_run_id = ?1'
        )
          .bind(e.clientRunId)
          .first();

        if (existing) {
          const rank = await computeRank(env.DB, existing.score, existing.durationMs, existing.id);
          return jsonResponse({ rank, scoreId: existing.scoreId, duplicate: true }, 200, headers);
        }

        const scoreId = crypto.randomUUID();
        const insertRes = await env.DB.prepare(
          `INSERT INTO scores (
             score_id, client_run_id, player_name, score, continuous_score,
             bonus_points, distance_km, duration_ms, car_id, env_mode,
             peak_speed_kmh, bonus_ledger_json, finished_at
           ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
           RETURNING id`
        )
          .bind(
            scoreId,
            e.clientRunId,
            e.playerName,
            e.score,
            e.continuousScore,
            e.bonusPoints,
            e.distanceKm,
            e.durationMs,
            e.carId,
            e.envMode,
            e.peakSpeedKmh,
            JSON.stringify(e.bonusLedger),
            e.finishedAt
          )
          .first();

        const rank = await computeRank(env.DB, e.score, e.durationMs, insertRes.id);
        console.log(JSON.stringify({ event: 'score_accepted', scoreId, carId: e.carId, score: e.score, rank }));
        return jsonResponse({ rank, scoreId }, 201, headers);
      } catch (err) {
        console.error(JSON.stringify({ event: 'scores_post_error', message: err.message }));
        return jsonResponse({ error: 'internal_error' }, 500, headers);
      }
    }

    return jsonResponse({ error: 'not_found' }, 404, headers);
  },
};
