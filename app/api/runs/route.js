import { createRun, listClientRuns, previousDeckIds } from "../../../lib/db.js";
import { getDb, guard, badRequest } from "../../../lib/api-helpers.js";
import { buildRunPayload } from "../../../lib/run-service.js";
import { pickDeck, normalizeName, BANK_VERSION, ROUND_SIZE } from "../../../lib/game/engine.js";
import { CLIENT_ID_PATTERN, validateCreateRun } from "../../../lib/validation.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 新建一轮挑战。发牌在服务端完成：客户端只拿到题面，拿不到正确答案。
 * 同一设备 + 同一难度会尽量避开上一轮的 10 道题。
 */
export const POST = guard(async (req) => {
  const body = await req.json().catch(() => null);
  const checked = validateCreateRun(body);
  if (!checked.ok) return badRequest(checked.errors);

  const { challengeId, playerName, clientId } = checked.value;
  const db = getDb();
  const previousIds = previousDeckIds(db, clientId, challengeId);
  const deck = pickDeck(challengeId, previousIds);
  if (!deck) {
    return Response.json({ ok: false, error: "bank_unavailable" }, { status: 503 });
  }

  const run = createRun(db, {
    clientId,
    playerName: normalizeName(playerName),
    challengeId,
    bankVersion: BANK_VERSION,
    deck,
  });

  return Response.json({ ok: true, run: buildRunPayload(run) }, { status: 201 });
});

/** 本设备的历史对局摘要，用于首页「继续上次」和跨标签页恢复。 */
export const GET = guard(async (req) => {
  const clientId = new URL(req.url).searchParams.get("clientId") || "";
  if (!clientId) {
    return badRequest([{ field: "clientId", message: "缺少 clientId" }]);
  }
  if (!CLIENT_ID_PATTERN.test(clientId)) {
    return badRequest([{ field: "clientId", message: "clientId 不合法" }]);
  }
  const runs = listClientRuns(getDb(), clientId, 20).map((run) => ({
    id: run.id,
    challengeId: run.challengeId,
    playerName: run.playerName,
    status: run.status,
    position: Math.min(run.position, ROUND_SIZE),
    total: ROUND_SIZE,
    correct: run.correct,
    createdAt: run.createdAt,
  }));
  return Response.json({ ok: true, runs });
});

