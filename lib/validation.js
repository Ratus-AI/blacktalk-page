// 入参校验：纯函数，不碰数据库，便于单测。
import { CHALLENGES } from "./game/challenges.js";

export const EVENT_KINDS = [
  "run_start",
  "answer",
  "run_finish",
  "share_open",
  "share_link",
  "rules_open",
  "board_view",
];
export const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const CHALLENGE_IDS = new Set(CHALLENGES.map((challenge) => challenge.id));

const isStr = (value) => typeof value === "string";

/** 新建对局：难度必须是三档之一，昵称交给引擎做长度与空值归一。 */
export function validateCreateRun(input) {
  const errors = [];
  const source = input && typeof input === "object" ? input : {};
  const value = {};

  if (!CHALLENGE_IDS.has(source.challengeId)) {
    errors.push({ field: "challengeId", message: "难度必须是 friendly / normal / hard" });
  } else {
    value.challengeId = source.challengeId;
  }

  if (source.playerName != null && !isStr(source.playerName)) {
    errors.push({ field: "playerName", message: "昵称应为字符串" });
  } else {
    value.playerName = source.playerName ?? "";
  }

  if (source.clientId != null && (!isStr(source.clientId) || !CLIENT_ID_PATTERN.test(source.clientId))) {
    errors.push({ field: "clientId", message: "clientId 只能包含字母数字下划线短横，长度 1–64" });
  } else {
    value.clientId = source.clientId || "";
  }

  return errors.length ? { ok: false, errors } : { ok: true, value };
}

/** 作答：位置由服务端按已答数量推导，客户端只报选项和可见用时。 */
export function validateAnswer(input) {
  const errors = [];
  const source = input && typeof input === "object" ? input : {};
  const choiceIndex = Number(source.choiceIndex);
  const elapsedMs = Number(source.elapsedMs);

  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 2) {
    errors.push({ field: "choiceIndex", message: "choiceIndex 应为 0–2 的整数" });
  }
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > 600_000) {
    errors.push({ field: "elapsedMs", message: "elapsedMs 应在 0–600000 毫秒之间" });
  }

  return errors.length
    ? { ok: false, errors }
    : { ok: true, value: { choiceIndex, elapsedMs: Math.round(elapsedMs) } };
}

/** 埋点批量写入：单次 ≤50 条，非法 kind 整批拒收。 */
export function validateEvents(input) {
  const errors = [];
  const list = Array.isArray(input?.events) ? input.events : Array.isArray(input) ? input : null;
  if (!list) return { ok: false, errors: [{ field: "events", message: "events 应为数组" }] };
  if (list.length > 50) return { ok: false, errors: [{ field: "events", message: "单次最多 50 条" }] };

  const value = [];
  list.forEach((event, index) => {
    const item = event && typeof event === "object" ? event : {};
    if (!EVENT_KINDS.includes(item.kind)) {
      errors.push({ field: `events[${index}].kind`, message: `kind 必须是 ${EVENT_KINDS.join(" / ")}` });
      return;
    }
    if (item.clientId != null && (!isStr(item.clientId) || !CLIENT_ID_PATTERN.test(item.clientId))) {
      errors.push({ field: `events[${index}].clientId`, message: "clientId 不合法" });
      return;
    }
    if (item.challengeId != null && !CHALLENGE_IDS.has(item.challengeId)) {
      errors.push({ field: `events[${index}].challengeId`, message: "challengeId 不合法" });
      return;
    }
    const payload = item.payload && typeof item.payload === "object" ? item.payload : {};
    if (JSON.stringify(payload).length > 2000) {
      errors.push({ field: `events[${index}].payload`, message: "payload 过大（上限 2KB）" });
      return;
    }
    value.push({
      kind: item.kind,
      clientId: item.clientId || "",
      challengeId: item.challengeId || "",
      payload,
    });
  });

  return errors.length ? { ok: false, errors } : { ok: true, value };
}

export function validateLeaderboardQuery(searchParams) {
  const errors = [];
  const challengeId = searchParams.get("challengeId") || "";
  const limitRaw = searchParams.get("limit");
  const limit = limitRaw == null ? 20 : Number(limitRaw);
  if (challengeId && !CHALLENGE_IDS.has(challengeId)) {
    errors.push({ field: "challengeId", message: "难度不合法" });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    errors.push({ field: "limit", message: "limit 应为 1–100 的整数" });
  }
  return errors.length ? { ok: false, errors } : { ok: true, value: { challengeId, limit } };
}