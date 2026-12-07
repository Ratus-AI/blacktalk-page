# 部署到 dev

本仓库负责应用镜像、Service、Deployment、PVC 和 ConfigMap。
**infra 仓库**负责共享 ALB 入口、证书/DNS、StorageClass、TargetGroupBinding。

- dev 活动入口：`https://app.ratus.ai/channel/blacktalk`（infra 配好共享路径后）
- 应用名：`blacktalk`，命名空间：`ratus`
- 镜像：`harbor.office.us.ratus.ai/ratus/blacktalk:<git-sha>-<run-id>-<run-attempt>`，`linux/amd64`

## 首次准备（infra 侧）

1. 在共享 ALB 上增加 `/channel/blacktalk` 路径和 IP target group。
   参考已有的 `adhd-studio` / `maohaizi` 接入方式；ALB 直接探测 Pod 的 `8080 /api/health`。
2. 创建加密 gp3 StorageClass `blacktalk-ebs-retain`，使用 `Retain` 和 `WaitForFirstConsumer`。
   确认 `ratus` 命名空间有 `ratus-pull` 镜像拉取 Secret，并带
   `eks.amazonaws.com/pod-readiness-gate-inject=enabled` 标签。
3. 先 apply [Service](deploy/k8s/service.yaml)，再应用 Terraform 输出的
   TargetGroupBinding `blacktalk-public`，指向 `blacktalk:80`，由 Service 转发到 Pod 的 8080 端口。
4. 按 infra 手册配置 `HARBOR_USER` 和 `HARBOR_TOKEN`。工作流可读取仓库级或
   `dev` Environment 的 Actions Secrets，并通过现有 `dev-github-deployer` 角色访问 EKS。

应用运行时使用 PVC 上的 SQLite。Harbor 凭据仅用于发布镜像和拉取镜像。

## 发布

代码合并到 `dev` 后，在 GitHub Actions 手动运行 **Dev checks and deployment**：

1. 打开 [发布工作流](https://github.com/Ratus-AI/blacktalk-page/actions/workflows/deploy-dev.yml)
   （把仓库路径换成实际仓库）。
2. 点 **Run workflow**，选择 **dev** 分支。
3. 工作流跑单测和子路径构建，然后通过 GitHub OIDC 连接 `dev-eks`，
   检查前置资源并对清单执行服务端 dry-run。前置检查通过后才推送镜像、
   应用清单，并验证 rollout、ALB readiness gate、SQLite 健康和公网入口。

PR 和 push 到 `dev` 只跑检查，不发布。`.github/workflows/ci.yml` 另外覆盖：

- 单测 + 覆盖率 + 根路径/子路径两次构建
- Docker 镜像构建与真实冒烟（起容器、开一局、检查题面不泄露答案、跑备份脚本）
- Playwright 端到端（桌面版、手机版、分享图、榜单、数据页）

改部署路径时，同步更新 infra 的 ALB 规则、`deploy-dev.yml` 的 `DEV_BASE_PATH`
和 `deploy/k8s/blacktalk.yaml` 中的 nginx 配置。`NEXT_PUBLIC_BASE_PATH` 会内联进
客户端 JS，改完需要重新构建镜像。

## 验证

```bash
kubectl --context ratus-dev-admin -n ratus rollout status deploy/blacktalk
kubectl --context ratus-dev-admin -n ratus exec deploy/blacktalk -c app -- \
  node -e "fetch('http://127.0.0.1:3000/channel/blacktalk/api/health').then(async r=>{const h=await r.json();console.log(h);if(!r.ok||!h.ok||h.database!=='/data/blacktalk.sqlite')process.exit(1)})"
```

公网入口：

```bash
curl -sSL -o /dev/null -w '%{http_code}\n' https://app.ratus.ai/channel/blacktalk
curl -sS https://app.ratus.ai/channel/blacktalk/api/health
```

浏览器里确认首页静态资源带 `/channel/blacktalk/_next/static/` 前缀，再开一局：

```bash
curl -sS -X POST https://app.ratus.ai/channel/blacktalk/api/runs \
  -H 'content-type: application/json' \
  -d '{"challengeId":"friendly","playerName":"验收","clientId":"deploy-check"}'
```

返回的题面必须有 `title` / `message` / 三个 `choices`，且**没有** `correct` 字段。
另外确认 `/leaderboard` 能看到这局成绩；重建 Pod 后确认同一局仍可读取。

## 备份与回滚

```bash
# 在线备份（WAL 安全），备份文件落在 /data
kubectl -n ratus exec deploy/blacktalk -c app -- bash scripts/backup-db.sh /data/backups
# 拷出集群
kubectl -n ratus cp $(kubectl -n ratus get pod -l app=blacktalk -o jsonpath='{.items[0].metadata.name}'):/data/backups/<file>.sqlite ./blacktalk-backup.sqlite -c app

kubectl -n ratus rollout undo deploy/blacktalk
```

- PVC 是 `ReadWriteOncePod` + `Retain`，**Retain 不是备份**。
- 回滚镜像不回滚数据库 schema；升级前先备份并演练恢复。
- 单副本 + `Recreate`，升级期间会有短暂不可用。

## 本地检查

```bash
pnpm install --frozen-lockfile
npm test
NEXT_PUBLIC_BASE_PATH=/channel/blacktalk node node_modules/next/dist/bin/next build
NEXT_PUBLIC_BASE_PATH=/channel/blacktalk node node_modules/next/dist/bin/next start -p 4000
# 打开 http://localhost:4000/channel/blacktalk
```

装提交前钩子（跑单测，不跑 E2E）：

```bash
git config core.hooksPath .githooks
```

## 单机 Docker（不走 K8s）

```bash
docker build -t blacktalk .
docker run -d --name blacktalk -p 3000:3000 -v blacktalk-data:/data blacktalk
```

挂在子路径下时构建期与运行期都要传：

```bash
docker build --build-arg NEXT_PUBLIC_BASE_PATH=/channel/blacktalk -t blacktalk .
docker run -d -p 3000:3000 -e NEXT_PUBLIC_BASE_PATH=/channel/blacktalk -v blacktalk-data:/data blacktalk
```

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `3000` | 监听端口 |
| `HOSTNAME` | `0.0.0.0` | 监听地址 |
| `DATA_DIR` | `./data` | SQLite 目录 |
| `DATABASE_PATH` | `$DATA_DIR/blacktalk.sqlite` | 直接指定库文件，优先级更高 |
| `NEXT_PUBLIC_BASE_PATH` | 空 | 子路径前缀，构建期 + 运行期都要传 |

## 上线自检

```bash
curl -s http://127.0.0.1:3000/api/health
curl -s -X POST http://127.0.0.1:3000/api/runs \
  -H 'content-type: application/json' \
  -d '{"challengeId":"friendly","playerName":"自检","clientId":"deploy-check"}'
curl -s 'http://127.0.0.1:3000/api/leaderboard?limit=5'
```

三件事都要成功：`health` 有 schema 版本、`runs` 返回题面且没有 `correct` 字段、
`leaderboard` 数组可解析。跑完自检可删掉该对局（目前没有删除接口，直接
`DELETE FROM runs WHERE client_id='deploy-check'` 或重建库）。
