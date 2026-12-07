import { stats } from "../../../lib/db.js";
import { getDb, guard } from "../../../lib/api-helpers.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 聚合口径：完成局数、通过率、雷达均值、最常答错的题。 */
export const GET = guard(async () => {
  return Response.json({ ok: true, stats: stats(getDb()) });
});