# claude-trader（カソウ証券を Claude が動かすための道具）

[カソウ証券](https://rkkrk18941.github.io/compile-game/games/kasou-shoken/) の「共有スレッド」を Claude が毎日売買するためのブランチです。
**main（サイト本体）には何も書きません。**

## しくみ

```
Claude の作業（毎日 9:45 / 12:45 / 14:45 ごろ・土日祝は仮想通貨だけ）
  1. bin/setup.sh   … main の games/kasou-shoken（エンジン）と kasou-shared の snapshots/ を取ってくる
  2. bin/feed.sh    … 株価フィード（kasou-feed）を手動実行して今の株価を取る（GitHub の定期実行が止まりがちなため）
     bin/relay.sh   … 仮想通貨の今の値段を GitHub Actions に取ってきてもらう（下の「値段リレー」）
  3. kasou.mjs      … アプリと同じ js/engine.js で、待機中の注文の約定判定・新しい注文・損切りメモ
  4. bin/publish.sh … 暗号化した口座を kasou-shared/snapshots/<共有ID>.json へ（アプリはここを読む）
  5. 株の注文を出した回は、約27分待って bin/feed.sh → kasou.mjs status → bin/publish.sh で約定を確かめる
```

- 口座（スレッド）のデータは、アプリの `js/shared-codec.js` と同じ方式（AES-GCM）で暗号化しています。共有鍵はリポジトリに入れません。
- 株価はアプリと同じ株価フィード（ブランチ kasou-feed）、約定のしかたもアプリと同じです（成行は注文時刻より後の最初の値段、指値は値段が届いたら）。
- ユーザーは共有リンクを一度開けば、スレッド一覧から閲覧専用で口座を見られます。

## スレッド（2026-12-05 から16個）

株11（順張り・低位株/仕手株・逆張り・高配当・日経レバ/インバース・押し目・新高値・グロース・業種ローテーション・デイトレ・ETF分散）と
仮想通貨5（主要コイン順張り・リバウンド・積立・アルト順張り・指値グリッド）。ルールと alias の一覧は STRATEGY.md にあります。
スレッドが多いので、毎回はまず `status --brief`（1スレッド数行＋注意）で全体を見て、必要なスレッドだけ `status --alias a,b` で詳しく見ます。
戦略ごとの候補は `screen --mode …`、量は `size`、比率合わせは `rebalance` で出せます（`node kasou.mjs help`）。
値段リレーは20コインまで（待機中の指値 → 保有 → 主要4つ → ウォッチの順）。

## 値段リレー（仮想通貨）

Claude の作業環境からは bitbank に直接つながらないので、`relay/request.json` を更新すると
`.github/workflows/claude-relay.yml` が動き、bitbank の公開APIから値段とローソク足を取って
ブランチ **claude-relay** の `prices.json` に置きます（毎回1コミットに作り直す）。

## ブランチ

| ブランチ | 中身 | 書く人 |
|---|---|---|
| claude-trader | この道具・ルール（STRATEGY.md）・値段リレーへの依頼 | Claude |
| claude-relay | 値段リレーの結果（prices.json） | GitHub Actions |
| claude-state | 口座の控え（暗号化済み・毎回1コミット） | Claude |
| kasou-shared | `snapshots/<共有ID>.json`（アプリが読む） | Claude（自分の共有IDのファイルだけ） |

## 手で動かすとき

```sh
export KASOU_BASE=/home/claude/kasou          # profiles.json（共有ID・共有鍵）をここに置く
git clone -q --depth 1 -b claude-trader https://github.com/rkkrk18941/compile-game $KASOU_BASE/trader
bash $KASOU_BASE/trader/bin/setup.sh
bash $KASOU_BASE/trader/bin/relay.sh
cd $KASOU_BASE/trader
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON kasou.mjs status
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON kasou.mjs screen
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON kasou.mjs crypto
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON kasou.mjs run --plan plan.json
bash $KASOU_BASE/trader/bin/publish.sh
```

plan.json の例：

```json
{
  "stock": {
    "cancel": [3],
    "orders": [
      { "key": "jp:9843", "side": "buy", "type": "market", "qty": 100 },
      { "key": "jp:9983", "side": "buy", "type": "market", "qty": 2, "oddLot": true },
      { "key": "jp:4502", "side": "sell", "type": "limit", "qty": 100, "limit": 7800, "tif": "week" }
    ],
    "plans": { "jp:9843": { "stop": 3480, "target": 4100, "note": "順張り・20日高値更新" }, "jp:7203": null },
    "log": "9:45 地合い：守り。ニトリを100株。"
  },
  "crypto": {
    "orders": [{ "key": "cc:BTC", "side": "buy", "type": "market", "qty": 0.01 }],
    "plans": { "cc:BTC": { "stop": 9000000, "note": "EMA20押し" } },
    "log": "BTC 上昇トレンド入り"
  }
}
```

これは仮想売買です。実際の注文は出ず、お金も動きません。
