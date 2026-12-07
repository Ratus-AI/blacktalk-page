import { addEvents } from "../../../lib/db.js";
import { badRequest, getDb, guard } from "../../../lib/api-helpers.js";
import { validateEvents } from "../../../lib/validation.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = guard(async (req) => {
  const body = await req.json().catch(() => null);
  const checked = validateEvents(body);
  if (!checked.ok) return badRequest(checked.errors);
  const inserted = addEvents(getDb(), checked.value);
  return Response.json({ ok: true, inserted }, { status: 201 });
});