import test from "node:test";
import assert from "node:assert/strict";
import { CHALLENGES } from "../lib/game/challenges.js";
import {
  PASS_SCORE,
  ROUND_SIZE,
  evaluateRun,
  ensureSkillCoverage,
  getChallenge,
  isValidDeck,
  normalizeName,
  pickDeck,
  listChallenges,
  publicQuestion,
  radar,
  resolveDeck,
} from "../lib/game/engine.js";
import { formatDuration } from "../lib/game/text.js";

test("难度列表带题库规模", () => {
  const list = listChallenges();
  assert.equal(list.length, 3);
  for (const item of list) {
    assert.equal(item.bankSize, 50);
    assert.equal(item.legacyQuestions, undefined);
  }
  assert.equal(pickDeck("does-not-exist"), null);
});

test("三档难度与题库规模对齐", () => {
  assert.equal(CHALLENGES.length, 3);
  for (const challenge of CHALLENGES) {
    assert.deepEqual(getChallenge(challenge.id), challenge);
    const deck = pickDeck(challenge.id);
    assert.equal(deck.length, ROUND_SIZE, `${challenge.id} 应该发 10 道题`);
    assert.equal(new Set(deck.map((item) => item.id)).size, ROUND_SIZE);
    assert.ok(isValidDeck(challenge.id, deck));

    const steps = resolveDeck(challenge.id, deck);
    const traps = steps.filter((step) => step.isTrap).length;
    assert.equal(traps, challenge.trapCount, `${challenge.id} 陷阱题数量应等于 ${challenge.trapCount}`);
    for (const step of steps) {
      assert.equal(step.choices.length, 3);
      assert.equal(new Set(step.choices.map((choice) => choice.label)).size, 3);
    }
  }
});

test("再挑战会避开上一轮的题", () => {
  const first = pickDeck("normal");
  const previousIds = first.map((item) => item.id);
  const second = pickDeck("normal", previousIds);
  const overlap = second.filter((item) => previousIds.includes(item.id));
  assert.equal(overlap.length, 0);
});

test("题面不泄露答案、credit 和陷阱标记", () => {
  const steps = resolveDeck("hard", pickDeck("hard"));
  const question = publicQuestion(steps[0]);
  assert.equal(question.isTrap, undefined);
  assert.equal(question.breakdown, undefined);
  for (const choice of question.choices) {
    assert.deepEqual(Object.keys(choice), ["label"]);
  }
});

test("全对得满分并通过", () => {
  const deck = pickDeck("friendly");
  const steps = resolveDeck("friendly", deck);
  const answers = steps.map((step) => ({
    choiceIndex: step.choices.findIndex((choice) => choice.correct),
    elapsedMs: 4_000,
  }));
  const result = evaluateRun("friendly", deck, answers);
  assert.equal(result.complete, true);
  assert.equal(result.correct, ROUND_SIZE);
  assert.equal(result.trapsCorrect, 2);
  assert.ok(result.passed);
  assert.ok(result.correct >= PASS_SCORE);
});

test("答错不通过，错选 credit 给部分能力分", () => {
  const deck = pickDeck("normal");
  const steps = resolveDeck("normal", deck);
  const answers = steps.map((step) => ({
    choiceIndex: step.choices.findIndex((choice) => !choice.correct),
    elapsedMs: 60_000,
  }));
  const result = evaluateRun("normal", deck, answers);
  assert.equal(result.correct, 0);
  assert.equal(result.passed, false);

  const { ratings, medianMs } = radar(result.entries);
  assert.equal(medianMs, 60_000);
  assert.equal(ratings.find((axis) => axis.id === "reaction").score, 0);
  assert.equal(ratings.length, 6);
  for (const axis of ratings) {
    assert.ok(axis.score >= 0 && axis.score <= 100);
  }
});

test("每题 10 秒内反应满分，50 秒为 0", () => {
  const deck = pickDeck("friendly");
  const steps = resolveDeck("friendly", deck);
  const answersFor = (elapsedMs) =>
    steps.map((step) => ({
      choiceIndex: step.choices.findIndex((choice) => choice.correct),
      elapsedMs,
    }));
  const fast = radar(evaluateRun("friendly", deck, answersFor(5_000)).entries);
  const slow = radar(evaluateRun("friendly", deck, answersFor(50_000)).entries);
  assert.equal(fast.ratings.find((axis) => axis.id === "reaction").score, 100);
  assert.equal(slow.ratings.find((axis) => axis.id === "reaction").score, 0);
});

test("能力补位：缺轴时替换同陷阱属性的题", () => {
  const selected = [
    { id: "a", isTrap: false, skills: ["solve", "goal"] },
    { id: "b", isTrap: false, skills: ["solve", "logic"] },
    { id: "e", isTrap: false, skills: ["solve", "goal", "logic"] },
  ];
  const available = [
    { id: "c", isTrap: false, skills: ["depth"] },
    { id: "d", isTrap: true, skills: ["ownership"] },
  ];
  const result = ensureSkillCoverage(selected, available);
  assert.equal(result.length, 3);
  assert.ok(result.some((step) => step.id === "c"), "depth 应该补进来");
  assert.equal(result.filter((step) => step.isTrap).length, 0, "不能混入不同陷阱属性的题");
});

test("能力补位：没有同属性候选时保持原样", () => {
  const selected = [{ id: "a", isTrap: false, skills: ["solve"] }];
  const available = [{ id: "b", isTrap: true, skills: ["depth"] }];
  assert.deepEqual(ensureSkillCoverage(selected, available), selected);
});

test("四十轮抽题都覆盖五项能力轴", () => {
  const skills = ["solve", "depth", "goal", "logic", "ownership"];
  for (let round = 0; round < 40; round += 1) {
    const steps = resolveDeck("hard", pickDeck("hard"));
    for (const skill of skills) {
      assert.ok(steps.some((step) => step.skills.includes(skill)), `第 ${round + 1} 轮缺少 ${skill}`);
    }
  }
});

test("时长格式化", () => {
  assert.equal(formatDuration(0), "0:00.0");
  assert.equal(formatDuration(61_234), "1:01.2");
  assert.equal(formatDuration(-100), "0:00.0");
  assert.equal(formatDuration("bad"), "0:00.0");
});

test("昵称归一", () => {
  assert.equal(normalizeName("  Lucy  "), "Lucy");
  assert.equal(normalizeName(""), "Lucy");
  assert.equal(normalizeName("一二三四五六七八九十一二三四五六七八九十一"), "一二三四五六七八九十一二三四五六七八九十");
  assert.equal(normalizeName("a\u0000b"), "ab");
});