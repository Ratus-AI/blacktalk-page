// 浏览器侧 API 封装：统一前缀、错误对象和 JSON 解析。
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

async function call(path, options = {}) {
  const response = await fetch(`${BASE_PATH}${path}`, {
    cache: "no-store",
    ...options,
    headers: { "content-type": "application/json", ...(options.headers || {}) },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || data.error || "request_failed");
    error.status = response.status;
    error.code = data.error;
    error.errors = data.errors;
    throw error;
  }
  return data;
}

export const api = {
  createRun: (body) => call("/api/runs", { method: "POST", body: JSON.stringify(body) }),
  getRun: (id) => call(`/api/runs/${encodeURIComponent(id)}`),
  answer: (id, body) =>
    call(`/api/runs/${encodeURIComponent(id)}/answers`, { method: "POST", body: JSON.stringify(body) }),
  advance: (id) => call(`/api/runs/${encodeURIComponent(id)}/advance`, { method: "POST" }),
  finish: (id) => call(`/api/runs/${encodeURIComponent(id)}/finish`, { method: "POST" }),
  events: (events) => call("/api/events", { method: "POST", body: JSON.stringify({ events }) }),
};