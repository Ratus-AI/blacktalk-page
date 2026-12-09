// SQLite 访问层：连接、迁移、对局与埋点的读写。只有这里碰 SQL。
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { ROUND_SIZE, evaluateRun, radar } from "./game/engine.js";

export const SCHEMA_VERSION = 1;

export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "data");

export const DATABASE_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(DATA_DIR, "blacktalk.sqlite");

const MIGRATIONS = [
  // v1：对局表 + 埋点表，与 db/schema.sql 保持一致
  `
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
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    at        TEXT NOT NULL,
    kind      TEXT NOT NULL,
    client_id TEXT NOT NULL DEFAULT '',
    challenge_id TEXT,
    payload   TEXT NOT NULL DEFAULT '{}'
  );
  CREATE INDEX IF NOT EXISTS idx_events_kind_at ON events(kind, at DESC);
  CREATE INDEX IF NOT EXISTS idx_events_at      ON events(at DESC);
  `,
];

/** 打开数据库并跑迁移。测试传 :memory: 或临时文件。 */
export function openDatabase(file = DATABASE_PATH) {
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("busy_timeout = 5000");
  if (file !== ":memory:") db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  migrate(db);
  return db;
}

export function migrate(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)"
  );
  const applied = new Set(
    db.prepare("SELECT version FROM schema_migrations").all().map((row) => row.version)
  );
  for (let version = 1; version <= MIGRATIONS.length; version += 1) {
    if (applied.has(version)) continue;
    db.transaction(() => {
      db.exec(MIGRATIONS[version - 1]);
      db.prepare("INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)").run(
        version,
        new Date().toISOString()
      );
    })();
  }
  return MIGRATIONS.length;
}

const now = () => new Date().toISOString();

function safeJson(value, fallback) {
  try {
    const parsed = JSON.parse(value);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

const rowToRun = (row) =>
  row && {
    id: row.id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    finishedAt: row.finished_at,
    clientId: row.client_id,
    playerName: row.player_name,
    challengeId: row.challenge_id,
    bankVersion: row.bank_version,
    deck: safeJson(row.deck, []),
    answers: safeJson(row.answers, []),
    position: row.position,
    correct: row.correct,
    trapsCorrect: row.traps_correct,
    passed: Boolean(row.passed),
    elapsedMs: row.elapsed_ms,
    ratings: row.ratings ? safeJson(row.ratings, null) : null,
    status: row.status,
  };

// ---------- runs ----------

export function createRun(db, input) {
  const createdAt = input.createdAt || now();
  const id = input.id || randomUUID();
  db.prepare(
    `INSERT INTO runs (id, created_at, updated_at, client_id, player_name, challenge_id, bank_version,
                       deck, answers, status)
     VALUES (@id, @created_at, @created_at, @client_id, @player_name, @challenge_id, @bank_version,
             @deck, '[]', 'playing')`
  ).run({
    id,
    created_at: createdAt,
    client_id: input.clientId || "",
    player_name: input.playerName,
    challenge_id: input.challengeId,
    bank_version: input.bankVersion ?? 1,
    deck: JSON.stringify(input.deck),
  });
  return getRun(db, id);
}

export function getRun(db, id) {
  return rowToRun(db.prepare("SELECT * FROM runs WHERE id = ?").get(id));
}

export function listClientRuns(db, clientId, limit = 20) {
  if (!clientId) return [];
  return db
    .prepare("SELECT * FROM runs WHERE client_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(clientId, limit)
    .map(rowToRun);
}

/** 同一设备上最近一轮同难度的题号，用于下一轮尽量换题。 */
export function previousDeckIds(db, clientId, challengeId) {
  if (!clientId) return [];
  const row = db
    .prepare(
      "SELECT deck FROM runs WHERE client_id = ? AND challenge_id = ? ORDER BY created_at DESC LIMIT 1"
    )
    .get(clientId, challengeId);
  if (!row) return [];
  const deck = safeJson(row.deck, []);
  return Array.isArray(deck) ? deck.map((item) => item?.id).filter(Boolean) : [];
}

export const appendAnswer = (db) =>
  db.transaction((id, answer) => {
    const run = getRun(db, id);
    if (!run) return { ok: false, error: "not_found" };
    if (run.status !== "playing") return { ok: false, error: "already_finished" };
    if (run.position >= ROUND_SIZE) return { ok: false, error: "round_full" };
    if (run.answers.length !== run.position) return { ok: false, error: "already_answered" };
    const answers = [...run.answers, { choiceIndex: answer.choiceIndex, elapsedMs: answer.elapsedMs }];
    db.prepare("UPDATE runs SET answers = ?, updated_at = ? WHERE id = ?").run(
      JSON.stringify(answers),
      now(),
      id
    );
    return { ok: true, run: getRun(db, id) };
  });

export const advanceRun = (db) =>
  db.transaction((id) => {
    const run = getRun(db, id);
    if (!run) return { ok: false, error: "not_found" };
    if (run.status !== "playing") return { ok: false, error: "already_finished" };
    if (run.position >= ROUND_SIZE) return { ok: false, error: "round_full" };
    if (run.answers.length !== run.position + 1) return { ok: false, error: "not_answered" };
    db.prepare("UPDATE runs SET position = ?, updated_at = ? WHERE id = ?").run(
      run.position + 1,
      now(),
      id
    );
    return { ok: true, run: getRun(db, id) };
  });

export const finishRun = (db) =>
  db.transaction((id) => {
    const run = getRun(db, id);
    if (!run) return { ok: false, error: "not_found" };
    if (run.status === "finished") return { ok: true, run };
    if (run.answers.length !== ROUND_SIZE || run.position !== ROUND_SIZE) {
      return { ok: false, error: "incomplete" };
    }

    const evaluation = evaluateRun(run.challengeId, run.deck, run.answers);
    if (!evaluation.complete) return { ok: false, error: "invalid_deck" };
    const { ratings, medianMs } = radar(evaluation.entries);
    const elapsedMs = evaluation.entries.reduce((sum, entry) => sum + entry.elapsedMs, 0);
    db.prepare(
      `UPDATE runs
         SET updated_at = ?, finished_at = ?, correct = ?, traps_correct = ?, passed = ?,
             elapsed_ms = ?, ratings = ?, status = 'finished'
       WHERE id = ?`
    ).run(
      now(),
      now(),
      evaluation.correct,
      evaluation.trapsCorrect,
      evaluation.passed ? 1 : 0,
      Math.round(elapsedMs),
      JSON.stringify({ ratings, medianMs }),
      id
    );
    return { ok: true, run: getRun(db, id) };
  });

export function leaderboard(db, { challengeId = "", limit = 20 } = {}) {
  const rows = challengeId
    ? db
        .prepare(
          `SELECT * FROM runs WHERE status = 'finished' AND challenge_id = ?
           ORDER BY correct DESC, elapsed_ms ASC, finished_at ASC LIMIT ?`
        )
        .all(challengeId, limit)
    : db
        .prepare(
          `SELECT * FROM runs WHERE status = 'finished'
           ORDER BY correct DESC, elapsed_ms ASC, finished_at ASC LIMIT ?`
        )
        .all(limit);
  return rows.map(rowToRun);
}

/** 并列按用时、完成时间排序，和榜单口径一致。 */
export function rankOf(db, run) {
  if (!run || run.status !== "finished") return null;
  const better = db
    .prepare(
      `SELECT COUNT(*) AS n FROM runs
        WHERE status = 'finished' AND challenge_id = @challenge_id
          AND (correct > @correct
            OR (correct = @correct AND elapsed_ms < @elapsed_ms)
            OR (correct = @correct AND elapsed_ms = @elapsed_ms AND finished_at < @finished_at))`
    )
    .get({
      challenge_id: run.challengeId,
      correct: run.correct,
      elapsed_ms: run.elapsedMs,
      finished_at: run.finishedAt,
    });
  return better.n + 1;
}

export function stats(db) {
  const overall = db
    .prepare(
      `SELECT COUNT(*) AS started,
              SUM(CASE WHEN status = 'finished' THEN 1 ELSE 0 END) AS finished,
              SUM(passed) AS passed,
              AVG(CASE WHEN status = 'finished' THEN correct END) AS avg_correct,
              AVG(CASE WHEN status = 'finished' THEN elapsed_ms END) AS avg_elapsed
       FROM runs`
    )
    .get();

  const byChallenge = db
    .prepare(
      `SELECT challenge_id,
              COUNT(*) AS started,
              SUM(CASE WHEN status = 'finished' THEN 1 ELSE 0 END) AS finished,
              SUM(passed) AS passed,
              AVG(CASE WHEN status = 'finished' THEN correct END) AS avg_correct,
              AVG(CASE WHEN status = 'finished' THEN elapsed_ms END) AS avg_elapsed
       FROM runs GROUP BY challenge_id`
    )
    .all();

  const recent = db
    .prepare(
      `SELECT challenge_id, deck, answers, ratings FROM runs
        WHERE status = 'finished' ORDER BY finished_at DESC LIMIT 500`
    )
    .all();

  // 题目正确率与雷达均值在 JS 里聚合：answers 是 JSON，SQL 拆不动更清楚。
  const questionStats = new Map();
  const axisTotals = new Map();
  let ratedRuns = 0;
  for (const row of recent) {
    const deck = safeJson(row.deck, []);
    const answers = safeJson(row.answers, []);
    const evaluation = evaluateRun(row.challenge_id, deck, answers);
    if (!evaluation.complete) continue;

    for (const entry of evaluation.entries) {
      const key = `${row.challenge_id}:${entry.step.id}`;
      const current = questionStats.get(key) ?? {
        challengeId: row.challenge_id,
        id: entry.step.id,
        title: entry.step.title,
        isTrap: entry.step.isTrap,
        attempts: 0,
        correct: 0,
        accuracy: 0,
      };
      current.attempts += 1;
      if (entry.isCorrect) current.correct += 1;
      current.accuracy = current.correct / current.attempts;
      questionStats.set(key, current);
    }

    const ratings = row.ratings ? safeJson(row.ratings, null)?.ratings : null;
    if (Array.isArray(ratings) && ratings.length) {
      ratedRuns += 1;
      for (const axis of ratings) {
        axisTotals.set(axis.id, (axisTotals.get(axis.id) ?? 0) + axis.score);
      }
    }
  }

  return shapeStats({ overall, byChallenge, questionStats, axisTotals, ratedRuns, sampleSize: recent.length });
}

function shapeStats({ overall, byChallenge, questionStats, axisTotals, ratedRuns, sampleSize }) {
  return {
    started: overall.started ?? 0,
    finished: overall.finished ?? 0,
    passed: overall.passed ?? 0,
    passRate: overall.finished ? (overall.passed ?? 0) / overall.finished : 0,
    avgCorrect: overall.avg_correct ?? 0,
    avgElapsedMs: overall.avg_elapsed ?? 0,
    byChallenge: byChallenge.map((row) => ({
      challengeId: row.challenge_id,
      started: row.started,
      finished: row.finished,
      passed: row.passed ?? 0,
      passRate: row.finished ? (row.passed ?? 0) / row.finished : 0,
      avgCorrect: row.avg_correct ?? 0,
      avgElapsedMs: row.avg_elapsed ?? 0,
    })),
    hardest: [...questionStats.values()]
      .filter((item) => item.attempts >= 3)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 8),
    axes: [...axisTotals.entries()].map(([id, total]) => ({
      id,
      avg: ratedRuns ? total / ratedRuns : 0,
    })),
    sampleSize,
  };
}

// ---------- events ----------

const DAY_MS = 24 * 60 * 60 * 1000;
const EVENT_DAY_OFFSET_HOURS = 8;

export function addEvents(db, list) {
  const insert = db.prepare(
    "INSERT INTO events (at, kind, client_id, challenge_id, payload) VALUES (?, ?, ?, ?, ?)"
  );
  const at = now();
  db.transaction((items) => {
    for (const event of items) {
      insert.run(
        event.at || at,
        event.kind,
        event.clientId || "",
        event.challengeId || null,
        JSON.stringify(event.payload || {})
      );
    }
    return items.length;
  })(list);
  return list.length;
}

export function eventStats(db, days, asOf = new Date()) {
  const offsetMs = EVENT_DAY_OFFSET_HOURS * 60 * 60 * 1000;
  const today = new Date(asOf.getTime() + offsetMs);
  today.setUTCHours(0, 0, 0, 0);
  const firstDay = today.getTime() - (days - 1) * DAY_MS;
  const start = new Date(firstDay - offsetMs).toISOString();
  const end = asOf.toISOString();

  // 在同一个读取事务内汇总，避免并发写入导致事件数和浏览器数口径错开。
  const { rows, activeBrowsers } = db.transaction(() => {
    const rows = db.prepare(
      `SELECT date(at, @offset) AS day, kind,
              CASE WHEN kind = 'board_view' AND json_valid(payload) THEN
                CASE json_extract(payload, '$.view')
                  WHEN 'leaderboard' THEN 'leaderboard'
                  WHEN 'stats' THEN 'stats'
                END
              END AS view,
              COUNT(*) AS count
       FROM events WHERE at >= @start AND at <= @end
       GROUP BY day, kind, view`
    ).all({ start, end, offset: `+${EVENT_DAY_OFFSET_HOURS} hours` });
    const { count: activeBrowsers } = db.prepare(
      `SELECT COUNT(DISTINCT NULLIF(client_id, '')) AS count
       FROM events WHERE at >= ? AND at <= ?`
    ).get(start, end);
    return { rows, activeBrowsers };
  })();

  const dailyCounts = new Map();
  const byKind = new Map();
  const boardViews = { leaderboard: 0, stats: 0 };
  let total = 0;
  for (const { day, kind, view, count } of rows) {
    dailyCounts.set(day, (dailyCounts.get(day) ?? 0) + count);
    byKind.set(kind, (byKind.get(kind) ?? 0) + count);
    if (view) boardViews[view] += count;
    total += count;
  }

  const daily = Array.from({ length: days }, (_, index) => {
    const date = new Date(firstDay + index * DAY_MS).toISOString().slice(0, 10);
    return { date, count: dailyCounts.get(date) ?? 0 };
  });
  return { total, activeBrowsers, daily, byKind, boardViews };
}

export function listEvents(db, { kind = "", limit = 100 } = {}) {
  const rows = kind
    ? db.prepare("SELECT * FROM events WHERE kind = ? ORDER BY at DESC LIMIT ?").all(kind, limit)
    : db.prepare("SELECT * FROM events ORDER BY at DESC LIMIT ?").all(limit);
  return rows.map((row) => ({
    id: row.id,
    at: row.at,
    kind: row.kind,
    clientId: row.client_id,
    challengeId: row.challenge_id,
    payload: safeJson(row.payload, {}),
  }));
}

export { rowToRun };
