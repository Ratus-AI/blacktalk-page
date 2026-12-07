import { finishRun, getRun, rankOf } from "../../../../../lib/db.js";
import { conflict, getDb, guard, notFound } from "../../../../../lib/api-helpers.js";
import { buildRunPayload, isCompatibleRun } from "../../../../../lib/run-service.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 结算：分数、陷阱题数、雷达图全部由服务端按 deck + answers 复算。幂等。 */
export const POST = guard(async (_req, { params }) => {
  const { id } = await params;
  const db = getDb();
  const run = getRun(db, id);
  if (!run) return notFound();
  if (!isCompatibleRun(run)) return conflict("bank_mismatch");

  const result = finishRun(db)(id);
  if (!result.ok) return conflict(result.error);

  return Response.json({
    ok: true,
    run: buildRunPayload(result.run, { rank: rankOf(db, result.run) }),
  });
});