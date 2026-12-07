import { advanceRun, getRun, rankOf } from "../../../../../lib/db.js";
import { conflict, getDb, guard, notFound } from "../../../../../lib/api-helpers.js";
import { buildRunPayload, isCompatibleRun } from "../../../../../lib/run-service.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 进入下一题。必须先把当前题答完，否则 409 —— 这样「已答未翻页」和
 * 「题目序号」是两份独立状态，刷新后仍能停在复盘态。
 */
export const POST = guard(async (_req, { params }) => {
  const { id } = await params;
  const db = getDb();
  const run = getRun(db, id);
  if (!run) return notFound();
  if (!isCompatibleRun(run)) return conflict("bank_mismatch");
  if (run.status !== "playing") return conflict("already_finished");

  const result = advanceRun(db)(id);
  if (!result.ok) return conflict(result.error);

  return Response.json({
    ok: true,
    run: buildRunPayload(result.run, { rank: rankOf(db, result.run) }),
  });
});