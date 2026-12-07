#!/usr/bin/env python3
"""把镜像 tag、basePath 和 nginx ConfigMap 后缀渲染进 K8s 清单。

用法：
  IMAGE=harbor.office.us.ratus.ai/ratus/blacktalk:<sha> \
  NEXT_PUBLIC_BASE_PATH=/channel/blacktalk \
  python3 scripts/render-deployment.py > /tmp/blacktalk.yaml
"""
import hashlib
import os
import re
import sys
from pathlib import Path

image = os.environ.get("IMAGE", "")
if not re.fullmatch(r"[a-z0-9./_-]+(?::[0-9]+)?/[a-z0-9._/-]+:[A-Za-z0-9._-]+", image):
    raise SystemExit("IMAGE 必须是带 tag 的完整镜像地址")
if image.endswith((":latest", ":RELEASE_SHA")):
    raise SystemExit("不要用 latest 或占位 tag 发布")

base_path = os.environ.get("NEXT_PUBLIC_BASE_PATH", "")
if base_path and not re.fullmatch(r"(?:/[a-z0-9-]+)+", base_path):
    raise SystemExit("NEXT_PUBLIC_BASE_PATH 必须是小写路径段，且结尾不带斜杠")

source = Path(__file__).resolve().parent.parent / "deploy/k8s/blacktalk.yaml"
text = source.read_text(encoding="utf-8")
text = re.sub(r"image: [^\s]*ratus/blacktalk:RELEASE_SHA", "image: " + image, text)
text = text.replace("__APP_BASE_PATH__", base_path)
# basePath 变化时换一个 ConfigMap 名字：回滚到旧镜像时仍能拿到旧的 nginx 配置。
config_suffix = "-" + hashlib.sha256(base_path.encode()).hexdigest()[:8] if base_path else ""
text = text.replace("__NGINX_CONFIG_SUFFIX__", config_suffix)
sys.stdout.write(text)
