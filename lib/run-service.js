// 把数据库里的对局行转成前端能直接渲染的结构：题面隐藏答案，已答题目只给复盘。
import {
  BANK_VERSION,
  PASS_SCORE,
  ROUND_SIZE,
  evaluateRun,
  getChallenge,
  publicEntry,
  publicQuestion,
  radar,
  resolveDeck,
} from "./game/engine.js";

/** deck 与当前题库版本是否兼容；换题库后旧存档应提示重开。 */
export function isCompatibleRun(run) {
  if (!run || run.bankVersion !== BANK_VERSION) return false;
  const steps = resolveDeck(run.challengeId, run.deck);
  return steps.length === ROUND_SIZE && steps.every(Boolean);
}

export function buildRunPayload(run, { rank = null } = {}) {
  const challenge = getChallenge(run.challengeId);
  const steps = resolveDeck(run.challengeId, run.deck);
  const position = Math.min(run.position, ROUND_SIZE);

  const entries = run.answers
    .slice(0, Math.min(position + 1, ROUND_SIZE))
    .map((answer, index) => publicEntry(steps[index], answer, index + 1));

  const question =
    run.status === "playing" && position < ROUND_SIZE ? publicQuestion(steps[position]) : null;

  let result = null;
  if (run.status === "finished") {
    const evaluation = evaluateRun(run.challengeId, run.deck, run.answers);
    const ratings = run.ratings?.ratings ?? radar(evaluation.entries).ratings;
    result = {
      correct: evaluation.correct,
      trapsCorrect: evaluation.trapsCorrect,
      passed: evaluation.passed,
      total: ROUND_SIZE,
      passScore: PASS_SCORE,
      ratings,
      medianMs: run.ratings?.medianMs ?? radar(evaluation.entries).medianMs,
      elapsedMs: run.elapsedMs,
      rank,
    };
  }

  return {
    id: run.id,
    playerName: run.playerName,
    challengeId: run.challengeId,
    challenge: challenge && {
      id: challenge.id,
      title: challenge.title,
      boss: challenge.boss,
      difficulty: challenge.difficulty,
      description: challenge.description,
      trapCount: challenge.trapCount,
    },
    status: run.status,
    position,
    total: ROUND_SIZE,
    passScore: PASS_SCORE,
    entries,
    question,
    result,
    createdAt: run.createdAt,
    finishedAt: run.finishedAt,
  };
}