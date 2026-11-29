#!/usr/bin/env node
// カソウ証券（games/kasou-shoken）の「共有スレッド」を、アプリと同じエンジン（js/engine.js）で動かす道具。
// Claude が毎回の売買で使う。口座のデータは暗号化して kasou-shared ブランチの snapshots/<共有ID>.json に置く。
//
//   node kasou.mjs status            待機中の注文を約定判定して、口座・市場の様子を出す（変化があれば保存）
//   node kasou.mjs screen            日本株のふるい分け（順張り・押し目・値動き）
//   node kasou.mjs crypto            仮想通貨の様子（日足のトレンド）
//   node kasou.mjs quote --keys jp:7203,cc:BTC   個別の値段と指標
//   node kasou.mjs run --plan plan.json         注文・取消・損切りメモを反映して保存
//   node kasou.mjs relay-request     値段リレーに頼む内容（JSON）を出す
//   node kasou.mjs init --alias stock --name "Claude（…）" --cash 1000000 --watch jp:1306,…   スレッドを作る
//
// 共有ID・共有鍵は profiles.json（リポジトリには入れない）から読む。
import { parseArgs } from "node:util";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { installBrowserStubs, installFetch, netLog } from "./lib/env.mjs";
import * as ta from "./lib/ta.mjs";

const BASE = process.env.KASOU_BASE || "/home/claude/kasou";
const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    app: { type: "string", default: path.join(BASE, "app/games/kasou-shoken") },
    shared: { type: "string", default: path.join(BASE, "shared/snapshots") },
    state: { type: "string", default: path.join(BASE, "state") },
    profiles: { type: "string", default: path.join(BASE, "profiles.json") },
    relay: { type: "string", default: path.join(BASE, "prices.json") },
    plan: { type: "string" },
    write: { type: "boolean", default: false },
    alias: { type: "string" }, name: { type: "string" }, cash: { type: "string" }, watch: { type: "string" },
    keys: { type: "string" }, top: { type: "string", default: "25" },
  },
});
const cmd = positionals[0] || "help";

const readJSON = async (f) => JSON.parse(await readFile(f, "utf8"));
const writeJSON = async (f, d) => { await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(d)); };

if (cmd === "help") {
  console.log((await readFile(new URL(import.meta.url), "utf8")).split("\n").slice(1, 14).join("\n"));
  process.exit(0);
}

// ---------------------------------------------------------------- アプリの js を読む
installBrowserStubs();
let relay = null;
try { relay = await readJSON(opt.relay); } catch { /* 仮想通貨の値段なし */ }
installFetch({ appDir: opt.app, relay });
const imp = (f) => import(pathToFileURL(path.join(opt.app, "js", f)).href);
const { store } = await imp("store.js");
const engine = await imp("engine.js");
const { market } = await imp("market.js");
const { feed } = await imp("feed.js");
const { crypto: cc } = await imp("crypto.js");
const catalog = await imp("catalog.js");
const cal = await imp("calendar.js");
const codec = await imp("shared-codec.js");
const U = await imp("util.js");

const now0 = Date.now();
const jt = (t) => (t ? U.jdatetime(t).slice(5, 16) : "—");
const P = (x, ccy = "JPY") => U.price(x, ccy);
const pc = (x, d = 1) => (x == null || !isFinite(x) ? "—" : (x >= 0 ? "+" : "") + (x * 100).toFixed(d) + "%");
const nm = (key) => catalog.info(key).name;

// ---------------------------------------------------------------- 口座（共有スレッド）の読み書き
let profiles = [];
try { profiles = await readJSON(opt.profiles); } catch { profiles = []; }

async function openEnvelope(p, file) {
  try { return await codec.openShared(p.id, p.key, await readJSON(file)); } catch { return null; }
}

async function loadThreads() {
  const threads = [];
  for (const p of profiles) {
    const a = await openEnvelope(p, path.join(opt.shared, p.id + ".json"));
    const b = await openEnvelope(p, path.join(opt.state, p.id + ".json"));
    const pick = a && b ? (Date.parse(a.exportedAt) >= Date.parse(b.exportedAt) ? a : b) : a || b;
    if (!pick) { console.log(`!! ${p.alias}: 口座データを開けません（${p.id}）`); continue; }
    if (pick === b && a !== b) console.log(`(${p.alias}: バックアップの方が新しいので、そちらを使います)`);
    const t = pick.threads[0];
    if (t.id !== p.threadId) { console.log(`!! ${p.alias}: スレッドIDが一致しません`); continue; }
    for (const k of ["deposits", "watch", "orders", "fills", "hist", "notices"]) t[k] ||= [];
    t.pos ||= {}; t.realized ||= 0; t.seq ||= t.orders.length;
    t.claude ||= { v: 1, plans: {}, log: [] };
    t.claude.plans ||= {}; t.claude.log ||= [];
    p.thread = t;
    threads.push(t);
  }
  store.data = { v: 1, rev: 0, threads };
  return threads;
}

function tidy(t) {
  for (const o of t.orders) if (o.status !== "open") { delete o.st; }
  const open = t.orders.filter((o) => o.status === "open");
  const closed = t.orders.filter((o) => o.status !== "open");
  if (closed.length > 200) t.orders = [...open, ...closed.slice(0, 200)].sort((a, b) => b.id - a.id);
  if (t.fills.length > 400) t.fills.length = 400;
  if (t.claude.log.length > 80) t.claude.log.length = 80;
}

async function saveThreads() {
  for (const p of profiles) {
    const t = p.thread;
    if (!t) continue;
    tidy(t);
    const v = engine.valuation(t);
    engine.recordHistory(t, v);
    const snapshot = { app: "kasou-shoken", v: 1, exportedAt: new Date().toISOString(), threads: [t] };
    const env = await codec.sealShared(p.id, p.key, snapshot);
    await writeJSON(path.join(opt.shared, p.id + ".json"), env);
    await writeJSON(path.join(opt.state, p.id + ".json"), env);
  }
  console.log(`>> 保存しました（${profiles.filter((p) => p.thread).map((p) => p.alias).join("・")}）`);
}

const byAlias = (a) => profiles.find((p) => p.alias === a || p.threadId === a || p.id === a)?.thread || null;

// ---------------------------------------------------------------- 値段の準備
async function prepare(extraKeys = []) {
  await catalog.loadJpNames((p) => feed.urlAsync(p));
  await feed.ready();
  await market.loadIndices().catch(() => {});
  if (relay) await cc.init();
  const keys = new Set(extraKeys);
  for (const t of store.threads()) {
    for (const k of Object.keys(t.pos)) keys.add(k);
    for (const o of t.orders) if (o.status === "open") keys.add(o.key);
    for (const k of Object.keys(t.claude?.plans || {})) keys.add(k);
  }
  const stockKeys = [...keys].filter((k) => /^(jp|us):/.test(k));
  if (stockKeys.length) await feed.syncBuckets(stockKeys);
  return [...keys];
}

function feedLine() {
  const jp = feed.marketInfo("jp");
  const st = cal.marketState("jp");
  const phase = { open: "取引時間中", lunch: "昼休み", pre: "寄り前", after: "大引け後", closed: "休場日" }[st.phase] || st.phase;
  let s = `東証: ${phase}（次の取引日 ${st.sessionDay || "—"}）｜株価データ: ${jt(jp?.updatedAt)} 取得・最後の約定 ${jt(jp?.lastTrade)}`;
  if (relay) {
    const age = Math.round((Date.now() - (relay.fetchedAt || 0)) / 1000);
    s += `\n仮想通貨の値段: リレー ${jt(relay.fetchedAt)}（${age}秒前${age > 170 ? "・古いので成行は約定しません。relay.sh をやり直す" : ""}）`;
  } else s += "\n仮想通貨の値段: なし（relay.sh を先に）";
  return s;
}

function indexLine() {
  const out = [];
  for (const ix of catalog.INDICES) {
    const q = market.quote(ix.key);
    if (!q) continue;
    out.push(`${ix.short} ${U.n(q.price, ix.key === "fx:USDJPY" ? 2 : 0)}（${pc(q.changePct, 2)}）`);
  }
  return out.join("｜");
}

async function indexTrend(code = "N225") {
  const rows = await feed.indexDaily(code).catch(() => []);
  const q = market.quote("ix:" + code);
  if (!rows.length) return null;
  const closes = rows.map((r) => r[4]);
  const last = rows[rows.length - 1];
  const live = q?.price ?? last[4];
  const xs = q && String(last[0]) !== cal.dayOf("jp", q.time || Date.now()) ? [...closes, live] : closes;
  return {
    price: live, ma5: ta.sma(xs, 5), ma25: ta.sma(xs, 25), ma75: ta.sma(xs, 75), ma25prev: ta.sma(xs, 25, xs.length - 5),
    rsi: ta.rsi(xs, 14), chg5: ta.pctChg(live, xs[xs.length - 6]), chg20: ta.pctChg(live, xs[xs.length - 21]),
    hh60: ta.maxOf(xs.slice(-60)), lastDay: last[0],
  };
}

// ---------------------------------------------------------------- 表示
function report(t, alias) {
  const v = engine.valuation(t);
  const j = t.claude;
  const lines = [];
  lines.push(`\n=== [${alias}] ${t.name} ===`);
  lines.push(`総資産 ${U.n(v.total)}円（元本比 ${U.signed(v.pnl)}円 / ${pc(v.pnlPct, 2)}）｜現金 ${U.n(v.cash)}｜買付余力 ${U.n(v.power)}｜実現損益 ${U.signed(v.realized)}｜評価損益 ${U.signed(v.unrealized)}`);
  if (v.rows.length) {
    lines.push("保有:");
    for (const r of v.rows.sort((a, b) => b.value - a.value)) {
      const plan = j.plans[r.key] || {};
      const px = r.price;
      const ccy = r.info.ccy;
      const warn = [];
      if (plan.stop != null && px != null && px <= plan.stop) warn.push("⚠損切りライン以下");
      if (plan.target != null && px != null && px >= plan.target) warn.push("★目標到達");
      lines.push(`  ${r.key} ${r.info.name} ${U.qtyText(r.qty, r.info.mkt === "cc" ? " " + r.info.code : r.info.qtyUnit)} 平均${P(r.avgUsd ?? r.avg, r.avgUsd ? "USD" : "JPY")} → 現値${P(px, ccy)}`
        + `（損益 ${pc(r.pnlPct)} ${U.signed(r.pnl)}円・前日比 ${pc(r.quote?.changePct)}）評価${U.n(r.value)}円 比率${pc(r.value / v.total, 0).replace("+", "")}`
        + `\n      損切り ${plan.stop != null ? P(plan.stop, ccy) : "未設定"}・目標 ${plan.target != null ? P(plan.target, ccy) : "—"}${plan.note ? "・" + plan.note : ""}${warn.length ? "  " + warn.join(" ") : ""}`);
    }
  } else lines.push("保有: なし");
  const open = t.orders.filter((o) => o.status === "open");
  if (open.length) {
    lines.push("待機中の注文:");
    for (const o of open) {
      lines.push(`  #${o.id}（${o.no}）${o.key} ${nm(o.key)} ${o.side === "buy" ? "買" : "売"} ${o.type === "market" ? "成行" : "指値 " + P(o.limit, catalog.info(o.key).ccy)} ${o.qty}${o.oddLot ? "（単元未満）" : ""} 期限${o.expDay || o.tif}・受付 ${jt(o.createdAt)}`);
    }
  }
  const recentOrders = t.orders.filter((o) => o.status !== "open" && (o.closedAt || 0) > now0 - 3 * 864e5).slice(0, 8);
  if (recentOrders.length) {
    lines.push("最近の結果（3日）:");
    for (const o of recentOrders) {
      const st = engine.STATUS[o.status] || o.status;
      lines.push(`  #${o.id} ${o.key} ${nm(o.key)} ${o.side === "buy" ? "買" : "売"} ${o.qty} ${st}${o.status === "filled" ? ` @${P(o.fillPrice, catalog.info(o.key).ccy)}（${o.how}・${jt(o.filledAt)}）${o.pnl != null ? " 損益" + U.signed(o.pnl) : ""}` : o.reason ? "（" + o.reason + "）" : ""}`);
    }
  }
  if (j.log.length) {
    lines.push("メモ（新しい順・3件）:");
    for (const x of j.log.slice(0, 3)) lines.push(`  ${jt(x.t)} ${x.text}`);
  }
  console.log(lines.join("\n"));
}

// ---------------------------------------------------------------- 日本株のふるい分け
async function loadAllJp() {
  await feed.ready();
  const bks = Array.from({ length: 16 }, (_, i) => "jp:" + String(i).padStart(2, "0"));
  await Promise.all(bks.map((bk) => feed.loadBucket(bk, new Set(), false)));
  const rows = [];
  for (const bk of bks) for (const [code, r] of feed.buckets.get(bk)?.latest || []) rows.push({ code, r });
  return rows;
}

function stockMetrics(code, r, daily, today) {
  const bars = daily.map(([day, o, h, l, c, v]) => ({ day: String(day), o, h, l, c, v })).filter((b) => b.c != null);
  const [p, prev, o0, h0, l0, v0] = r;
  const last = bars[bars.length - 1];
  let partial = false;
  if (p != null && o0 != null && (!last || last.day < today)) { bars.push({ day: today, o: o0, h: h0, l: l0, c: p, v: v0 }); partial = true; }
  if (bars.length < 30) return null;
  const cs = bars.map((b) => b.c);
  const c = cs[cs.length - 1];
  const done = partial ? bars.slice(0, -1) : bars;
  const tv = done.slice(-20).map((b) => b.c * (b.v || 0));
  const vol20 = ta.sma(done.map((b) => b.v || 0), 20);
  const prior = bars.slice(0, -1);
  return {
    code, c, prev, chg1: prev ? c / prev - 1 : null, partial,
    ma5: ta.sma(cs, 5), ma25: ta.sma(cs, 25), ma75: ta.sma(cs, 75), ma25p: ta.sma(cs, 25, cs.length - 5),
    hh20: ta.maxOf(prior.slice(-20).map((b) => b.h)), hh60: ta.maxOf(prior.slice(-60).map((b) => b.h)),
    ll20: ta.minOf(prior.slice(-20).map((b) => b.l)),
    rsi: ta.rsi(cs, 14), atr: ta.atr(bars.map((b) => ({ h: b.h, l: b.l, c: b.c })), 14),
    turn20: tv.length ? tv.reduce((s, x) => s + x, 0) / tv.length : 0,
    volr: vol20 ? (partial ? v0 : done[done.length - 1].v) / vol20 : null,
    chg5: ta.pctChg(c, cs[cs.length - 6]), chg20: ta.pctChg(c, cs[cs.length - 21]), chg60: ta.pctChg(c, cs[cs.length - 61]),
  };
}

async function screen(top) {
  const all = await loadAllJp();
  const today = feed.meta.jp.last[0];
  const stocks = all.filter(({ code, r }) => ["P", "S", "G"].includes(catalog.info("jp:" + code).seg) && r[0] != null);
  const ms = [];
  await Promise.all(stocks.map(async ({ code, r }) => {
    const d = await feed.daily("jp:" + code, 5).catch(() => []);
    const m = stockMetrics(code, r, d, today);
    if (m) ms.push(m);
  }));
  // 地合い（騰落・25日線より上の割合）
  const prime = ms.filter((m) => catalog.info("jp:" + m.code).seg === "P");
  const up = prime.filter((m) => m.chg1 > 0).length, down = prime.filter((m) => m.chg1 < 0).length;
  const above25 = prime.filter((m) => m.ma25 && m.c > m.ma25).length;
  console.log(`\n--- 地合い（東証プライム ${prime.length}銘柄・データ ${today}${ms[0]?.partial ? " 場中" : ""}）: 値上がり ${up}・値下がり ${down}｜25日線より上 ${(above25 / prime.length * 100).toFixed(0)}%`);

  const liquid = ms.filter((m) => m.turn20 >= 5e8 && m.c >= 200);
  const fmt = (m) => {
    const i = catalog.info("jp:" + m.code);
    return `${m.code} ${i.name.slice(0, 14)}（${i.seg}・${(i.sector || "").slice(0, 6)}）${U.n(m.c, m.c < 1000 ? 1 : 0)}円 日${pc(m.chg1)} 週${pc(m.chg5)} 月${pc(m.chg20)} 3月${pc(m.chg60, 0)}`
      + `｜25日線比${pc(m.c / m.ma25 - 1)} 20日高値比${pc(m.c / m.hh20 - 1)} RSI${m.rsi?.toFixed(0)} ATR${pc(m.atr / m.c)} 売買代金${(m.turn20 / 1e8).toFixed(0)}億 出来高${m.volr?.toFixed(1)}倍`;
  };
  // 順張り：上昇トレンドで高値圏（飛びつきすぎは除く）
  const trend = liquid.filter((m) => m.ma25 && m.ma75 && m.c > m.ma25 && m.ma25 > m.ma75 && m.ma25 > m.ma25p
    && m.c >= m.hh20 * 0.97 && m.chg1 < 0.07 && m.rsi >= 50 && m.rsi <= 78 && m.c / m.ma25 - 1 < 0.15);
  const rank = (arr, f) => { const s = [...arr].sort((a, b) => f(a) - f(b)); s.forEach((m, i) => { m._r = (m._r || 0) + i / Math.max(1, s.length - 1); }); };
  trend.forEach((m) => { m._r = 0; });
  rank(trend, (m) => m.chg60 ?? -1);
  rank(trend, (m) => m.chg20 ?? -1);
  rank(trend, (m) => Math.min(m.volr || 0, 3));
  rank(trend, (m) => -Math.abs(m.c / m.ma25 - 1 - 0.04));
  trend.sort((a, b) => b._r - a._r);
  console.log(`\n--- 順張り候補（上昇トレンド・20日高値圏・売買代金5億以上）${trend.length}銘柄から上位 ${top}`);
  for (const m of trend.slice(0, top)) console.log("  " + fmt(m));
  // 押し目：強い上昇トレンドで25日線付近まで下げた
  const dip = liquid.filter((m) => m.ma25 && m.ma75 && m.ma25 > m.ma75 && m.ma25 > m.ma25p && (m.chg60 ?? 0) > 0.1
    && Math.abs(m.c / m.ma25 - 1) <= 0.025 && m.rsi >= 38 && m.rsi <= 56);
  dip.sort((a, b) => (b.chg60 ?? 0) - (a.chg60 ?? 0));
  console.log(`\n--- 押し目候補（強い上昇トレンド・25日線±2.5%）${dip.length}銘柄から上位 ${Math.ceil(top / 2)}`);
  for (const m of dip.slice(0, Math.ceil(top / 2))) console.log("  " + fmt(m));
  // 今日よく動いた銘柄（参考・低位株や材料株の動き）
  const movers = ms.filter((m) => m.turn20 >= 2e8);
  const act = [...movers].sort((a, b) => (b.chg1 ?? 0) - (a.chg1 ?? 0));
  console.log(`\n--- 値上がり率上位（売買代金2億以上・参考）`);
  for (const m of act.slice(0, 10)) console.log("  " + fmt(m));
  console.log(`\n--- 値下がり率上位（同）`);
  for (const m of act.slice(-6).reverse()) console.log("  " + fmt(m));
}

async function quote(keys) {
  const today = feed.meta?.jp?.last?.[0];
  for (const key of keys) {
    const i = catalog.info(key);
    const q = market.quote(key);
    if (!q) { console.log(`${key} ${i.name}: 値段なし`); continue; }
    let extra = "";
    if (i.mkt === "jp") {
      const d = await feed.daily(key, 5).catch(() => []);
      const r = feed.record(key);
      const m = r ? stockMetrics(i.code, r, d, today) : null;
      if (m) extra = `\n   25日線 ${U.n(m.ma25, 1)}・75日線 ${U.n(m.ma75, 1)}・20日高値 ${U.n(m.hh20)}・20日安値 ${U.n(m.ll20)}・ATR ${U.n(m.atr, 1)}（${pc(m.atr / m.c)}）・RSI ${m.rsi?.toFixed(0)}・売買代金20日平均 ${(m.turn20 / 1e8).toFixed(1)}億・週${pc(m.chg5)} 月${pc(m.chg20)} 3月${pc(m.chg60)}`;
    }
    const u = i.tradable ? engine.unitOf(key) : null;
    console.log(`${key} ${i.name}（${i.label}${u ? `・売買単位 ${u.step}${u.label}` : ""}）現値 ${P(q.price, i.ccy)}（前日比 ${pc(q.changePct, 2)}）始${P(q.open, i.ccy)} 高${P(q.high, i.ccy)} 安${P(q.low, i.ccy)} 出来高${U.n(q.volume)}・時刻 ${jt(q.time)}${q.ask ? `・売気配 ${P(q.ask)} 買気配 ${P(q.bid)}` : ""}${extra}`);
  }
}

// ---------------------------------------------------------------- 仮想通貨
const MAJOR = ["btc_jpy", "eth_jpy", "xrp_jpy", "sol_jpy"];

function cryptoBars(pair) {
  const rows = [];
  for (const [k, d] of Object.entries(relay?.candles || {})) {
    if (!k.startsWith(pair + "/1day/")) continue;
    for (const r of d?.data?.candlestick?.[0]?.ohlcv || []) rows.push(r);
  }
  const seen = new Set();
  return rows.map((r) => ({ t: r[5], o: +r[0], h: +r[1], l: +r[2], c: +r[3], v: +r[4] }))
    .filter((b) => !seen.has(b.t) && seen.add(b.t)).sort((a, b) => a.t - b.t);
}

function cryptoView() {
  if (!relay) { console.log("仮想通貨の値段がありません（relay.sh を先に）"); return; }
  const t = byAlias("crypto");
  const pairs = new Set(MAJOR);
  if (t) for (const k of [...t.watch, ...Object.keys(t.pos)]) { const c = catalog.info(k).coin; if (c?.bitbank) pairs.add(c.bitbank); }
  console.log(`\n--- 仮想通貨（bitbank・日足は UTC 0時区切り）`);
  for (const pair of pairs) {
    const tk = relay.tickers?.data?.find((x) => x.pair === pair);
    const bars = cryptoBars(pair);
    if (!tk) { console.log(`  ${pair}: 値段なし`); continue; }
    const last = +tk.last;
    const cs = bars.map((b) => b.c);
    if (bars.length && bars[bars.length - 1].t < Date.now() - 864e5 * 1.5) cs.push(last);
    else if (cs.length) cs[cs.length - 1] = last;
    const e20 = ta.ema(cs, 20), e50 = ta.ema(cs, 50), e200 = ta.ema(cs, 200);
    const a = ta.atr(bars.map((b) => ({ h: b.h, l: b.l, c: b.c })), 14);
    console.log(`  ${pair} ${U.n(last, last < 100 ? 3 : 0)}円（24h ${pc(last / +tk.open - 1)}・売 ${tk.sell} 買 ${tk.buy}）`
      + `｜EMA20 ${U.n(e20, 1)}（${pc(last / e20 - 1)}） EMA50 ${U.n(e50, 1)}（${pc(last / e50 - 1)}）${e200 ? ` EMA200 ${U.n(e200, 1)}（${pc(last / e200 - 1)}）` : ""}`
      + `｜RSI ${ta.rsi(cs, 14)?.toFixed(0)}・ATR ${pc(a / last)}・7日 ${pc(ta.pctChg(last, cs[cs.length - 8]))}・30日 ${pc(ta.pctChg(last, cs[cs.length - 31]))}`
      + `・30日高値 ${U.n(ta.maxOf(bars.slice(-30).map((b) => b.h)), 0)}・30日安値 ${U.n(ta.minOf(bars.slice(-30).map((b) => b.l)), 0)}（日足${bars.length}本）`);
  }
}

function relayRequest() {
  const pairs = new Set(MAJOR);
  const minute = [];
  const t = byAlias("crypto");
  for (const th of store.threads()) {
    for (const k of [...th.watch, ...Object.keys(th.pos)]) { const c = catalog.info(k).coin; if (c?.bitbank && k.startsWith("cc:")) pairs.add(c.bitbank); }
    for (const o of th.orders) {
      if (o.status !== "open" || !o.key.startsWith("cc:")) continue;
      const c = catalog.info(o.key).coin;
      if (!c?.bitbank) continue;
      pairs.add(c.bitbank);
      if (o.type === "limit") minute.push({ pair: c.bitbank, since: o.checkedTo || o.createdAt });
    }
  }
  void t;
  return { id: randomBytes(6).toString("hex"), at: Date.now(), pairs: [...pairs], minute };
}

// ---------------------------------------------------------------- 実行
const threads = await loadThreads();
if (cmd === "relay-request") {
  console.log(JSON.stringify(relayRequest()));
  process.exit(0);
}

if (cmd === "init") {
  const alias = opt.alias, name = opt.name, cash = Number(opt.cash || 1000000);
  if (!alias || !name || profiles.some((p) => p.alias === alias)) throw new Error("--alias（重複なし）と --name が必要です");
  const watch = (opt.watch || "").split(",").map((s) => s.trim()).filter(Boolean);
  const t = store.create({ name, cash, watch });
  t.claude = { v: 1, plans: {}, log: [{ t: Date.now(), text: "スレッドを作りました" }] };
  const p = { alias, id: randomBytes(12).toString("hex"), key: randomBytes(32).toString("base64url"), threadId: t.id, thread: t };
  profiles.push(p);
  await writeFile(opt.profiles, JSON.stringify(profiles.map(({ thread, ...x }) => x), null, 1));
  await prepare();
  await saveThreads();
  console.log(`共有リンク: https://rkkrk18941.github.io/compile-game/games/kasou-shoken/#/share/${p.id}/${p.key}`);
  process.exit(0);
}

let planKeys = [];
let plan = null;
if (cmd === "run") {
  if (!opt.plan) throw new Error("--plan plan.json が必要です");
  plan = await readJSON(opt.plan);
  for (const p of Object.values(plan)) for (const o of p.orders || []) planKeys.push(o.key);
}
const extra = (opt.keys || "").split(",").map((s) => s.trim()).filter(Boolean);
await prepare([...planKeys, ...extra]);
const changed = await engine.processAll();

console.log(`カソウ証券 Claude 口座 ${U.jdatetime(Date.now())}（日本時間）`);
console.log(feedLine());
console.log("指数: " + indexLine());
const n225 = await indexTrend("N225");
if (n225) console.log(`日経平均の位置: 5日線 ${U.n(n225.ma5)}・25日線 ${U.n(n225.ma25)}（${pc(n225.price / n225.ma25 - 1)}・${n225.ma25 > n225.ma25prev ? "上向き" : "下向き"}）・75日線 ${U.n(n225.ma75)}（${pc(n225.price / n225.ma75 - 1)}）・RSI ${n225.rsi?.toFixed(0)}・週 ${pc(n225.chg5)}・月 ${pc(n225.chg20)}`);
if (changed) console.log(">> 待機中の注文に約定・失効がありました");

if (cmd === "status") {
  for (const p of profiles) if (p.thread) report(p.thread, p.alias);
  if (changed || opt.write) await saveThreads();
} else if (cmd === "screen") {
  await screen(Number(opt.top));
  if (changed) await saveThreads();
} else if (cmd === "crypto") {
  cryptoView();
  if (changed) await saveThreads();
} else if (cmd === "quote") {
  await quote(extra);
} else if (cmd === "run") {
  // 売りを先に（余力のため）
  for (const [alias, p] of Object.entries(plan)) {
    const t = byAlias(alias);
    if (!t) { console.log(`!! ${alias}: スレッドが見つかりません`); continue; }
    console.log(`\n[${alias}] ${t.name}`);
    for (const id of p.cancel || []) console.log(`  取消 #${id}: ${engine.cancel(t, id) ? "OK" : "できません（待機中ではない）"}`);
    const orders = [...(p.orders || [])].sort((a, b) => (a.side === "sell" ? 0 : 1) - (b.side === "sell" ? 0 : 1));
    const later = [];
    const placeOne = (spec, last) => {
      const r = engine.place(t, { tif: "day", ...spec });
      const label = `${spec.key} ${nm(spec.key)} ${spec.side === "buy" ? "買" : "売"} ${spec.type === "market" ? "成行" : "指値" + spec.limit} ${spec.qty}${spec.oddLot ? "（単元未満）" : ""}`;
      // 売りが「数量を超えています」のときは、買い（仮想通貨はすぐ約定）のあとでもう一度
      if (!r.ok && !last && spec.side === "sell" && /売れる数量/.test(r.error || "")) { later.push(spec); return; }
      if (!r.ok) console.log(`  ✗ ${label}: ${r.error}`);
      else console.log(`  ✓ ${label}: 受付 #${r.order.id}（${r.order.no}）${r.filled ? `→ 約定 @${r.filled.fillPrice}` : "・" + engine.timingNote(spec.key, spec.type)}`);
    };
    for (const spec of orders) placeOne(spec, false);
    for (const spec of later) placeOne(spec, true);
    for (const [k, v] of Object.entries(p.plans || {})) {
      if (v === null) delete t.claude.plans[k];
      else t.claude.plans[k] = { ...(t.claude.plans[k] || {}), ...v, at: Date.now() };
    }
    if (p.watch) t.watch = [...new Set([...t.watch, ...p.watch])];
    if (p.log) t.claude.log.unshift({ t: Date.now(), text: String(p.log).slice(0, 600) });
  }
  await engine.processAll();
  for (const p of profiles) if (p.thread) report(p.thread, p.alias);
  await saveThreads();
}
if (netLog.blocked.size || netLog.rawFail) console.log(`(通信: 失敗 ${netLog.rawFail}・届かない先 ${[...netLog.blocked].join(", ")})`);
process.exit(0);
