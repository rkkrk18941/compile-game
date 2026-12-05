#!/usr/bin/env node
// カソウ証券（games/kasou-shoken）の「共有スレッド」を、アプリと同じエンジン（js/engine.js）で動かす道具。
// Claude が毎回の売買で使う。口座のデータは暗号化して kasou-shared ブランチの snapshots/<共有ID>.json に置く。
//
//   node kasou.mjs status            待機中の注文を約定判定して、口座・市場の様子を出す（変化があれば保存）
//        --brief                     全スレッドを1行ずつ＋注意（損切り・目標・期限・−8%）だけ
//        --alias a,b                 指定したスレッドだけ詳しく
//   node kasou.mjs screen            日本株のふるい分け（順張り・押し目・値動き）
//        --mode teii|gyaku|oshime|breakout|growth|sector|day   戦略ごとの候補（STRATEGY.md）
//   node kasou.mjs crypto            仮想通貨の様子（日足のトレンド・7日の勢い・24時間安値からの戻り）
//   node kasou.mjs quote --keys jp:7203,cc:BTC   個別の値段と指標
//   node kasou.mjs size --alias X --key jp:7203 --stop 3300 [--risk 1] [--cap 25]   損切り幅から買う量
//   node kasou.mjs rebalance --alias X --weights jp:1306=25,jp:2510=15,…   目標の比率（%）に合わせる注文案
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
    brief: { type: "boolean", default: false }, mode: { type: "string" },
    key: { type: "string" }, stop: { type: "string" }, risk: { type: "string" }, cap: { type: "string" },
    weights: { type: "string" }, min: { type: "string" }, file: { type: "string" },
  },
});
const cmd = positionals[0] || "help";

const readJSON = async (f) => JSON.parse(await readFile(f, "utf8"));
const writeJSON = async (f, d) => { await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(d)); };

if (cmd === "help") {
  console.log((await readFile(new URL(import.meta.url), "utf8")).split("\n").slice(1, 18).join("\n"));
  process.exit(0);
}

// ---------------------------------------------------------------- 共有ID・共有鍵の束（暗号化）
// 定期実行の指示には stock・crypto の共有鍵だけを書き、ほかのスレッドの共有ID・共有鍵は
// この束（AES-256-GCM・鍵＝stock の共有鍵）で渡す。平文の共有鍵は画面にもファイルの外にも出さない。
//   node kasou.mjs profiles-pack                      … profiles.json 全体を暗号化した束（JSON）を出す
//   node kasou.mjs profiles-unpack --file bundle.json … 束を開いて profiles.json に足す（別名だけ表示）
if (cmd === "profiles-pack" || cmd === "profiles-unpack") {
  const { createCipheriv, createDecipheriv } = await import("node:crypto");
  const AAD = Buffer.from("kasou-claude-profiles/v1");
  let list = [];
  try { list = await readJSON(opt.profiles); } catch { list = []; }
  const master = list.find((p) => p.alias === "stock");
  if (!master) throw new Error("profiles.json に stock がありません");
  const k = Buffer.from(master.key, "base64url");
  if (cmd === "profiles-pack") {
    const iv = randomBytes(12);
    const c = createCipheriv("aes-256-gcm", k, iv);
    c.setAAD(AAD);
    const plain = JSON.stringify(list.map(({ alias, id, key, threadId }) => ({ alias, id, key, threadId })));
    const body = Buffer.concat([c.update(plain, "utf8"), c.final(), c.getAuthTag()]);
    console.log(JSON.stringify({ v: 1, iv: iv.toString("base64url"), data: body.toString("base64url") }));
  } else {
    if (!opt.file) throw new Error("--file bundle.json が必要です");
    const env = await readJSON(opt.file);
    const raw = Buffer.from(env.data, "base64url");
    const d = createDecipheriv("aes-256-gcm", k, Buffer.from(env.iv, "base64url"));
    d.setAAD(AAD);
    d.setAuthTag(raw.subarray(raw.length - 16));
    const got = JSON.parse(Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString("utf8"));
    const have = new Set(list.map((p) => p.alias));
    for (const p of got) if (!have.has(p.alias)) list.push(p);
    await writeFile(opt.profiles, JSON.stringify(list, null, 1), { mode: 0o600 });
    console.log(`profiles.json: ${list.length}スレッド（${list.map((p) => p.alias).join("・")}）`);
  }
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

// ---------------------------------------------------------------- 保有の日数・期限
const dayNum = (s) => String(s || "").replaceAll("-", "").replaceAll("/", "").slice(0, 8);
/** fromDay（含まない）から toDay（含む）までの東証の取引日の数 */
function tradingDaysBetween(fromDay, toDay) {
  let n = 0;
  let t = Date.UTC(+fromDay.slice(0, 4), +fromDay.slice(4, 6) - 1, +fromDay.slice(6, 8));
  for (let i = 0; i < 800; i++) {
    t += 864e5;
    const d = new Date(t);
    const s = d.toISOString().slice(0, 10).replaceAll("-", "");
    if (s > toDay) break;
    if (cal.isJpTradingDay(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate())) n++;
  }
  return n;
}
/** いまの保有を持ち始めた時刻（数量が0から増えた最後の買い） */
function entryTime(t, key) {
  const fs = t.fills.filter((f) => f.key === key).sort((a, b) => a.t - b.t);
  let q = 0, since = null;
  for (const f of fs) {
    const before = q;
    q += f.side === "buy" ? f.qty : -f.qty;
    if (q < 1e-12) { q = 0; since = null; } else if (before < 1e-12) since = f.t;
  }
  return since;
}
/** 保有の日数（株は取引日・仮想通貨は日） */
function heldText(t, key) {
  const since = entryTime(t, key);
  if (!since) return "";
  if (key.startsWith("cc:")) return `保有${((Date.now() - since) / 864e5).toFixed(1)}日`;
  return `保有${tradingDaysBetween(cal.dayOf("jp", since), cal.dayOf("jp", Date.now()))}取引日`;
}
/** plans の exitBy（YYYYMMDD・YYYY-MM-DD・ISO 時刻）を過ぎたか */
function pastExitBy(plan) {
  if (!plan?.exitBy) return false;
  const s = String(plan.exitBy);
  if (s.includes("T")) return Date.now() >= Date.parse(s);
  return cal.dayOf("jp", Date.now()) >= dayNum(s);
}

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
/** 保有ごとの注意（損切り・目標・期限） */
function warnings(r, plan) {
  const px = r.price;
  const warn = [];
  if (plan.stop != null && px != null && px <= plan.stop) warn.push("⚠損切りライン以下");
  if (plan.target != null && px != null && px >= plan.target) warn.push("★目標到達");
  if (pastExitBy(plan)) warn.push("⌛期限（exitBy）");
  return warn;
}

/** 1スレッド1行の一覧（--brief） */
function brief(t, alias) {
  const v = engine.valuation(t);
  const j = t.claude;
  const open = t.orders.filter((o) => o.status === "open");
  const head = `[${alias}] ${t.name.replace(/^Claude/, "")} 総資産 ${U.n(v.total)}（${pc(v.pnlPct, 2)}）現金${pc(v.cash / v.total, 0).replace("+", "")}`
    + `｜保有 ${v.rows.length}${open.length ? `・待機注文 ${open.length}` : ""}${v.pnlPct <= -0.08 ? "  ⛔元本比−8%以下（新規買い停止）" : ""}`;
  const lines = [head];
  for (const r of v.rows.sort((a, b) => b.value - a.value)) {
    const plan = j.plans[r.key] || {};
    const warn = warnings(r, plan);
    lines.push(`   ${r.key} ${r.info.name.slice(0, 12)} ${pc(r.pnlPct)}（${P(r.price, r.info.ccy)}・損切り ${plan.stop != null ? P(plan.stop, r.info.ccy) : "—"}・目標 ${plan.target != null ? P(plan.target, r.info.ccy) : "—"}${plan.exitBy ? "・期限 " + plan.exitBy : ""}・${heldText(t, r.key)}・比率${pc(r.value / v.total, 0).replace("+", "")}）${warn.length ? " " + warn.join(" ") : ""}`);
  }
  for (const o of open) lines.push(`   待機 #${o.id} ${o.key} ${nm(o.key).slice(0, 10)} ${o.side === "buy" ? "買" : "売"} ${o.type === "market" ? "成行" : "指値" + P(o.limit, catalog.info(o.key).ccy)} ${o.qty}`);
  const done = t.orders.filter((o) => o.status === "filled" && (o.filledAt || 0) > now0 - 864e5).slice(0, 4);
  for (const o of done) lines.push(`   約定 #${o.id} ${o.key} ${nm(o.key).slice(0, 10)} ${o.side === "buy" ? "買" : "売"} ${o.qty} @${P(o.fillPrice, catalog.info(o.key).ccy)}（${jt(o.filledAt)}）${o.pnl != null ? " 損益" + U.signed(o.pnl) : ""}`);
  if (j.log[0]) lines.push(`   前回メモ ${jt(j.log[0].t)} ${j.log[0].text.slice(0, 160)}${j.log[0].text.length > 160 ? "…" : ""}`);
  console.log(lines.join("\n"));
}

function report(t, alias) {
  const v = engine.valuation(t);
  const j = t.claude;
  const lines = [];
  lines.push(`\n=== [${alias}] ${t.name} ===`);
  lines.push(`総資産 ${U.n(v.total)}円（元本比 ${U.signed(v.pnl)}円 / ${pc(v.pnlPct, 2)}）｜現金 ${U.n(v.cash)}｜買付余力 ${U.n(v.power)}｜実現損益 ${U.signed(v.realized)}｜評価損益 ${U.signed(v.unrealized)}${v.pnlPct <= -0.08 ? "  ⛔元本比−8%以下（新規買い停止）" : ""}`);
  if (v.rows.length) {
    lines.push("保有:");
    for (const r of v.rows.sort((a, b) => b.value - a.value)) {
      const plan = j.plans[r.key] || {};
      const px = r.price;
      const ccy = r.info.ccy;
      const warn = warnings(r, plan);
      lines.push(`  ${r.key} ${r.info.name} ${U.qtyText(r.qty, r.info.mkt === "cc" ? " " + r.info.code : r.info.qtyUnit)} 平均${P(r.avgUsd ?? r.avg, r.avgUsd ? "USD" : "JPY")} → 現値${P(px, ccy)}`
        + `（損益 ${pc(r.pnlPct)} ${U.signed(r.pnl)}円・前日比 ${pc(r.quote?.changePct)}）評価${U.n(r.value)}円 比率${pc(r.value / v.total, 0).replace("+", "")}・${heldText(t, r.key)}`
        + `\n      損切り ${plan.stop != null ? P(plan.stop, ccy) : "未設定"}・目標 ${plan.target != null ? P(plan.target, ccy) : "—"}${plan.exitBy ? "・期限 " + plan.exitBy : ""}${plan.note ? "・" + plan.note : ""}${warn.length ? "  " + warn.join(" ") : ""}`);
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

// ---------------------------------------------------------------- 戦略ごとのふるい分け（screen --mode）
async function allMetrics(months = 5) {
  const all = await loadAllJp();
  const today = feed.meta.jp.last[0];
  const stocks = all.filter(({ code, r }) => ["P", "S", "G"].includes(catalog.info("jp:" + code).seg) && r[0] != null);
  const ms = [];
  await Promise.all(stocks.map(async ({ code, r }) => {
    const d = await feed.daily("jp:" + code, months).catch(() => []);
    const m = stockMetrics(code, r, d, today);
    if (!m) return;
    const i = catalog.info("jp:" + code);
    Object.assign(m, { seg: i.seg, sector: i.sector || "", name: i.name, o: r[2], h: r[3], l: r[4], v: r[5], daily: d });
    m.pos = m.h > m.l ? (m.c - m.l) / (m.h - m.l) : null;          // 当日の値幅の中の位置（1=高値）
    m.gap = m.prev && m.o ? m.o / m.prev - 1 : null;               // 寄りの窓
    m.turn1 = m.c * (m.v || 0);                                    // 当日の売買代金
    ms.push(m);
  }));
  return { ms, today };
}

const median = (xs) => { const s = xs.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };

function fmtM(m) {
  return `${m.code} ${m.name.slice(0, 12)}（${m.seg}・${m.sector.slice(0, 6)}）${U.n(m.c, m.c < 1000 ? 1 : 0)}円 日${pc(m.chg1)} 窓${pc(m.gap)} 値幅内${m.pos == null ? "—" : (m.pos * 100).toFixed(0) + "%"} 週${pc(m.chg5)} 月${pc(m.chg20)} 3月${pc(m.chg60, 0)}`
    + `｜25日線比${pc(m.c / m.ma25 - 1)} RSI${m.rsi?.toFixed(0)} ATR${pc(m.atr / m.c)} 代金20日${(m.turn20 / 1e8).toFixed(1)}億・当日${(m.turn1 / 1e8).toFixed(1)}億 出来高${m.volr?.toFixed(1)}倍`;
}

async function screenMode(mode, top = 25) {
  const { ms, today } = await allMetrics(5);
  const partial = ms[0]?.partial;
  console.log(`\n--- screen --mode ${mode}（データ ${today}${partial ? " 場中" : ""}・${ms.length}銘柄）`);
  const show = (title, arr, n = top) => {
    console.log(`\n${title}：${arr.length}銘柄${arr.length > n ? `（上位 ${n}）` : ""}`);
    for (const m of arr.slice(0, n)) console.log("  " + fmtM(m));
  };
  if (mode === "teii") {
    const base = ms.filter((m) => m.c >= 30 && m.turn20 >= 3e7 && m.turn1 >= 1e8 && (m.volr ?? 0) >= 2.5 && m.chg1 >= 0.04 && m.chg1 <= 0.22);
    base.sort((a, b) => (b.volr * b.chg1) - (a.volr * a.chg1));
    show("低位株（700円以下）・出来高2.5倍以上・当日+4〜+22%", base.filter((m) => m.c <= 700));
    show("仕手っぽい急騰（700円超）・同じ条件", base.filter((m) => m.c > 700), Math.ceil(top / 2));
    console.log("  ※ 週+60%超は天井づかみに注意。値幅内の位置が低い（上ひげ）ものは避ける");
  } else if (mode === "gyaku") {
    const arr = ms.filter((m) => m.seg === "P" && m.turn20 >= 2e9 && m.c >= 300 && m.ma25 && m.rsi <= 35 && m.c <= m.ma25 * 0.93);
    arr.sort((a, b) => (a.c / a.ma25) - (b.c / b.ma25));
    for (const m of arr) m.name = (m.rsi <= 30 && m.c <= m.ma25 * 0.9 ? "◎" : "△") + m.name;
    show("売られすぎの大型株（プライム・代金20億以上・RSI35以下・25日線−7%以下。◎＝ルールの条件 RSI30以下かつ−10%以下）", arr);
    console.log("  ※ 下げ止まりの目安：当日プラス、または値幅内の位置50%以上（安値から戻している）");
  } else if (mode === "oshime") {
    const arr = ms.filter((m) => m.turn20 >= 5e8 && m.c >= 200 && m.ma25 && m.ma75 && m.ma25 > m.ma75 && m.ma25 > m.ma25p
      && (m.chg60 ?? 0) >= 0.1 && Math.abs(m.c / m.ma25 - 1) <= 0.03 && m.rsi >= 38 && m.rsi <= 58);
    arr.sort((a, b) => (b.chg60 ?? 0) - (a.chg60 ?? 0));
    show("押し目（3か月+10%以上の上昇トレンド・25日線±3%・RSI38〜58）", arr);
    console.log("  ※ 下げ止まり（当日プラスか値幅内の位置50%以上）を確かめてから");
  } else if (mode === "breakout") {
    // ATR 1%未満（TOB・合併などで値動きが止まった銘柄）は除く
    const pre = ms.filter((m) => m.turn20 >= 5e8 && m.c >= 300 && m.hh60 && m.c >= m.hh60 && (m.volr ?? 0) >= 1.5
      && m.chg1 >= 0 && m.chg1 <= 0.08 && m.ma25 > m.ma25p && m.atr / m.c >= 0.01);
    // 52週高値：月足（去年・今年）＋今月の日足（今日を除く）
    const ym = +today.slice(0, 6);
    const from = (Math.floor(ym / 100) - 1) * 100 + (ym % 100);   // 12か月前の月
    await Promise.all(pre.map(async (m) => {
      const mon = await feed.monthly("jp:" + m.code, 1).catch(() => []);
      const hs = mon.filter((r) => +r[0] >= from && +r[0] < ym).map((r) => r[2]);
      const cur = (m.daily || []).filter((r) => String(r[0]).slice(0, 6) === String(ym) && String(r[0]) < today).map((r) => r[2]);
      m.hh52 = ta.maxOf([...hs, ...cur]);
    }));
    const arr = pre.filter((m) => m.hh52 && m.c >= m.hh52);
    arr.sort((a, b) => (b.volr ?? 0) - (a.volr ?? 0));
    show("52週高値の更新（出来高1.5倍以上・当日0〜+8%・25日線上向き）", arr);
    const near = pre.filter((m) => !(m.hh52 && m.c >= m.hh52));
    show("参考：3か月高値は更新したが52週高値の手前", near, Math.ceil(top / 3));
  } else if (mode === "growth") {
    const arr = ms.filter((m) => m.seg === "G" && m.turn20 >= 3e8 && m.c >= 200 && (m.chg20 ?? 0) >= 0.1 && m.ma5 && m.ma25
      && m.c > m.ma5 && m.ma5 > m.ma25 && m.rsi >= 50 && m.rsi <= 82 && m.chg1 >= -0.03 && m.chg1 <= 0.1);
    arr.sort((a, b) => (b.chg20 ?? 0) - (a.chg20 ?? 0));
    show("グロース市場の勢い（月+10%以上・現値＞5日線＞25日線・RSI50〜82・当日−3〜+10%・代金3億以上）", arr);
  } else if (mode === "sector") {
    const pool = ms.filter((m) => m.seg === "P" && m.turn20 >= 5e8 && m.sector);
    const by = new Map();
    for (const m of pool) { if (!by.has(m.sector)) by.set(m.sector, []); by.get(m.sector).push(m); }
    const secs = [...by.entries()].filter(([, a]) => a.length >= 5).map(([s, a]) => ({
      s, n: a.length, m20: median(a.map((m) => m.chg20)), m60: median(a.map((m) => m.chg60)), m5: median(a.map((m) => m.chg5)),
      up: a.filter((m) => m.c > m.ma25).length / a.length, a,
    }));
    for (const x of secs) x.score = (x.m20 ?? 0) + (x.m60 ?? 0) / 2;
    secs.sort((a, b) => b.score - a.score);
    console.log("\n業種の勢い（プライム・代金5億以上・5銘柄以上の業種。点数＝月の中央値＋3か月の中央値÷2）");
    secs.forEach((x, k) => console.log(`  ${String(k + 1).padStart(2)}. ${x.s}（${x.n}）点${pc(x.score)} 週${pc(x.m5)} 月${pc(x.m20)} 3月${pc(x.m60)} 25日線より上${(x.up * 100).toFixed(0)}%`));
    for (const x of secs.slice(0, 3)) {
      const lead = x.a.filter((m) => m.turn20 >= 1e9 && m.c > m.ma25 && m.rsi < 75)
        .sort((a, b) => ((b.chg20 ?? 0) + (b.chg60 ?? 0) / 2) - ((a.chg20 ?? 0) + (a.chg60 ?? 0) / 2));
      show(`上位業種「${x.s}」の主力（代金10億以上・25日線より上・RSI75未満）`, lead, 4);
    }
  } else if (mode === "day") {
    const arr = ms.filter((m) => m.seg === "P" && m.turn20 >= 2e9 && m.chg1 >= 0.015 && m.chg1 <= 0.06 && (m.pos ?? 0) >= 0.7 && m.c > m.ma25);
    arr.sort((a, b) => (b.chg1 * (b.pos ?? 0) * Math.min(b.volr ?? 0, 3)) - (a.chg1 * (a.pos ?? 0) * Math.min(a.volr ?? 0, 3)));
    show("デイトレ候補（プライム・代金20億以上・当日+1.5〜+6%・高値圏（値幅内70%以上）・25日線より上）", arr);
  } else {
    console.log("mode は teii・gyaku・oshime・breakout・growth・sector・day のどれか");
  }
}

// ---------------------------------------------------------------- 量の計算（size）・比率合わせ（rebalance）
function sizeCmd() {
  const t = byAlias(opt.alias);
  if (!t || !opt.key || !opt.stop) { console.log("--alias・--key・--stop が必要です"); return; }
  const key = opt.key, stop = Number(opt.stop), risk = Number(opt.risk || 1) / 100, cap = Number(opt.cap || 25) / 100;
  const q = market.quote(key);
  const i = catalog.info(key);
  if (!q?.price) { console.log(`${key}: 値段なし`); return; }
  const v = engine.valuation(t);
  const px = q.price, R = px - stop;
  if (!(R > 0)) { console.log(`損切りライン ${stop} が現値 ${px} 以上です`); return; }
  const byRisk = (v.total * risk) / R, byCap = (v.total * cap) / px;
  const power = engine.buyingPower(t) / (i.mkt === "cc" ? 1 : 1.05);
  const raw = Math.min(byRisk, byCap, power / px);
  console.log(`\n[${opt.alias}] 総資産 ${U.n(v.total)}・余力 ${U.n(engine.buyingPower(t))}｜${key} ${i.name} 現値 ${P(px, i.ccy)}・損切り ${P(stop, i.ccy)}（${pc(stop / px - 1)}）`);
  console.log(`  リスク${(risk * 100).toFixed(1)}%で ${byRisk.toFixed(i.mkt === "cc" ? 6 : 0)}・上限${(cap * 100).toFixed(0)}%で ${byCap.toFixed(i.mkt === "cc" ? 6 : 0)}・余力で ${(power / px).toFixed(i.mkt === "cc" ? 6 : 0)} → 小さい方`);
  let spec;
  if (i.mkt === "cc") {
    const qty = Math.floor(raw * 1e6) / 1e6;
    spec = { key, side: "buy", type: "market", qty };
  } else if (i.unit === 100 && raw >= 100) {
    spec = { key, side: "buy", type: "market", qty: Math.floor(raw / 100) * 100 };
  } else if (i.unit === 100) {
    spec = { key, side: "buy", type: "market", qty: Math.floor(raw), oddLot: true };
  } else {
    spec = { key, side: "buy", type: "market", qty: Math.floor(raw) };
  }
  if (!(spec.qty > 0)) { console.log("  → 買える量がありません"); return; }
  const loss = spec.qty * R, value = spec.qty * px;
  console.log(`  → ${JSON.stringify(spec)}  （約${U.n(value)}円・総資産の${pc(value / v.total, 1).replace("+", "")}・損切りで −${U.n(loss)}円＝${pc(loss / v.total, 2).replace("+", "")}）`);
}

function rebalanceCmd() {
  const t = byAlias(opt.alias);
  if (!t || !opt.weights) { console.log("--alias と --weights jp:1306=25,… が必要です"); return; }
  const w = new Map();
  for (const part of opt.weights.split(",")) {
    const [k, x] = part.split("=").map((s) => s.trim());
    if (k && x) w.set(k, Number(x) / 100);
  }
  const sumW = [...w.values()].reduce((s, x) => s + x, 0);
  if (sumW > 1.0001) { console.log(`比率の合計が ${(sumW * 100).toFixed(1)}% です（100%以下に）`); return; }
  const v = engine.valuation(t);
  const minTrade = Number(opt.min || 1) / 100 * v.total;
  const keys = new Set([...w.keys(), ...Object.keys(t.pos)]);
  const orders = [];
  console.log(`\n[${opt.alias}] 総資産 ${U.n(v.total)}・現金 ${U.n(v.cash)}・余力 ${U.n(engine.buyingPower(t))}（${(Number(opt.min || 1)).toFixed(1)}%未満の差は動かさない）`);
  for (const key of keys) {
    const i = catalog.info(key);
    const q = market.quote(key);
    if (!q?.price) { console.log(`  ${key} ${i.name}: 値段なし`); continue; }
    const held = t.pos[key]?.qty || 0;
    const cur = held * q.price;
    const target = (w.get(key) || 0) * v.total;
    const diff = target - cur;
    const odd = i.mkt === "jp" && i.unit === 100;
    let qty = Math.abs(diff) / q.price;
    qty = i.mkt === "cc" ? Math.floor(qty * 1e6) / 1e6 : Math.floor(qty);
    if (diff < 0 && !w.has(key)) qty = held;                     // 対象外の保有は全部売る
    if (diff < 0) qty = Math.min(qty, held);
    const line = `  ${key} ${i.name.slice(0, 16)} 現値${P(q.price, i.ccy)} 今${pc(cur / v.total, 1).replace("+", "")} → 目標${((w.get(key) || 0) * 100).toFixed(1)}%`;
    if (Math.abs(diff) < minTrade && w.has(key)) { console.log(line + " … そのまま"); continue; }
    if (!(qty > 0)) { console.log(line + " … 単位未満"); continue; }
    const spec = { key, side: diff > 0 ? "buy" : "sell", type: "market", qty };
    if (odd && (spec.side === "buy" || qty % 100 !== 0)) spec.oddLot = true;
    orders.push(spec);
    console.log(line + ` … ${spec.side === "buy" ? "買" : "売"} ${qty}（約${U.n(qty * q.price)}円）`);
  }
  orders.sort((a, b) => (a.side === "sell" ? 0 : 1) - (b.side === "sell" ? 0 : 1));
  const need = orders.filter((o) => o.side === "buy").reduce((s, o) => s + o.qty * market.quote(o.key).price * (o.key.startsWith("cc:") ? 1 : 1.05), 0);
  if (need > engine.buyingPower(t)) console.log(`  ⚠ 買いに約${U.n(need)}円（成行の5%増し込み）必要で余力 ${U.n(engine.buyingPower(t))} を超えます。株の売りは約定まで現金にならないので、買いは次の回に回すか量を減らす`);
  console.log(`  orders: ${JSON.stringify(orders)}`);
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

function cryptoHourly(pair) {
  const rows = [];
  for (const [k, d] of Object.entries(relay?.candles || {})) {
    if (!k.startsWith(pair + "/1hour/")) continue;
    for (const r of d?.data?.candlestick?.[0]?.ohlcv || []) rows.push(r);
  }
  const seen = new Set();
  return rows.map((r) => ({ t: r[5], o: +r[0], h: +r[1], l: +r[2], c: +r[3] }))
    .filter((b) => !seen.has(b.t) && seen.add(b.t)).sort((a, b) => a.t - b.t);
}

function cryptoView() {
  if (!relay) { console.log("仮想通貨の値段がありません（relay.sh を先に）"); return; }
  const pairs = new Set(MAJOR);
  for (const th of store.threads()) {
    for (const k of [...th.watch, ...Object.keys(th.pos)]) { const c = catalog.info(k).coin; if (c?.bitbank && k.startsWith("cc:")) pairs.add(c.bitbank); }
  }
  for (const k of Object.keys(relay.candles || {})) if (k.includes("/1day/")) pairs.add(k.split("/")[0]);
  console.log(`\n--- 仮想通貨（bitbank・日足は UTC 0時区切り・1時間足は直近24本）`);
  const rank = [];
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
    const hb = cryptoHourly(pair).slice(-24);
    const low24 = hb.length ? Math.min(...hb.map((b) => b.l)) : null, high24 = hb.length ? Math.max(...hb.map((b) => b.h)) : null;
    const r = ta.rsi(cs, 14), c7 = ta.pctChg(last, cs[cs.length - 8]);
    const trend = e20 && e50 ? (last > e20 && e20 > e50 ? "上昇" : last < e50 ? "下落" : "中間") : "—";
    if (bars.length >= 60) rank.push({ pair, c7, c30: ta.pctChg(last, cs[cs.length - 31]), trend, r, d20: e20 ? last / e20 - 1 : null });
    console.log(`  ${pair} ${U.n(last, last < 100 ? 3 : 0)}円（24h ${pc(last / +tk.open - 1)}・売 ${tk.sell} 買 ${tk.buy}）［${trend}］`
      + `｜EMA20 ${U.n(e20, 1)}（${pc(last / e20 - 1)}） EMA50 ${U.n(e50, 1)}（${pc(last / e50 - 1)}）${e200 ? ` EMA200 ${U.n(e200, 1)}（${pc(last / e200 - 1)}）` : ""}`
      + `｜RSI ${r?.toFixed(0)}・ATR ${pc(a / last)}・7日 ${pc(c7)}・30日 ${pc(ta.pctChg(last, cs[cs.length - 31]))}`
      + `・30日高値 ${U.n(ta.maxOf(bars.slice(-30).map((b) => b.h)), 0)}・30日安値 ${U.n(ta.minOf(bars.slice(-30).map((b) => b.l)), 0)}（日足${bars.length}本）`
      + (hb.length ? `\n      1時間足24本: 安値 ${U.n(low24, last < 100 ? 3 : 0)}（そこから${pc(last / low24 - 1)}）・高値 ${U.n(high24, last < 100 ? 3 : 0)}（${pc(last / high24 - 1)}）・直近3本の終値 ${hb.slice(-3).map((b) => U.n(b.c, last < 100 ? 3 : 0)).join("→")}` : ""));
  }
  if (rank.length > 4) {
    rank.sort((a, b) => (b.c7 ?? -9) - (a.c7 ?? -9));
    console.log(`\n--- 7日の勢い順（日足60本以上）`);
    rank.forEach((x, k) => console.log(`  ${String(k + 1).padStart(2)}. ${x.pair} 7日${pc(x.c7)} 30日${pc(x.c30)}［${x.trend}］RSI${x.r?.toFixed(0)} EMA20比${pc(x.d20)}`));
  }
}

function relayRequest() {
  // bitbank の値段リレーは20銘柄まで。待機中の指値（1分足が要る）→ 保有 → 主要4つ → ウォッチの順に入れる
  const limit = [], held = [], watch = [];
  const minute = [];
  for (const th of store.threads()) {
    for (const o of th.orders) {
      if (o.status !== "open" || !o.key.startsWith("cc:")) continue;
      const c = catalog.info(o.key).coin;
      if (!c?.bitbank) continue;
      limit.push(c.bitbank);
      if (o.type === "limit") minute.push({ pair: c.bitbank, since: o.checkedTo || o.createdAt });
    }
    for (const k of Object.keys(th.pos)) { const c = catalog.info(k).coin; if (c?.bitbank && k.startsWith("cc:")) held.push(c.bitbank); }
    for (const k of th.watch) { const c = catalog.info(k).coin; if (c?.bitbank && k.startsWith("cc:")) watch.push(c.bitbank); }
  }
  const all = [...new Set([...limit, ...held, ...MAJOR, ...watch])];
  if (all.length > 20) console.error(`(値段リレーは20銘柄まで：${all.slice(20).join(",")} は今回は日足なし・値段だけ)`);
  return { id: randomBytes(6).toString("hex"), at: Date.now(), pairs: all.slice(0, 20), minute };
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
const helperKeys = [opt.key, ...(opt.weights || "").split(",").map((s) => s.split("=")[0].trim())].filter(Boolean);
await prepare([...planKeys, ...extra, ...helperKeys]);
const changed = await engine.processAll();

console.log(`カソウ証券 Claude 口座 ${U.jdatetime(Date.now())}（日本時間）`);
console.log(feedLine());
console.log("指数: " + indexLine());
const n225 = await indexTrend("N225");
if (n225) console.log(`日経平均の位置: 5日線 ${U.n(n225.ma5)}・25日線 ${U.n(n225.ma25)}（${pc(n225.price / n225.ma25 - 1)}・${n225.ma25 > n225.ma25prev ? "上向き" : "下向き"}）・75日線 ${U.n(n225.ma75)}（${pc(n225.price / n225.ma75 - 1)}）・RSI ${n225.rsi?.toFixed(0)}・週 ${pc(n225.chg5)}・月 ${pc(n225.chg20)}`);
if (changed) console.log(">> 待機中の注文に約定・失効がありました");

const only = (opt.alias || "").split(",").map((s) => s.trim()).filter(Boolean);
if (cmd === "status") {
  if (opt.brief) {
    console.log("");
    for (const p of profiles) if (p.thread) brief(p.thread, p.alias);
  }
  if (!opt.brief || only.length) {
    for (const p of profiles) if (p.thread && (!only.length || only.includes(p.alias))) report(p.thread, p.alias);
  }
  if (changed || opt.write) await saveThreads();
} else if (cmd === "screen") {
  if (opt.mode) await screenMode(opt.mode, Number(opt.top));
  else await screen(Number(opt.top));
  if (changed) await saveThreads();
} else if (cmd === "crypto") {
  cryptoView();
  if (changed) await saveThreads();
} else if (cmd === "quote") {
  await quote(extra);
} else if (cmd === "size") {
  sizeCmd();
} else if (cmd === "rebalance") {
  rebalanceCmd();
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
  // 注文・取消があったスレッドは詳しく、ほかは1行で
  const busy = new Set(Object.entries(plan).filter(([, p]) => (p.orders || []).length || (p.cancel || []).length).map(([a]) => a));
  console.log("");
  for (const p of profiles) if (p.thread && !busy.has(p.alias)) brief(p.thread, p.alias);
  for (const p of profiles) if (p.thread && busy.has(p.alias)) report(p.thread, p.alias);
  const noLog = profiles.filter((p) => p.thread && !plan[p.alias]?.log).map((p) => p.alias);
  if (noLog.length) console.log(`\n(今回メモなし: ${noLog.join("・")})`);
  await saveThreads();
}
if (netLog.blocked.size || netLog.rawFail) console.log(`(通信: 失敗 ${netLog.rawFail}・届かない先 ${[...netLog.blocked].join(", ")})`);
process.exit(0);
