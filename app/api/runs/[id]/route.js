import { getRun, rankOf } from "../../../../lib/db.js";
import { getDb, guard, notFound, conflict } from "../../../../lib/api-helpers.js";
import { buildRunPayload, isCompatibleRun } from "../../../../lib/run-service.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 读取一轮对局（刷新 / 继续上次都走这里）。已答题目带复盘，未答题只给题面。 */
export const GET = guard(async (_req, { params }) => {
  const { id } = await params;
  const db = getDb();
  const run = getRun(db, id);
  if (!run) return notFound();
  if (!isCompatibleRun(run)) return conflict("bank_mismatch");
  return Response.json({
    ok: true,
    run: buildRunPayload(run, { rank: rankOf(db, run) }),
  });
});