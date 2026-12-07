import { leaderboard } from "../../../lib/db.js";
import { badRequest, getDb, guard } from "../../../lib/api-helpers.js";
import { validateLeaderboardQuery } from "../../../lib/validation.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 榜单：只暴露昵称、分数、用时，不带 clientId。 */
export const GET = guard(async (req) => {
  const checked = validateLeaderboardQuery(new URL(req.url).searchParams);
  if (!checked.ok) return badRequest(checked.errors);

  const { challengeId, limit } = checked.value;
  const rows = leaderboard(getDb(), { challengeId, limit });
  return Response.json({
    ok: true,
    entries: rows.map((run, index) => ({
      rank: index + 1,
      id: run.id,
      name: run.playerName,
      challengeId: run.challengeId,
      correct: run.correct,
      trapsCorrect: run.trapsCorrect,
      total: 10,
      passed: run.passed,
      elapsedMs: run.elapsedMs,
      finishedAt: run.finishedAt,
    })),
  });
});