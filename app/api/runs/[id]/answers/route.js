import { appendAnswer, getRun, rankOf } from "../../../../../lib/db.js";
import { badRequest, conflict, getDb, guard, notFound } from "../../../../../lib/api-helpers.js";
import { buildRunPayload, isCompatibleRun } from "../../../../../lib/run-service.js";
import { validateAnswer } from "../../../../../lib/validation.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 提交一道题的选择。位置由服务端按已答数量推导，顺序错位直接 409，
 * 刷分或重放同一条答案不会多拿分。
 */
export const POST = guard(async (req, { params }) => {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const checked = validateAnswer(body);
  if (!checked.ok) return badRequest(checked.errors);

  const db = getDb();
  const run = getRun(db, id);
  if (!run) return notFound();
  if (!isCompatibleRun(run)) return conflict("bank_mismatch");
  if (run.status !== "playing") return conflict("already_finished");

  const result = appendAnswer(db)(id, {
    choiceIndex: checked.value.choiceIndex,
    elapsedMs: checked.value.elapsedMs,
  });
  if (!result.ok) return conflict(result.error);

  return Response.json(
    { ok: true, run: buildRunPayload(result.run, { rank: rankOf(db, result.run) }) },
    { status: 201 }
  );
});