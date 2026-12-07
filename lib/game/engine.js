// 游戏规则引擎：抽题、判分、雷达图。纯函数，服务端与测试共用。
import { CHALLENGES } from "./challenges.js";
import {
  AXES,
  BANK_VERSION,
  FAST_RESPONSE_MS,
  PASS_SCORE,
  ROUND_SIZE,
  SLOW_RESPONSE_MS,
} from "./constants.js";
import { QUESTION_BANK } from "./questions.js";
import { normalizeName } from "./text.js";

export {
  AXES,
  BANK_VERSION,
  FAST_RESPONSE_MS,
  PASS_SCORE,
  ROUND_SIZE,
  SLOW_RESPONSE_MS,
  normalizeName,
};

const challengeById = new Map(CHALLENGES.map((item) => [item.id, item]));

export function getChallenge(id) {
  return challengeById.get(id) ?? null;
}

export function listChallenges() {
  return CHALLENGES.map((challenge) => ({
    ...challenge,
    bankSize: bankFor(challenge.id).length,
  }));
}

function bankFor(challengeId) {
  return QUESTION_BANK[challengeId] ?? [];
}

/** 用 crypto 做无偏洗牌，避免 Math.random 在短牌堆上的可预测性。 */
export function shuffled(items) {
  const result = [...items];
  const buffer = new Uint32Array(1);
  for (let i = result.length - 1; i > 0; i -= 1) {
    const count = i + 1;
    const limit = 0x1_0000_0000 - (0x1_0000_0000 % count);
    do {
      crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);
    const next = buffer[0] % count;
    [result[i], result[next]] = [result[next], result[i]];
  }
  return result;
}

/**
 * 按档位抽 10 题：先足量陷阱题，再补普通题，最后尽量覆盖五项能力。
 * previousIds 是同一设备上一轮做过的题，够用时优先避开。
 */
export function pickDeck(challengeId, previousIds = []) {
  const challenge = getChallenge(challengeId);
  if (!challenge) return null;
  const steps = bankFor(challengeId);
  if (steps.length < ROUND_SIZE) return null;

  const previous = new Set(previousIds);
  const available = [];
  const pick = (isTrap, count) => {
    const pool = steps.filter((step) => step.isTrap === isTrap);
    const fresh = pool.filter((step) => !previous.has(step.id));
    const eligible = shuffled(fresh.length >= count ? fresh : pool);
    available.push(...eligible);
    return eligible.slice(0, count);
  };

  const traps = Math.min(challenge.trapCount, steps.filter((step) => step.isTrap).length);
  const selected = [...pick(true, traps), ...pick(false, ROUND_SIZE - traps)];

  const covered = ensureSkillCoverage(selected, available);

  if (covered.length !== ROUND_SIZE) return null;
  return shuffled(covered).map((step) => ({ id: step.id, order: shuffled([0, 1, 2]) }));
}

/**
 * 能力覆盖：某条轴无人覆盖时，找一道同陷阱属性、能补位的题替换。
 * 抽出来是为了能用手写题集单测补位与「无候选」两条分支。
 */
export function ensureSkillCoverage(selected, available) {
  const result = [...selected];
  const skills = AXES.filter((axis) => axis.id !== "reaction").map((axis) => axis.id);
  for (const skill of skills) {
    if (result.some((step) => step.skills.includes(skill))) continue;
    const covered = skills.filter((axis) => result.some((step) => step.skills.includes(axis)));
    const replacementIndex = (candidate) =>
      result.findIndex((current, index) =>
        current.isTrap === candidate.isTrap &&
        covered.every(
          (axis) =>
            candidate.skills.includes(axis) ||
            result.some((step, other) => other !== index && step.skills.includes(axis))
        )
      );
    const candidate = available.find(
      (step) => step.skills.includes(skill) && !result.includes(step) && replacementIndex(step) !== -1
    );
    if (candidate) result[replacementIndex(candidate)] = candidate;
  }
  return result;
}

/** 题库里的原始题面 + 本轮选项顺序。入口只信任服务端存的 deck。 */
export function resolveDeck(challengeId, deck) {
  const steps = new Map(bankFor(challengeId).map((step) => [step.id, step]));
  return deck.map(({ id, order }) => {
    const step = steps.get(id);
    if (!step || !Array.isArray(order) || order.length !== 3) return null;
    return { ...step, choices: order.map((index) => step.choices[index]) };
  });
}

export function isValidDeck(challengeId, deck) {
  if (!Array.isArray(deck) || deck.length !== ROUND_SIZE) return false;
  if (new Set(deck.map((item) => item?.id)).size !== ROUND_SIZE) return false;
  return resolveDeck(challengeId, deck).every((step) => Boolean(step));
}

/** 给客户端的当前题面：不含正确答案、credit、isTrap。 */
export function publicQuestion(step) {
  if (!step) return null;
  return {
    title: step.title,
    message: step.message,
    terms: step.terms,
    choices: step.choices.map((choice) => ({ label: choice.label })),
  };
}

/** 已作答题目的复盘数据。 */
export function publicEntry(step, answer, number) {
  const choice = step.choices[answer.choiceIndex];
  const correctIndex = step.choices.findIndex((item) => item.correct);
  return {
    number,
    isTrap: step.isTrap,
    title: step.title,
    message: step.message,
    terms: step.terms,
    breakdown: step.breakdown,
    choiceLabel: choice.label,
    choiceIndex: answer.choiceIndex,
    isCorrect: Boolean(choice.correct),
    why: choice.why,
    correctIndex,
    correctLabel: step.choices[correctIndex]?.label ?? "",
    elapsedMs: answer.elapsedMs,
  };
}

export function evaluateRun(challengeId, deck, answers) {
  const steps = resolveDeck(challengeId, deck);
  const entries = answers.map((answer, index) => {
    const step = steps[index];
    if (!step || !Number.isInteger(answer?.choiceIndex) || !step.choices[answer.choiceIndex]) return null;
    const choice = step.choices[answer.choiceIndex];
    return {
      number: index + 1,
      step,
      choice,
      choiceIndex: answer.choiceIndex,
      elapsedMs: answer.elapsedMs,
      isCorrect: Boolean(choice.correct),
    };
  });
  const valid = entries.filter(Boolean);
  const correct = valid.filter((entry) => entry.isCorrect).length;
  const trapsCorrect = valid.filter((entry) => entry.isCorrect && entry.step.isTrap).length;
  return {
    entries: valid,
    correct,
    trapsCorrect,
    passed: correct >= PASS_SCORE,
    complete: valid.length === ROUND_SIZE,
  };
}

export function radar(entries) {
  const durations = entries.map((entry) => entry.elapsedMs).sort((a, b) => a - b);
  const middle = Math.floor(durations.length / 2);
  let medianMs = durations[middle] ?? 0;
  if (middle > 0 && durations.length % 2 === 0) medianMs = (medianMs + durations[middle - 1]) / 2;

  const ratings = AXES.map((axis) => {
    if (axis.id === "reaction") {
      const speed = (SLOW_RESPONSE_MS - medianMs) / (SLOW_RESPONSE_MS - FAST_RESPONSE_MS);
      const score = durations.length ? Math.round(100 * Math.min(1, Math.max(0, speed))) : 0;
      return { ...axis, score };
    }
    const relevant = entries.filter((entry) => entry.step.skills.includes(axis.id));
    const credit = relevant.reduce((sum, entry) => {
      if (entry.isCorrect) return sum + 1;
      return sum + (entry.choice.credit?.includes(axis.id) ? 0.5 : 0);
    }, 0);
    return { ...axis, score: relevant.length ? Math.round((100 * credit) / relevant.length) : 0 };
  });

  return { ratings, medianMs };
}