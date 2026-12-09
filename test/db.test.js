import test from "node:test";
import assert from "node:assert/strict";
import {
  addEvents,
  appendAnswer,
  advanceRun,
  createRun,
  eventStats,
  finishRun,
  getRun,
  leaderboard,
  listClientRuns,
  listEvents,
  openDatabase,
  previousDeckIds,
  rankOf,
  stats,
} from "../lib/db.js";
import { ROUND_SIZE, getChallenge, pickDeck, resolveDeck } from "../lib/game/engine.js";

function startRun(db, challengeId, { clientId = "", name = "Lucy", deck = null } = {}) {
  return createRun(db, {
    clientId,
    playerName: name,
    challengeId,
    deck: deck ?? pickDeck(challengeId),
  });
}

function answerAll(db, run, { wrong = false, elapsedMs = 1_000 } = {}) {
  const steps = resolveDeck(run.challengeId, run.deck);
  for (let index = 0; index < ROUND_SIZE; index += 1) {
    const correctIndex = steps[index].choices.findIndex((choice) => choice.correct);
    const choiceIndex = wrong ? (correctIndex + 1) % 3 : correctIndex;
    const appended = appendAnswer(db)(run.id, { choiceIndex, elapsedMs });
    assert.equal(appended.ok, true, `第 ${index + 1} 题应能作答`);
    const advanced = advanceRun(db)(run.id);
    assert.equal(advanced.ok, true, `第 ${index + 1} 题应能翻页`);
  }
}

test("对局生命周期：作答 → 翻页 → 结算", () => {
  const db = openDatabase(":memory:");
  const run = startRun(db, "normal");
  assert.equal(run.position, 0);
  assert.equal(run.status, "playing");

  const early = advanceRun(db)(run.id);
  assert.equal(early.ok, false, "没作答不能翻页");
  assert.equal(early.error, "not_answered");

  assert.equal(run.status, "playing");

  const first = appendAnswer(db)(run.id, { choiceIndex: 0, elapsedMs: 900 });
  assert.equal(first.ok, true);
  const again = appendAnswer(db)(run.id, { choiceIndex: 1, elapsedMs: 900 });
  assert.equal(again.ok, false, "同一题不能答两次");
  assert.equal(again.error, "already_answered");

  const advanced = advanceRun(db)(run.id);
  assert.equal(advanced.ok, true);
  assert.equal(getRun(db, run.id).position, 1);

  const runner = startRun(db, "normal");
  assert.equal(finishRun(db)(runner.id).error, "incomplete");
  answerAll(db, runner);
  const finished = finishRun(db)(runner.id);
  assert.equal(finished.ok, true);
  const result = finished.run;
  assert.equal(result.status, "finished");
  assert.equal(result.correct, ROUND_SIZE);
  assert.equal(result.passed, true);
  assert.equal(result.trapsCorrect, getChallenge("normal").trapCount);
  assert.ok(result.finishedAt);
  assert.equal(result.ratings.ratings.length, 6);

  const idempotent = finishRun(db)(runner.id);
  assert.equal(idempotent.ok, true);
  assert.equal(idempotent.run.correct, ROUND_SIZE);
  assert.equal(rankOf(db, result), 1);
});

test("榜单排序与名次：同分看用时", () => {
  const db = openDatabase(":memory:");
  const slow = startRun(db, "friendly", { name: "慢同学" });
  answerAll(db, slow, { elapsedMs: 8_000 });
  const slowDone = finishRun(db)(slow.id).run;

  const fast = startRun(db, "friendly", { name: "快同学" });
  answerAll(db, fast, { elapsedMs: 2_000 });
  const fastDone = finishRun(db)(fast.id).run;

  assert.equal(rankOf(db, fastDone), 1);
  assert.equal(rankOf(db, slowDone), 2);

  const board = leaderboard(db, { challengeId: "friendly", limit: 10 });
  assert.deepEqual(board.map((run) => run.playerName), ["快同学", "慢同学"]);
  assert.equal(board[0].elapsedMs, 20_000);

  const filtered = leaderboard(db, { challengeId: "hard" });
  assert.equal(filtered.length, 0);
});

test("统计：通过率、雷达均值与最常答错的题", () => {
  const db = openDatabase(":memory:");
  const sharedDeck = pickDeck("hard");
  for (let index = 0; index < 3; index += 1) {
    const run = startRun(db, "hard", { name: `考生${index}`, deck: sharedDeck });
    answerAll(db, run, { wrong: true, elapsedMs: 12_000 });
    finishRun(db)(run.id);
  }

  const summary = stats(db);
  assert.equal(summary.started, 3);
  assert.equal(summary.finished, 3);
  assert.equal(summary.passed, 0);
  assert.equal(summary.passRate, 0);
  assert.equal(summary.avgCorrect, 0);
  assert.equal(summary.byChallenge[0].challengeId, "hard");
  assert.ok(summary.hardest.length > 0);
  assert.equal(summary.hardest[0].attempts, 3);
  assert.equal(summary.hardest[0].accuracy, 0);
  assert.equal(summary.axes.length, 6);
  assert.ok(summary.axes.every((axis) => axis.avg >= 0));
});

test("按设备列出对局，空 clientId 返回空数组", () => {
  const db = openDatabase(":memory:");
  startRun(db, "friendly", { clientId: "device-a", name: "甲" });
  startRun(db, "normal", { clientId: "device-a", name: "乙" });
  startRun(db, "hard", { clientId: "device-b", name: "丙" });

  assert.equal(listClientRuns(db, "device-a").length, 2);
  assert.equal(listClientRuns(db, "device-a", 1).length, 1);
  assert.deepEqual(listClientRuns(db, ""), []);
  assert.deepEqual(new Set(listClientRuns(db, "device-a").map((run) => run.playerName)), new Set(["甲", "乙"]));
});

test("未结算对局不进榜单，rankOf 返回 null", () => {
  const db = openDatabase(":memory:");
  const playing = startRun(db, "friendly", { name: "进行中" });
  assert.equal(rankOf(db, playing), null);
  assert.equal(leaderboard(db, { challengeId: "friendly" }).length, 0);

  const done = startRun(db, "friendly", { name: "已结算" });
  answerAll(db, done);
  const finished = finishRun(db)(done.id).run;
  assert.equal(leaderboard(db, { limit: 10 }).length, 1);
  assert.equal(leaderboard(db, { limit: 10 })[0].playerName, "已结算");
  assert.equal(rankOf(db, finished), 1);
});

test("同设备上一轮的题会记录在主档里", () => {
  const db = openDatabase(":memory:");
  const deck = pickDeck("normal");
  startRun(db, "normal", { clientId: "client-a", deck });
  const ids = previousDeckIds(db, "client-a", "normal");
  assert.equal(ids.length, ROUND_SIZE);
  assert.deepEqual(new Set(ids), new Set(deck.map((item) => item.id)));
  assert.deepEqual(previousDeckIds(db, "client-b", "normal"), []);
});

test("损坏的 JSON 字段回落到空值，不炸列表", () => {
  const db = openDatabase(":memory:");
  const run = startRun(db, "friendly");
  db.prepare("UPDATE runs SET deck = '{not-json', answers = 'not-json' WHERE id = ?").run(run.id);
  const broken = getRun(db, run.id);
  assert.deepEqual(broken.deck, []);
  assert.deepEqual(broken.answers, []);
  assert.equal(broken.ratings, null);
});

test("埋点写入与按 kind 查询", () => {
  const db = openDatabase(":memory:");
  const inserted = addEvents(db, [
    { kind: "run_start", clientId: "c1", challengeId: "normal", payload: { a: 1 } },
    { kind: "run_finish", clientId: "c1", challengeId: "normal" },
  ]);
  assert.equal(inserted, 2);
  assert.equal(listEvents(db).length, 2);
  const only = listEvents(db, { kind: "run_finish" });
  assert.equal(only.length, 1);
  assert.equal(only[0].payload.constructor, Object);
  assert.equal(getRun(db, "missing"), undefined);
});

test("埋点看板按 UTC+8 切日、浏览器去重并区分浏览页面", () => {
  const db = openDatabase(":memory:");
  const asOf = new Date("2026-12-09T16:00:00.000Z");
  const empty = eventStats(db, 7, asOf);
  assert.equal(empty.total, 0);
  assert.equal(empty.activeBrowsers, 0);
  assert.equal(empty.daily.length, 7);
  assert.ok(empty.daily.every(({ count }) => count === 0));

  addEvents(db, [
    { at: "2026-12-03T15:59:59.999Z", kind: "run_start", clientId: "older-browser" },
    { at: "2026-12-03T16:00:00.000Z", kind: "run_start", clientId: "browser-a" },
    { at: "2026-12-09T15:59:59.999Z", kind: "answer", clientId: "browser-a" },
    { at: "2026-12-09T16:00:00.000Z", kind: "board_view", clientId: "browser-b", payload: { view: "leaderboard" } },
    { at: "2026-12-09T16:00:00.000Z", kind: "board_view", payload: { view: "stats" } },
    { at: "2026-12-09T16:00:00.001Z", kind: "share_link", clientId: "future-browser" },
  ]);
  db.prepare("INSERT INTO events (at, kind, payload) VALUES (?, 'board_view', '{')").run(asOf.toISOString());

  const week = eventStats(db, 7, asOf);
  assert.equal(week.total, 5);
  assert.equal(week.activeBrowsers, 2);
  assert.deepEqual(week.daily[0], { date: "2026-12-04", count: 1 });
  assert.deepEqual(week.daily.slice(-2), [{ date: "2026-12-09", count: 1 }, { date: "2026-12-10", count: 3 }]);
  assert.deepEqual(Object.fromEntries(week.byKind), { run_start: 1, answer: 1, board_view: 3 });
  assert.deepEqual(week.boardViews, { leaderboard: 1, stats: 1 });

  const month = eventStats(db, 30, asOf);
  assert.equal(month.daily.length, 30);
  assert.equal(month.total, week.total + 1);
  assert.equal(month.activeBrowsers, week.activeBrowsers + 1);
});
