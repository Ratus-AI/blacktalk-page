# dev Kubernetes 部署

以项目根目录 `DEPLOYMENT.md` 为准；首次 infra 准备在 infra 仓库的 runbook 里做。

- `service.yaml`：首次创建 ALB TargetGroupBinding 前先 apply。
- `blacktalk.yaml`：PVC、ConfigMap、nginx sidecar、Deployment。发布时由
  `scripts/render-deployment.py` 填入镜像 tag、`/channel/blacktalk` 和 nginx ConfigMap 后缀。
- `ingress.example.yaml`：仅给使用 Nginx Ingress 的集群参考；dev 使用共享 ALB，不 apply。
- Secret：本应用不需要业务 Secret，只需要 `ratus-pull` 拉镜像。
- 单副本 `Recreate`，`ReadWriteOncePod` PVC，StorageClass `blacktalk-ebs-retain`。
