// 本地存档：只存「哪一轮还没做完」，题目与答案状态以服务端为准。
export const STORE_KEY = "ratus-blacktalk-challenge:v2";

const makeId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `client-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
};

export function emptyStore() {
  return { clientId: makeId(), name: "", last: "", runs: {} };
}

export function loadStore() {
  const fallback = emptyStore();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (!saved || typeof saved !== "object") return fallback;
    const runs = {};
    for (const [challengeId, record] of Object.entries(saved.runs || {})) {
      if (!record || typeof record.id !== "string") continue;
      runs[challengeId] = {
        id: record.id,
        challengeId,
        status: record.status === "finished" ? "finished" : "playing",
        position: Number.isInteger(record.position) ? record.position : 0,
        total: Number.isInteger(record.total) ? record.total : 10,
        correct: Number.isInteger(record.correct) ? record.correct : 0,
      };
    }
    return {
      clientId: typeof saved.clientId === "string" && saved.clientId ? saved.clientId : fallback.clientId,
      // 旧版本默认把名字填成 Lucy；升级后视为未填写，保留对局记录
      name:
        typeof saved.name === "string" && saved.name !== "Lucy" ? saved.name : "",
      last: runs[saved.last] ? saved.last : Object.keys(runs)[0] || "",
      runs,
    };
  } catch {
    return fallback;
  }
}

export function saveStore(store) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 存档写不进去不影响本轮游戏
  }
}

export function recordFromRun(run) {
  return {
    id: run.id,
    challengeId: run.challengeId,
    status: run.status,
    position: Math.min(run.position, run.total),
    total: run.total,
    correct: run.result?.correct ?? run.entries.filter((entry) => entry.isCorrect).length,
  };
}

export function rememberRun(store, run) {
  return {
    ...store,
    last: run.challengeId,
    name: run.playerName,
    runs: { ...store.runs, [run.challengeId]: recordFromRun(run) },
  };
}

export function forgetRun(store, challengeId) {
  const runs = { ...store.runs };
  delete runs[challengeId];
  return { ...store, runs, last: store.last === challengeId ? Object.keys(runs)[0] || "" : store.last };
}

export function latestRun(store) {
  return store.runs[store.last] ?? null;
}

export function actionLabelFor(record) {
  if (!record) return "开始";
  if (record.status === "finished" || record.position >= record.total) return "查看结果";
  return "继续";
}