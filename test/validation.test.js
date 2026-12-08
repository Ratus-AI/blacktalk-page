import test from "node:test";
import assert from "node:assert/strict";
import { validateAnswer, validateCreateRun, validateEvents, validateLeaderboardQuery } from "../lib/validation.js";

test("新建对局校验", () => {
  assert.equal(validateCreateRun({ challengeId: "normal" }).ok, true);
  assert.equal(validateCreateRun({ challengeId: "hard", clientId: "abc-123" }).ok, true);
  assert.equal(validateCreateRun({ challengeId: "nightmare" }).ok, false);
  assert.equal(validateCreateRun({ challengeId: "normal", clientId: "有空格" }).ok, false);
  assert.equal(validateCreateRun({ challengeId: "normal", playerName: 42 }).ok, false);
  const checked = validateCreateRun({ challengeId: "normal", playerName: null });
  assert.equal(checked.ok, true);
  assert.equal(checked.value.playerName, "");
});

test("作答校验", () => {
  assert.equal(validateAnswer({ choiceIndex: 0, elapsedMs: 0 }).ok, true);
  assert.equal(validateAnswer({ choiceIndex: 2, elapsedMs: 1234.6 }).value.elapsedMs, 1235);
  assert.equal(validateAnswer({ choiceIndex: 3, elapsedMs: 100 }).ok, false);
  assert.equal(validateAnswer({ choiceIndex: -1, elapsedMs: 100 }).ok, false);
  assert.equal(validateAnswer({ choiceIndex: 1.5, elapsedMs: 100 }).ok, false);
  assert.equal(validateAnswer({ choiceIndex: 1, elapsedMs: -5 }).ok, false);
  assert.equal(validateAnswer({ choiceIndex: 1, elapsedMs: 600_001 }).ok, false);
});

test("埋点校验：非法 kind 整批拒收", () => {
  const good = validateEvents({ events: [{ kind: "run_start", clientId: "abc" }] });
  assert.equal(good.ok, true);
  assert.equal(good.value.length, 1);
  for (const kind of ["rules_open", "board_view", "share_link"]) {
    assert.equal(validateEvents({ events: [{ kind }] }).ok, true, `${kind} 应为合法埋点`);
  }

  const bad = validateEvents({
    events: [
      { kind: "run_start" },
      { kind: "drop_database" },
    ],
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.errors.length, 1);

  const many = validateEvents({ events: Array.from({ length: 51 }, () => ({ kind: "answer" })) });
  assert.equal(many.ok, false);

  const tooBig = validateEvents({
    events: [{ kind: "answer", payload: { text: "x".repeat(2_100) } }],
  });
  assert.equal(tooBig.ok, false);

  assert.equal(validateEvents({ events: [{ kind: "answer", clientId: "bad id" }] }).ok, false);
  assert.equal(validateEvents({ events: [{ kind: "answer", challengeId: "nope" }] }).ok, false);
  const nonObjectPayload = validateEvents({ events: [{ kind: "answer", payload: "text" }] });
  assert.equal(nonObjectPayload.ok, true);
  assert.deepEqual(nonObjectPayload.value[0].payload, {});
});

test("榜单查询校验", () => {
  const params = (query) => new URLSearchParams(query);
  assert.equal(validateLeaderboardQuery(params("")).value.limit, 20);
  assert.equal(validateLeaderboardQuery(params("?challengeId=hard&limit=5")).value.challengeId, "hard");
  assert.equal(validateLeaderboardQuery(params("?limit=0")).ok, false);
  assert.equal(validateLeaderboardQuery(params("?limit=101")).ok, false);
  assert.equal(validateLeaderboardQuery(params("?challengeId=impossible")).ok, false);
});