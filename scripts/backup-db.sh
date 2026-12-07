#!/usr/bin/env bash
# WAL 安全备份：用 sqlite3 的 .backup 而不是 cp，避免拷到半写的 WAL。
# 用法：
#   scripts/backup-db.sh                    # 默认写 data/backups/blacktalk-时间.sqlite
#   scripts/backup-db.sh /data/backups      # 传目录：自动拼文件名
#   scripts/backup-db.sh /data/backups/x.sqlite  # 传文件：按指定路径
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB="${DATABASE_PATH:-${DATA_DIR:-$ROOT/data}/blacktalk.sqlite}"
STAMP="$(date +%Y%m%d-%H%M%S)"
DEFAULT_OUT="$ROOT/data/backups/blacktalk-$STAMP.sqlite"
TARGET="${1:-}"

if [ -n "$TARGET" ] && [[ "$TARGET" != *.sqlite ]]; then
  mkdir -p "$TARGET"
  OUT="$TARGET/blacktalk-$STAMP.sqlite"
else
  OUT="${TARGET:-$DEFAULT_OUT}"
fi

if [ ! -f "$DB" ]; then
  echo "数据库不存在：$DB" >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"
sqlite3 "$DB" ".backup '$OUT'"
echo "备份完成：$OUT"
