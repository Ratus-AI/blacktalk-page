# 互联网牛马黑话大挑战 · Next.js 复刻版

原站是一个纯前端单页：发牌、判分、计时、雷达图全在浏览器里，榜单不存在。这一版把它搬到 **Next.js 15 App Router + React 19 + better-sqlite3**：发牌与判分改由服务端负责，新增真实的排行榜与数据看板；界面、文案、键盘操作、分享海报全部按原站复刻；成绩分享额外提供方图卡片、分享链接与二维码。

样式表 `app/globals.css` / `app/mobile.css` 与原站**逐字节一致**（SHA-256 已核对），复刻新增的规则单独放在 `app/site.css`。

```bash
pnpm install
node node_modules/next/dist/bin/next dev
# 打开 http://localhost:3000
```

生产构建：

```bash
pnpm build
PORT=3000 pnpm start
```

## 页面

| 路由 | 页面 | 做什么 |
|---|---|---|
| `/` | 桌面版游戏 | 首页 → 选难度 → 十题对局 → 转正结果 + 复盘 + 雷达图 + 分享（长图海报 / 成绩卡片 / 链接） |
| `/mobile` | 手机版 | 同一套逻辑，`data-edition="mobile"` 触发原站移动样式：进度条吸顶、下一题浮底、触控尺寸 |
| `/leaderboard` | 排行榜 | 三档筛选，按答对题数排序、同分看总用时；侧栏是完成数与各档转正率 |
| `/stats` | 数据看板 | 近 7 天或 30 天的行为埋点趋势（UTC+8）、累计对局、各档通过率、错题与六项能力均值 |
| `/share/[id]` | 链接分享页 | 只显示昵称、答对题数与六轴能力雷达，供转发链接使用；分享图二维码指向这里 |
| `/api/*` | 后端 | 见下方接口表 |

游戏流程和原站一致：每档 50 题抽 10 道，陷阱题数量固定（简单 2 / 正常 5 / 困难 8），答对 6 题转正。再挑战会避开上一轮的 10 道题（同一 `clientId` 内）。

## 内容来源：150 题库

`lib/game/questions.js` 由 `scripts/extract-content.mjs` 从原站存档（`tasks.js` / `question-banks.js` / `bosses.js`）生成：

- 150 道题，三档各 50；题库里陷阱题 10 / 25 / 40 道，供每轮抽 2 / 5 / 8 道。
- 每题 3 个选项、1 个正确项、`breakdown`、`terms`、`skills`（五轴能力）与错选 `credit`（错选可拿部分能力分）。
- 黑话释义 163 条；150 道题实际用到 141 个词，全部有释义。

另外核对过你提供的 `互联网牛马黑话大挑战_150题库.xlsx`（已存档到 `data/source/`）：

| 字段 | 结果 |
|---|---|
| 题号、题型、题目、上司指令、A/B/C 选项、正确答案 | 150/150 完全一致 |
| 指令拆解 | 150/150 完全一致 |
| 能力维度 | 150/150 一致（Excel 的「问题解决」对应内部 `solve`） |
| 黑话列表 | 150/150 一致 |
| 正确选项复盘 | Excel 里等于「指令拆解」去掉「正确。」前缀；原站正确项的 `why` 留空，因为答对时界面只显示拆解 |

所以题库在这版里就是 Excel 那一份，展示逻辑没变。Excel 的「黑话覆盖」表 128 条是 163 条释义的来源子集：原站把「含义 + 怎样使用」合并成一条，并补了缩写等扩展词条，本版沿用原站口径。

## 服务端为什么管发牌

原站把答案放在前端 JS 里，改一行控制台就能满分。复刻版把题库和判分留在 Node：

1. `POST /api/runs` 服务端抽题、洗选项顺序，只把**题面**（不含 `correct` / `credit` / `isTrap`）下发；`deck` 落库。
2. `POST /api/runs/[id]/answers` 服务端按 `position` 校验顺序，写入选择与可见用时，回传该题复盘。
3. `POST /api/runs/[id]/advance` 推进题号；「已答未翻页」是独立状态，刷新后仍停在复盘态。
4. `POST /api/runs/[id]/finish` 用 `deck + answers` 复算分数、陷阱题数、六轴雷达与名次，幂等。
5. `GET /api/runs/[id]` 恢复对局；题库版本不一致时返回 409，前端清掉旧存档。

**埋点**（`POST /api/events`，单次 ≤50 条）：`run_start` / `answer` / `run_finish` / `share_open` / `share_link` 由游戏内触发；`rules_open` 由规则弹窗触发；`board_view` 由榜单/数据页的客户端壳触发（带 `view` 和当前筛选难度）。

计分口径照原站：反应速度取每题可见用时中位数，10 秒满分、50 秒 0 分；其余五项按相关题目的正确性给分，错选带 `credit` 可拿 0.5。看规则、切标签页、读复盘都会暂停计时。

## API

| 方法 | 路径 | 作用 |
|---|---|---|
| POST | `/api/runs` | 新建对局（`challengeId` / `playerName` / `clientId`），201 返回题面与进度 |
| GET | `/api/runs?clientId=` | 本设备最近 20 轮摘要（**必带 clientId，缺失 400**） |
| GET | `/api/runs/[id]` | 读取对局；不存在 404，题库版本不符 409 |
| POST | `/api/runs/[id]/answers` | 提交 `{ choiceIndex, elapsedMs }`；重复作答/乱序 409 |
| POST | `/api/runs/[id]/advance` | 进入下一题；未作答 409 |
| POST | `/api/runs/[id]/finish` | 结算；未答完 409，重复调用幂等 |
| GET | `/api/leaderboard?challengeId=&limit=` | 榜单（1–100 条），只含昵称与成绩 |
| GET | `/api/stats` | 聚合数据 |
| POST | `/api/events` | 埋点批量写入，单次 ≤50 条，非法 `kind` 整批拒收 |
| GET | `/api/health` | 数据库路径、schema 版本、对局/埋点计数（Docker healthcheck 用） |

## 数据库

SQLite，`better-sqlite3` + 原生 `route.js`，与 [maohaizi-clone](https://github.com/Ratus-AI/maohaizi-clone) 同一套模式：环境变量覆盖路径、`/api/health`、WAL、内置迁移。

```sql
runs(id, created_at, updated_at, finished_at, client_id, player_name, challenge_id,
     bank_version, deck JSON, answers JSON, position, correct, traps_correct,
     passed, elapsed_ms, ratings JSON, status)
events(id, at, kind, client_id, challenge_id, payload JSON)
```

默认库文件 `data/blacktalk.sqlite`，可用 `DATA_DIR` / `DATABASE_PATH` 覆盖。表结构见 `db/schema.sql`，首次请求自动迁移。

```bash
pnpm db:init      # 建库 + 打印计数
pnpm db:backup    # sqlite3 .backup，WAL 安全
```

## 目录

```
app/
  page.jsx                 桌面版
  mobile/page.jsx          手机版
  leaderboard/page.jsx     榜单（Server Component，直读 SQLite）
  stats/page.jsx           数据看板
  api/runs/…              发牌 / 作答 / 翻页 / 结算
  api/{leaderboard,stats,events,health}/route.js
  globals.css              原站样式，未改
  mobile.css               原站移动样式，未改
  site.css                 复刻新增：提示条、页脚、榜单、看板
components/game/
  GameApp.jsx              状态机：intro → bosses → play → results
  PlayScreen.jsx  ResultsScreen.jsx  RadarPlot（canvas 雷达）
  RulesDialog.jsx ShareDialog.jsx SiteHeader/Footer/StaticHeader
lib/
  game/{questions,glossary,challenges,constants,engine,text}.js
  db.js  run-service.js  validation.js  api-helpers.js
  api-client.js  client-store.js  use-visible-timer.js  poster.js
test/                      单元测试 + Playwright 冒烟
scripts/                   题库抽取、建库、备份、K8s 清单渲染
deploy/k8s/                 dev 集群 PVC/Service/Deployment
.github/workflows/          CI 与手动触发的 dev 发布
data/source/               150 题库 Excel 原始档
```

客户端只 import `constants/challenges/text`，不会把 219KB 题库打进浏览器包（首屏 JS 约 126KB）。

## 测试

```bash
pnpm test                 # 抽题/判分/雷达、DB 生命周期、榜单名次、统计、校验
node node_modules/next/dist/bin/next build
```

浏览器冒烟（会真点完一轮、生成 1080×1600 长图与 1080×1200 成绩卡、切手机版）：

```bash
# 先起一个服务
PORT=4000 pnpm start
BASE_URL=http://127.0.0.1:4000 pnpm test:e2e
```

依赖 `pip install playwright`；默认用本机 Chrome（`PW_CHANNEL=chrome`），失败时回落 Playwright 自带 Chromium。如果 `python3` 不是装了 playwright 的那个解释器，直接用它跑：`/opt/homebrew/bin/python3 test/e2e.py`。

## 部署（GitHub Actions + dev EKS）

与 `~/Desktop/maohaizi-clone` 同一套发布方式：

| 文件 | 作用 |
|---|---|
| `.github/workflows/ci.yml` | PR/push 跑单测 + 覆盖率、根路径/子路径构建、Docker 冒烟、Playwright E2E |
| `.github/workflows/deploy-dev.yml` | push 到 `dev` 自动构建并发布到 dev EKS；也可手动 Run workflow |
| `deploy/k8s/blacktalk.yaml` | PVC + ConfigMap + nginx sidecar + Deployment（单副本 Recreate） |
| `deploy/k8s/service.yaml` | Service `blacktalk:80 → 8080` |
| `scripts/render-deployment.py` | 发布时渲染镜像 tag、`/channel/blacktalk`、nginx ConfigMap 后缀 |

发布：往 `dev` 分支 push 即自动发布（也支持 GitHub Actions 手动 Run workflow）。
镜像推到 `harbor.office.us.ratus.ai/ratus/blacktalk:<sha>-<run>-<attempt>`，
公网路径 `https://app.ratus.ai/channel/blacktalk`。

前置资源（ALB 路径、StorageClass `blacktalk-ebs-retain`、TargetGroupBinding
`blacktalk-public`、`ratus-pull` Secret）、验证与回滚步骤见 `DEPLOYMENT.md`；
一键触发说明见 `DEPLOY-TRIGGER.md`。

单机 Docker 也可以直接跑（不走 K8s）：

```bash
docker build -t blacktalk .
docker run -d -p 3000:3000 -v blacktalk-data:/data blacktalk
```

挂在子路径时构建期与运行期都要传 `NEXT_PUBLIC_BASE_PATH=/channel/blacktalk`。

## 安装注意

这台机器的 `~/.npm` 有 root 归属文件，npm 会报 `EACCES`。用 pnpm：

```bash
pnpm install
```

不要跑 `pnpm approve-builds`：原生依赖授权已固化在 `pnpm-workspace.yaml`（`better-sqlite3: true`、`sharp: false`），交互式命令会写出半成品占位符导致安装失败。

## 已知边界

- 没有登录与鉴权：对局链接是 UUID，知道链接就能读写；昵称会出现在公开榜单。
- 没有接口限流；生产环境应在反向代理层加速率限制。
- SQLite 适合单实例；多副本要换 Postgres 或把写请求收敛到一个实例。因为要写本地库，这个项目不适合 Vercel 这类无状态 serverless 部署，用 Docker / 常驻 Node。
- 分享图在前端 Canvas 生成（长图 1080×1600、成绩卡 1080×1200），不做服务端渲染；两张图都内置指向 `/share/[id]` 的二维码。
- 打开分享弹窗生成图片时，会自动把「昵称 + 成绩描述 + 分享链接」复制到剪贴板；单独的「分享链接」按钮也复制同一段文案。
- 链接分享页是服务端渲染的成绩 + 雷达图，正文不含十题复盘。
