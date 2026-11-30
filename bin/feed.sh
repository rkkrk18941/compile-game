#!/usr/bin/env bash
# 株価フィード（main の .github/workflows/kasou-feed.yml）を手動実行して、新しい株価が届くまで待つ（2〜4分）。
# GitHub の10分ごとの定期実行が動かないことがあるため、Claude の売買の回で使う（ユーザー許可 2026-11-30）。
# 東証の取引時間（平日 9:00〜15:45）以外は何もしない。--force で時間に関係なく動かす。
set -euo pipefail
URL=https://github.com/rkkrk18941/compile-game
API=https://api.github.com/repos/rkkrk18941/compile-game/actions/workflows/kasou-feed.yml/dispatches
hm=$(TZ=Asia/Tokyo date +%H%M); dow=$(TZ=Asia/Tokyo date +%u)
if [ "${1:-}" != "--force" ] && (( dow > 5 || 10#$hm < 900 || 10#$hm > 1545 )); then
  echo "東証の取引時間外なので株価フィードは動かしません"; exit 0
fi
# フィードは昼休み（11:55〜12:45）には日本株を取らないので、その間なら 12:46 まで待つ
hm=$(TZ=Asia/Tokyo date +%H%M)
if [ "${1:-}" != "--force" ] && (( 10#$hm >= 1155 && 10#$hm < 1246 )); then
  wait=$(( $(TZ=Asia/Tokyo date -d "12:46" +%s) - $(date +%s) ))
  echo "フィードの昼休みなので ${wait}秒待ちます"; sleep "$wait"
fi
before=$(git ls-remote "$URL" refs/heads/kasou-feed | cut -f1)
code=$(curl -s -o /tmp/feed-dispatch.txt -w "%{http_code}" --max-time 30 -X POST \
  -H "Accept: application/vnd.github+json" -H "Content-Type: application/json" "$API" -d '{"ref":"main"}')
[ "$code" = 204 ] || { echo "!! 株価フィードを動かせませんでした（HTTP $code）: $(head -c 200 /tmp/feed-dispatch.txt)" >&2; exit 2; }
for i in $(seq 1 48); do   # 最大 約8分
  sleep 10
  sha=$(git ls-remote "$URL" refs/heads/kasou-feed | cut -f1)
  if [ -n "$sha" ] && [ "$sha" != "$before" ]; then
    last=$(curl -sf --max-time 20 "https://raw.githubusercontent.com/rkkrk18941/compile-game/$sha/meta.json" \
      | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const m=JSON.parse(s);console.log((m.jp?.last||[]).join(" "))})' || true)
    echo "株価フィード更新 OK（${sha:0:7}・$(( i * 10 ))秒・東証の最新データ $last）"
    exit 0
  fi
done
echo "!! 株価フィードが更新されません（GitHub Actions「kasou-feed」を確認）" >&2
exit 1
