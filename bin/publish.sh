#!/usr/bin/env bash
# kasou.mjs が書いた口座（暗号化済み）を送る。
#   kasou-shared の snapshots/<共有ID>.json … アプリの共有スレッドがここを読む
#   claude-state（毎回1コミットに作り直す）… 控え
set -euo pipefail
BASE=${KASOU_BASE:-/home/claude/kasou}
MSG="カソウ証券: Claude の口座を更新 $(TZ=Asia/Tokyo date '+%Y-%m-%d %H:%M')"
TRAILER="Co-Authored-By: Claude <noreply@anthropic.com>${CLAUDE_SESSION_URL:+
Claude-Session: $CLAUDE_SESSION_URL}"
cd "$BASE/shared"
ids=$(node -e 'for (const p of JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))) console.log(p.id)' "$BASE/profiles.json")
changed=
for id in $ids; do
  [ -f "$BASE/shared/snapshots/$id.json" ] || continue
  if ! git cat-file -e "HEAD:snapshots/$id.json" 2>/dev/null || ! git diff --quiet HEAD -- "snapshots/$id.json"; then changed=1; fi
done
if [ -z "$changed" ]; then
  echo "口座に変化なし（kasou-shared は送らない）"
else
  cp snapshots/*.json /tmp/ 2>/dev/null || true
  ok=
  for i in 1 2 3 4 5; do
    git fetch -q --depth 1 origin kasou-shared && git reset -q --mixed FETCH_HEAD
    for id in $ids; do [ -f "/tmp/$id.json" ] && cp "/tmp/$id.json" "snapshots/$id.json"; done
    for id in $ids; do [ -f "snapshots/$id.json" ] && git add "snapshots/$id.json"; done
    if git diff --cached --quiet; then ok=1; break; fi
    git commit -q -m "$MSG" -m "$TRAILER"
    if git push -q origin HEAD:refs/heads/kasou-shared; then ok=1; break; fi
    sleep 4
  done
  [ -n "$ok" ] || { echo "!! kasou-shared に送れませんでした" >&2; exit 2; }
  echo "kasou-shared に送りました（$(git rev-parse --short HEAD)）"
fi
# 控え
cd "$BASE/trader"
tree=$(for f in "$BASE"/state/*.json; do printf '100644 blob %s\t%s\n' "$(git hash-object -w "$f")" "$(basename "$f")"; done | git mktree)
commit=$(git commit-tree "$tree" -m "state $(TZ=Asia/Tokyo date '+%Y-%m-%d %H:%M')")
git push -q -f origin "$commit:refs/heads/claude-state" && echo "控え（claude-state）OK"
