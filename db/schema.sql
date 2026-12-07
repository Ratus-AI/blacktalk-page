-- 与 lib/db.js 里的 MIGRATIONS[0] 保持一致；init 时由应用自动执行。
-- 手工初始化：sqlite3 data/blacktalk.sqlite < db/schema.sql

CREATE TABLE IF NOT EXISTS schema_migrations (
  version    INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS runs (
  id            TEXT PRIMARY KEY,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  finished_at   TEXT,
  client_id     TEXT NOT NULL DEFAULT '',
  player_name   TEXT NOT NULL DEFAULT '',
  challenge_id  TEXT NOT NULL,
  bank_version  INTEGER NOT NULL DEFAULT 1,
  deck          TEXT NOT NULL,
  answers       TEXT NOT NULL DEFAULT '[]',
  position      INTEGER NOT NULL DEFAULT 0,
  correct       INTEGER NOT NULL DEFAULT 0,
  traps_correct INTEGER NOT NULL DEFAULT 0,
  passed        INTEGER NOT NULL DEFAULT 0,
  elapsed_ms    INTEGER NOT NULL DEFAULT 0,
  ratings       TEXT,
  status        TEXT NOT NULL DEFAULT 'playing'
);

CREATE INDEX IF NOT EXISTS idx_runs_created ON runs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_client  ON runs(client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_board   ON runs(challenge_id, correct DESC, elapsed_ms ASC, finished_at ASC);

CREATE TABLE IF NOT EXISTS events (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  at           TEXT NOT NULL,
  kind         TEXT NOT NULL,
  client_id    TEXT NOT NULL DEFAULT '',
  challenge_id TEXT,
  payload      TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_events_kind_at ON events(kind, at DESC);
CREATE INDEX IF NOT EXISTS idx_events_at      ON events(at DESC);