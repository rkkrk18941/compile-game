#!/usr/bin/env bash
# 仮想通貨の値段を GitHub Actions（claude-relay.yml）に取ってきてもらい、$KASOU_BASE/prices.json に置く。
# 待機中の仮想通貨の注文があるときや、仮想通貨を売買するときは、kasou.mjs の前に毎回これを動かす。
set -euo pipefail
BASE=${KASOU_BASE:-/home/claude/kasou}
URL=https://github.com/rkkrk18941/compile-game
NODE="node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON"
cd "$BASE/trader"
before=$(git ls-remote "$URL" refs/heads/claude-relay | cut -f1)
req=$($NODE kasou.mjs relay-request)
id=$(printf '%s' "$req" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).id))')
ok=
for i in 1 2 3 4; do
  git fetch -q --depth 1 origin claude-trader && git reset -q --mixed FETCH_HEAD
  printf '%s\n' "$req" > relay/request.json
  git add relay/request.json
  git commit -q -m "relay request $id" -m "Co-Authored-By: Claude <noreply@anthropic.com>"
  if git push -q origin HEAD:refs/heads/claude-trader; then ok=1; break; fi
  sleep 3
done
[ -n "$ok" ] || { echo "!! 値段リレーを頼めませんでした（push できない）" >&2; exit 2; }
for i in $(seq 1 45); do   # 最大 約4分
  sleep 5
  sha=$(git ls-remote "$URL" refs/heads/claude-relay | cut -f1)
  [ -n "$sha" ] && [ "$sha" != "$before" ] || continue
  curl -sf --max-time 30 "https://raw.githubusercontent.com/rkkrk18941/compile-game/$sha/prices.json" -o "$BASE/prices.json.tmp" || continue
  got=$(node -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")).id)' "$BASE/prices.json.tmp" 2>/dev/null || true)
  if [ "$got" = "$id" ]; then
    mv "$BASE/prices.json.tmp" "$BASE/prices.json"
    echo "値段リレー OK（${sha:0:7}・$(( i * 5 ))秒）"
    exit 0
  fi
  before=$sha
done
echo "!! 値段リレーの返事がありません（GitHub Actions「カソウ証券 Claude 値段リレー」を確認）" >&2
exit 1
