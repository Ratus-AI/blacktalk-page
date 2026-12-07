import { DATABASE_PATH, SCHEMA_VERSION } from "../../../lib/db.js";
import { getDb, guard } from "../../../lib/api-helpers.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = guard(async () => {
  const db = getDb();
  const runs = db.prepare("SELECT COUNT(*) AS n FROM runs").get().n;
  const finished = db.prepare("SELECT COUNT(*) AS n FROM runs WHERE status = 'finished'").get().n;
  const events = db.prepare("SELECT COUNT(*) AS n FROM events").get().n;
  return Response.json({
    ok: true,
    database: { path: DATABASE_PATH, schemaVersion: SCHEMA_VERSION },
    counts: { runs, finished, events },
  });
});