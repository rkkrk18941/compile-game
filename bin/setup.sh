#!/usr/bin/env bash
# 毎回の売買のはじめに動かす。アプリ本体（main）と口座の置き場（kasou-shared）を軽く取ってくる。
#   $KASOU_BASE/trader … このブランチ（claude-trader）。先に clone しておく
#   $KASOU_BASE/app    … main の games/kasou-shoken だけ（エンジン・株価フィードの読み方）
#   $KASOU_BASE/shared … kasou-shared の snapshots/ だけ（共有スレッドの暗号化データ）
#   $KASOU_BASE/state  … 口座の控え（ブランチ claude-state）
set -euo pipefail
BASE=${KASOU_BASE:-/home/claude/kasou}
URL=https://github.com/rkkrk18941/compile-game
mkdir -p "$BASE"
cd "$BASE"
sparse() { # dir branch path
  if [ -d "$1/.git" ]; then
    git -C "$1" fetch -q --depth 1 origin "$2" && git -C "$1" reset -q --hard FETCH_HEAD
  else
    git clone -q --depth 1 --filter=blob:none --sparse -b "$2" "$URL" "$1"
    git -C "$1" sparse-checkout set "$3"
  fi
}
sparse app main games/kasou-shoken
sparse shared kasou-shared snapshots
mkdir -p shared/snapshots state
# 控え（claude-state）があれば取ってくる
if git ls-remote --exit-code "$URL" refs/heads/claude-state >/dev/null 2>&1; then
  rm -rf state.git && git clone -q --depth 1 -b claude-state "$URL" state.git && cp state.git/*.json state/ 2>/dev/null || true
  rm -rf state.git
fi
for d in trader shared; do
  git -C "$d" config user.name "Claude"
  git -C "$d" config user.email "noreply@anthropic.com"
done
[ -f "$BASE/profiles.json" ] || echo "!! $BASE/profiles.json（共有ID・共有鍵）がありません" >&2
echo "setup OK: app=$(git -C app rev-parse --short HEAD) shared=$(git -C shared rev-parse --short HEAD) trader=$(git -C trader rev-parse --short HEAD)"
