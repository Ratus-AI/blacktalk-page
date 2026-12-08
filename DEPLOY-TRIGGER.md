# 触发 dev 发布

首次发布先完成 [部署前置](DEPLOYMENT.md#首次准备infra-侧)，包括共享 ALB、
StorageClass、Service、TargetGroupBinding 和 Harbor 凭据。

## 触发方式

**自动**：往 `dev` 分支 push 即发布，不用点按钮。

```bash
git push origin dev
```

**手动重发**（同一个提交、或想指定分支）：

1. 打开 [Dev checks and deployment](https://github.com/Ratus-AI/blacktalk-page/actions/workflows/deploy-dev.yml)
2. 右上角 **Run workflow** → Branch 选 **dev** → 点 **Run workflow**

```bash
gh workflow run deploy-dev.yml --ref dev --repo Ratus-AI/blacktalk-page
gh run watch --repo Ratus-AI/blacktalk-page
```

PR 只触发检查，不会发布。

## 发布后自检

```bash
curl -sSL -o /dev/null -w '%{http_code}\n' https://app.ratus.ai/channel/blacktalk
curl -sS https://app.ratus.ai/channel/blacktalk/api/health
```

首页 200，健康接口返回 `{"ok":true,...}`，数据库路径是 `/data/blacktalk.sqlite`。再按
[部署验收](DEPLOYMENT.md#验证) 检查容器内 SQLite、开一局对局和重建 Pod 后的数据。

## 回滚

```bash
kubectl --context ratus-dev-admin -n ratus rollout undo deploy/blacktalk
kubectl --context ratus-dev-admin -n ratus rollout status deploy/blacktalk --timeout=8m
```
