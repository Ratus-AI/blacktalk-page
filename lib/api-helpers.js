// API 共用：懒连接 + 统一响应 + 错误兜底
import { openDatabase } from "./db.js";

let cached = null;
export function getDb() {
  if (!cached) cached = openDatabase();
  return cached;
}

export const json = (data, init) => Response.json(data, init);

export const badRequest = (errors) =>
  Response.json({ ok: false, error: "invalid_input", errors }, { status: 400 });

export const notFound = () => Response.json({ ok: false, error: "not_found" }, { status: 404 });

export const conflict = (error) => Response.json({ ok: false, error }, { status: 409 });

/** 包一层 try/catch，避免 500 把栈打到前端 */
export const guard = (fn) => async (req, ctx) => {
  try {
    return await fn(req, ctx);
  } catch (err) {
    console.error("[api]", err);
    // 不把内部错误文本（可能含路径、SQL 细节）回给客户端；本地日志保留完整堆栈
    const message =
      process.env.NODE_ENV === "production" ? "服务器内部错误" : String(err?.message || err);
    return Response.json({ ok: false, error: "internal_error", message }, { status: 500 });
  }
};