import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceRun,
  appendAnswer,
  createRun,
  finishRun,
  getRun,
  openDatabase,
  rankOf,
} from "../lib/db.js";
import { ROUND_SIZE, pickDeck, resolveDeck } from "../lib/game/engine.js";
import { buildRunPayload, isCompatibleRun } from "../lib/run-service.js";

function freshRun(db, challengeId = "normal", name = "Lucy") {
  return createRun(db, {
    clientId: "c1",
    playerName: name,
    challengeId,
    deck: pickDeck(challengeId),
  });
}

function answerCorrectly(db, run, index) {
  const step = resolveDeck(run.challengeId, run.deck)[index];
  const choiceIndex = step.choices.findIndex((choice) => choice.correct);
  appendAnswer(db)(run.id, { choiceIndex, elapsedMs: 3_000 });
  advanceRun(db)(run.id);
}

test("未答题目只给题面，已答题给复盘，答案和 credit 不下发", () => {
  const db = openDatabase(":memory:");
  const run = freshRun(db, "normal");
  const payload = buildRunPayload(run);

  assert.equal(payload.position, 0);
  assert.equal(payload.entries.length, 0);
  assert.equal(payload.question.choices.length, 3);
  assert.equal(payload.question.isTrap, undefined);
  assert.equal(payload.question.choices[0].correct, undefined);

  const firstStep = resolveDeck(run.challengeId, run.deck)[0];
  appendAnswer(db)(run.id, {
    choiceIndex: firstStep.choices.findIndex((choice) => choice.correct),
    elapsedMs: 3_000,
  });
  const justAnswered = buildRunPayload(getRun(db, run.id));
  assert.equal(justAnswered.position, 0);
  assert.equal(justAnswered.entries.length, 1);
  assert.equal(justAnswered.result, null);

  advanceRun(db)(run.id);
  const afterFirst = buildRunPayload(getRun(db, run.id));
  assert.equal(afterFirst.position, 1);
  assert.equal(afterFirst.entries.length, 1);
  const entry = afterFirst.entries[0];
  assert.equal(entry.number, 1);
  assert.equal(entry.isCorrect, true);
  assert.ok(entry.message.length > 0);
  assert.ok(entry.breakdown.length > 0);
  assert.ok(entry.correctLabel.length > 0);
  assert.equal(entry.correctIndex >= 0, true);
  assert.equal(afterFirst.question.title.length > 0, true);
});

test("结算后载荷带结果、名次，且不再提供题面", () => {
  const db = openDatabase(":memory:");
  const run = freshRun(db, "friendly", "阿蒙");
  for (let index = 0; index < ROUND_SIZE; index += 1) answerCorrectly(db, run, index);
  const finished = finishRun(db)(run.id).run;
  const payload = buildRunPayload(finished, { rank: rankOf(db, finished) });

  assert.equal(payload.status, "finished");
  assert.equal(payload.question, null);
  assert.equal(payload.entries.length, ROUND_SIZE);
  assert.equal(payload.result.correct, ROUND_SIZE);
  assert.equal(payload.result.passed, true);
  assert.equal(payload.result.rank, 1);
  assert.equal(payload.result.ratings.length, 6);
  assert.equal(payload.result.total, ROUND_SIZE);
  assert.equal(payload.challenge.id, "friendly");
  assert.equal(isCompatibleRun(finished), true);
});

test("题库版本不匹配的旧对局拒绝继续", () => {
  const db = openDatabase(":memory:");
  const run = freshRun(db);
  assert.equal(isCompatibleRun({ ...run, bankVersion: 999 }), false);
  assert.equal(isCompatibleRun({ ...run, deck: [] }), false);
  assert.equal(isCompatibleRun({ ...run, deck: [{ id: "nope", order: [0, 1, 2] }] }), false);
});

