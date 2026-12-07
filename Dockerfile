# syntax=docker/dockerfile:1
# 多阶段：deps → builder → runner。node_modules 全程保留，原生模块不重编。
FROM node:22-bookworm AS deps
WORKDIR /app
# pnpm-workspace.yaml 必须一起 COPY：allowBuilds 开关在那里，
# 少了它会触发 ERR_PNPM_IGNORED_BUILDS，pnpm 11 直接非零退出。
# 不要用 `|| npm ci` 兜底：仓库只有 pnpm-lock.yaml，没有 package-lock.json。
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile

FROM node:22-bookworm AS builder
WORKDIR /app
# 部署在共享 ALB 子路径下时由 CI 传入（如 /channel/blacktalk）；本地/根路径默认空。
# NEXT_PUBLIC_* 是构建期变量，next build 会把它内联进客户端产物，改路径必须重建镜像。
ARG NEXT_PUBLIC_BASE_PATH=""
ENV NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH}
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN node node_modules/next/dist/bin/next build

FROM node:22-bookworm-slim AS runner
WORKDIR /app
# backup-db.sh 用 sqlite3 CLI 做 WAL 安全备份，slim 镜像不自带。
RUN apt-get update \
 && apt-get install -y --no-install-recommends sqlite3 \
 && rm -rf /var/lib/apt/lists/*
# 运行期也需要 basePath：next start 读 next.config.mjs 决定路由前缀。
ARG NEXT_PUBLIC_BASE_PATH=""
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH} \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    DATA_DIR=/data
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.mjs ./next.config.mjs
COPY --from=builder /app/db ./db
COPY --from=builder /app/scripts ./scripts
RUN mkdir -p /data && chown -R node:node /app /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "node_modules/next/dist/bin/next", "start", "-p", "3000"]