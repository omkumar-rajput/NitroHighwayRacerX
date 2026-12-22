CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  score_id TEXT NOT NULL UNIQUE,
  client_run_id TEXT NOT NULL UNIQUE,
  player_name TEXT NOT NULL,
  score INTEGER NOT NULL,
  continuous_score INTEGER NOT NULL,
  bonus_points INTEGER NOT NULL,
  distance_km REAL NOT NULL,
  duration_ms INTEGER NOT NULL,
  car_id TEXT NOT NULL,
  env_mode TEXT NOT NULL,
  peak_speed_kmh REAL NOT NULL,
  bonus_ledger_json TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_scores_global_rank
  ON scores (score DESC, duration_ms ASC, id ASC);

CREATE INDEX IF NOT EXISTS idx_scores_car_rank
  ON scores (car_id, score DESC, duration_ms ASC, id ASC);

CREATE TABLE IF NOT EXISTS rate_limits (
  ip_key TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  hits INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip_key, window_start)
);
