# Nitro Highway Racer X — Leaderboard Backend (Cloudflare Workers + D1)

Implements the **v1 Leaderboard API Contract** with server-side arithmetic anti-cheat guardrails, `clientRunId` idempotency, profanity filtering, and per-IP rate limiting (free tier, no credit card required).

## Endpoints
- `GET /health` → `{ ok: true }`
- `GET /api/scores?limit=50&carId=all` → ranked entries (`rank`, `playerName`, `score`, `distanceKm`, `carId`, `finishedAt`)
- `POST /api/scores` → `201 { rank, scoreId }` (or `200` on idempotent retry, `422 { error: "implausible", reason }` on guardrail rejection)

## One-Time Deploy Commands
```bash
cd backend/leaderboard
npx wrangler login
npx wrangler d1 create nitro-highway-leaderboard
# Paste the returned database_id into wrangler.jsonc
npx wrangler d1 execute nitro-highway-leaderboard --remote --file=./schema.sql
npx wrangler deploy
```

## CORS
Configured for `https://omkumar-rajput.github.io` (+ `http://127.0.0.1:8125` / `http://localhost:8125` for local testing).
