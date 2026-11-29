// 注文・約定・評価のしくみ（仮想の売買。実際の注文は出ない）
import { info, jpReady } from "./catalog.js";
import { market } from "./market.js";
import { crypto } from "./crypto.js";
import { feed } from "./feed.js";
import { store } from "./store.js";
import { marketState, sessionClose, sessionOpen, addTradingDays, weekLastTradingDay } from "./calendar.js";

const BUFFER = 1.05;                 // 寄付・成行の買いは、今の値段の5%増しで余力を押さえておく
const GRACE = 40 * 60e3;             // 大引けのあと、遅れて届く値を待つ時間
const STALE_CRYPTO = 3 * 60e3;

export const STATUS = { open: "待機中", filled: "約定", cancelled: "取消済", expired: "失効" };

export function unitOf(key, oddLot = false) {
  const i = info(key);
  if (i.mkt === "cc") return { step: 1e-8, min: 1e-8, digits: 8, label: i.code, crypto: true };
  if (i.mkt === "jp") {
    if (i.unit === 100 && !oddLot) return { step: 100, min: 100, digits: 0, label: i.qtyUnit };
    return { step: 1, min: 1, digits: 0, label: i.qtyUnit };
  }
  return { step: 1, min: 1, digits: 0, label: i.qtyUnit };
}

const open = (t) => t.orders.filter((o) => o.status === "open");
export function pendingQty(t, key, side) {
  return open(t).filter((o) => o.key === key && o.side === side).reduce((s, o) => s + o.qty, 0);
}
export function reserved(t) {
  return open(t).filter((o) => o.side === "buy").reduce((s, o) => s + (o.reserve || 0), 0);
}
export function buyingPower(t) { return Math.max(0, t.cash - reserved(t)); }
export function sellable(t, key) { return Math.max(0, (t.pos[key]?.qty || 0) - pendingQty(t, key, "sell")); }

/** 今の値段（円・ドルの両方） */
function px(key) {
  const q = market.quote(key);
  if (!q) return null;
  return q;
}

function fxNow() { return market.fx(); }

export function principal(t) {
  return t.initialCash + t.deposits.reduce((s, d) => s + d.amount, 0);
}

function notice(t, text, kind = "info") {
  t.notices.unshift({ t: Date.now(), text, kind });
  if (t.notices.length > 40) t.notices.length = 40;
}

// ---------------------------------------------------------------- 注文

/**
 * spec: { key, side: "buy"|"sell", type: "market"|"limit", qty, limit, tif: "day"|"week"|"15d"|"gtc", oddLot, amountJpy }
 * 返り値: { ok, error, order, estimate }
 */
export function check(t, spec) {
  const i = info(spec.key);
  if (!i.tradable) return { ok: false, error: "この銘柄は取引できません" };
  if (i.mkt === "jp" && !jpReady()) return { ok: false, error: "銘柄の情報を読み込み中です。少し待ってください" };
  const q = px(spec.key);
  const u = unitOf(spec.key, spec.oddLot);
  let qty = spec.qty;
  if (!(qty > 0)) return { ok: false, error: "数量を入れてください" };
  if (!u.crypto) {
    if (!Number.isInteger(qty) || qty % u.step !== 0) return { ok: false, error: `数量は${u.step}${u.label}単位です` };
  } else {
    qty = Math.floor(qty * 1e8 + 1e-6) / 1e8;
    if (qty <= 0) return { ok: false, error: "数量が小さすぎます" };
  }
  if (spec.type === "limit" && !(spec.limit > 0)) return { ok: false, error: "指値の値段を入れてください" };
  if (spec.oddLot && spec.type !== "market") return { ok: false, error: "単元未満株は成行だけです" };
  const fx = i.ccy === "USD" ? fxNow() : 1;
  if (!fx) return { ok: false, error: "為替レートを取得中です。少し待ってください" };
  const ref = spec.type === "limit" ? spec.limit : (q?.price ?? null);
  if (ref == null) return { ok: false, error: "値段を取得中です。少し待ってください" };
  if (i.mkt === "cc" && (!q || Date.now() - (q.time || 0) > 10 * 60e3)) {
    return { ok: false, error: "この銘柄はいま値段が更新されていないため、注文できません" };
  }
  const est = Math.round(qty * ref * fx);
  if (spec.side === "buy") {
    const reserve = spec.type === "limit" ? est : Math.round(est * (i.mkt === "cc" ? 1 : BUFFER));
    if (reserve > buyingPower(t)) return { ok: false, error: `買付余力が足りません（必要 約${reserve.toLocaleString()}円）`, estimate: est };
    return { ok: true, qty, estimate: est, reserve, fx };
  }
  if (qty > sellable(t, spec.key) + 1e-12) return { ok: false, error: "売れる数量を超えています", estimate: est };
  return { ok: true, qty, estimate: est, reserve: 0, fx };
}

function expiryDay(m, tif) {
  if (m === "cc") return null;
  const s = marketState(m);
  const day = s.sessionDay;
  if (!day) return null;
  if (tif === "week") return weekLastTradingDay(m, day);
  if (tif === "15d") return addTradingDays(m, day, 14);
  return day;
}

export function place(t, spec) {
  const c = check(t, spec);
  if (!c.ok) return c;
  const i = info(spec.key);
  const now = Date.now();
  const st = marketState(i.mkt === "cc" ? "cc" : i.mkt);
  t.seq = (t.seq || 0) + 1;
  const order = {
    id: t.seq, no: String(t.seq).padStart(6, "0"), key: spec.key, side: spec.side, type: spec.type,
    qty: c.qty, limit: spec.type === "limit" ? spec.limit : null, tif: i.mkt === "cc" ? "gtc" : spec.tif || "day",
    oddLot: !!spec.oddLot, status: "open", createdAt: now, reserve: c.reserve,
    placedOpen: !!st.open, expDay: expiryDay(i.mkt, spec.tif || "day"),
    checkedTo: i.mkt === "cc" ? now : Math.floor(now / 1000),
  };
  t.orders.unshift(order);
  let filled = null;
  if (i.mkt === "cc") filled = tryCryptoNow(t, order);
  notice(t, `${i.name}の${order.side === "buy" ? "買" : "売"}注文を受け付けました（注文番号 ${order.no}）`);
  store.save();
  return { ok: true, order, filled };
}

export function cancel(t, id) {
  const o = t.orders.find((x) => x.id === id);
  if (!o || o.status !== "open") return false;
  o.status = "cancelled";
  o.closedAt = Date.now();
  o.reserve = 0;
  notice(t, `${info(o.key).name}の注文（${o.no}）を取り消しました`);
  store.save();
  return true;
}

// ---------------------------------------------------------------- 約定

function fill(t, o, price, when, how) {
  const i = info(o.key);
  const fx = i.ccy === "USD" ? fxNow() : 1;
  if (!fx || !(price > 0)) return false;
  const amount = Math.round(o.qty * price * fx);
  const pos = (t.pos[o.key] ||= { qty: 0, cost: 0, costUsd: 0 });
  if (o.side === "buy") {
    if (amount > t.cash + 1e-6) {
      o.status = "expired";
      o.reason = "買付余力不足";
      o.reserve = 0;
      o.closedAt = Date.now();
      notice(t, `${i.name}の買注文（${o.no}）は余力不足のため失効しました`, "warn");
      return true;
    }
    t.cash -= amount;
    pos.qty = round8(pos.qty + o.qty);
    pos.cost += amount;
    if (i.ccy === "USD") pos.costUsd += o.qty * price;
  } else {
    const q = Math.min(o.qty, pos.qty);
    const avg = pos.qty > 0 ? pos.cost / pos.qty : 0;
    const avgUsd = pos.qty > 0 ? pos.costUsd / pos.qty : 0;
    const basis = Math.round(q * avg);
    t.cash += amount;
    o.pnl = amount - basis;
    t.realized += o.pnl;
    pos.qty = round8(pos.qty - q);
    pos.cost = pos.qty > 0 ? pos.cost - basis : 0;
    pos.costUsd = pos.qty > 0 ? pos.costUsd - q * avgUsd : 0;
  }
  pos.mark = i.ccy === "USD" ? price * fx : price;
  pos.markAt = Date.now();
  if (pos.qty <= 0) delete t.pos[o.key];
  o.status = "filled";
  o.fillPrice = price;
  o.fx = i.ccy === "USD" ? fx : null;
  o.amount = amount;
  o.filledAt = when;
  o.how = how;
  o.reserve = 0;
  o.closedAt = Date.now();
  t.fills.unshift({
    id: t.fills.length + 1, orderNo: o.no, key: o.key, side: o.side, qty: o.qty, price, fx: o.fx, amount, t: when,
    pnl: o.side === "sell" ? o.pnl : null, how,
  });
  const pstr = i.ccy === "USD" ? `$${price.toLocaleString("en-US", { maximumFractionDigits: 4 })}` : `${price.toLocaleString("ja-JP", { maximumFractionDigits: 8 })}円`;
  notice(t, `${i.name}が約定しました：${o.side === "buy" ? "買" : "売"} ${fmtQty(o.qty)}${unitOf(o.key, o.oddLot).label} @ ${pstr}`, "fill");
  if (!t.watch.includes(o.key)) t.watch.push(o.key);
  return true;
}

const round8 = (x) => Math.round(x * 1e8) / 1e8;
const fmtQty = (q) => q.toLocaleString("ja-JP", { maximumFractionDigits: 8 });

function tryCryptoNow(t, o) {
  const q = px(o.key);
  if (!q || Date.now() - (q.time || 0) > STALE_CRYPTO) return null;
  const ask = q.ask || q.price, bid = q.bid || q.price;
  if (o.type === "market") {
    fill(t, o, o.side === "buy" ? ask : bid, Date.now(), "成行");
    return o.status === "filled" ? o : null;
  }
  if (o.side === "buy" && ask <= o.limit) { fill(t, o, ask, Date.now(), "指値（即時）"); return o; }
  if (o.side === "sell" && bid >= o.limit) { fill(t, o, bid, Date.now(), "指値（即時）"); return o; }
  return null;
}

/** 仮想通貨の指値：今の値段で判定 */
function cryptoTick(t, o) {
  const q = px(o.key);
  if (!q || !(q.time > o.createdAt)) return false;
  if (o.side === "buy" && q.price <= o.limit) return fill(t, o, o.limit, q.time, "指値");
  if (o.side === "sell" && q.price >= o.limit) return fill(t, o, o.limit, q.time, "指値");
  // 途切れずに見ていたときだけ「ここまで確認済み」を進める（空白は足で確かめる）
  if (q.time - (o.checkedTo || o.createdAt) < 120e3) o.checkedTo = Math.max(o.checkedTo || 0, q.time);
  return false;
}

/** 仮想通貨の指値：アプリを閉じていたあいだの足で判定 */
async function cryptoCatchUp(t, o) {
  if (Date.now() - (o.checkedTo || o.createdAt) < 90e3) return false;
  let bars = [];
  try { bars = await crypto.barsSince(o.key, o.checkedTo || o.createdAt); } catch { return false; }
  if (o.status !== "open") return false;
  for (const b of bars) {
    if (b.t < o.createdAt - 60e3) continue;
    if (o.side === "buy" && b.l <= o.limit) return fill(t, o, o.limit, Math.max(b.t, o.createdAt), "指値");
    if (o.side === "sell" && b.h >= o.limit) return fill(t, o, o.limit, Math.max(b.t, o.createdAt), "指値");
    o.checkedTo = Math.max(o.checkedTo || 0, Math.min(Date.now(), b.t + 60e3));
  }
  return false;
}

/**
 * 株：注文した時刻（T0）より後に約定した値で判定する（株価は約20分遅れで届くため）。
 *  成行  … 取引時間中の注文は、T0 以降に最初に届いた値段。時間外の注文は、次の取引日の始値（寄付）。
 *  指値  … 寄付が指値より有利なら始値。そのあとは、T0 より後にその日の安値（高値）が指値に届いたら指値で。
 */
async function stockCatchUp(t, o) {
  const i = info(o.key);
  const m = i.mkt;
  const T0 = Math.floor(o.createdAt / 1000);
  const first = !o.st;
  let obs = [];
  try { obs = await market.stockObs(o.key, first ? T0 - 86400 : o.checkedTo); } catch { return false; }
  if (o.status !== "open") return false;
  const st = o.st || { day: null, h: null, l: null, post: false };
  o.st = st;
  const L = o.limit;
  const buy = o.side === "buy";
  const better = (x) => (buy ? x <= L : x >= L);
  for (const ob of obs) {
    if (ob.t <= T0) { st.day = ob.day; st.h = ob.h; st.l = ob.l; continue; }   // 注文より前の値（比べる基準）
    if (o.expDay && ob.day > o.expDay) { expire(t, o); return true; }
    const open0 = sessionOpen(m, ob.day);
    const before = open0 != null && o.createdAt < open0;      // この取引日が始まる前からの注文
    const newDay = st.day !== ob.day;
    if (o.type === "market") {
      if (before && newDay && ob.o != null) return fill(t, o, ob.o, open0 || ob.t * 1000, "寄付");
      return fill(t, o, ob.p, ob.t * 1000, "成行");
    }
    if (before && newDay) {
      // 取引日のはじめ：寄付が有利なら始値、その日の安値（高値）が指値に届いていれば指値
      if (ob.o != null && better(ob.o)) return fill(t, o, ob.o, open0 || ob.t * 1000, "寄付");
      const ext = buy ? ob.l : ob.h;
      if (ext != null && better(ext)) return fill(t, o, L, ob.t * 1000, "指値");
    } else if (!st.post && !before) {
      // 取引時間中の注文：最初に届いた値がもう指値より有利なら、その値で
      if (better(ob.p)) return fill(t, o, ob.kind === "daily" ? L : ob.p, ob.t * 1000, "指値");
    } else if (ob.kind !== "daily") {
      // 前の値から今の値までのあいだに、安値（高値）が更新されて指値に届いた
      const ext = buy ? ob.l : ob.h;
      const prevExt = buy ? st.l : st.h;
      const moved = prevExt == null || st.day !== ob.day || (buy ? ext < prevExt : ext > prevExt);
      if (ext != null && moved && better(ext)) return fill(t, o, L, ob.t * 1000, "指値");
      if (better(ob.p)) return fill(t, o, L, ob.t * 1000, "指値");
    }
    st.day = ob.day; st.h = ob.h; st.l = ob.l; st.post = true;
    o.checkedTo = ob.t;
  }
  // 期限切れ（大引け後、遅れて届く値も見てから）
  if (o.expDay) {
    const close = sessionClose(m, o.expDay);
    const last = (feed.meta?.[m]?.tt || 0) * 1000;
    if (close && Date.now() > close + GRACE && (last >= close - 60e3 || Date.now() > close + 6 * 3600e3)) { expire(t, o); return true; }
  }
  return false;
}

function expire(t, o) {
  o.status = "expired";
  o.reason = "期限切れ";
  o.reserve = 0;
  o.closedAt = Date.now();
  notice(t, `${info(o.key).name}の注文（${o.no}）は期限が過ぎたため失効しました`, "warn");
}

let busy = false;
/** 待機中の注文を判定する。keys を渡すとその銘柄だけ */
export async function processAll(keys) {
  if (busy) return false;
  busy = true;
  let changed = false;
  try {
    for (const t of store.threads()) {
      for (const o of open(t)) {
        if (keys && !keys.includes(o.key)) continue;
        const m = o.key.split(":")[0];
        let done = false;
        if (m === "cc") {
          if (o.type === "market") done = !!tryCryptoNow(t, o);
          else done = (await cryptoCatchUp(t, o)) || (o.status === "open" && cryptoTick(t, o));
        } else {
          done = await stockCatchUp(t, o);
        }
        if (done) changed = true;
      }
    }
  } finally {
    busy = false;
  }
  if (changed) store.save();
  return changed;
}

// ---------------------------------------------------------------- 評価

export function valuation(t) {
  const fx = fxNow();
  const rows = [];
  let value = 0, cost = 0, day = 0, stale = 0;
  for (const [key, p] of Object.entries(t.pos)) {
    if (!(p.qty > 0)) continue;
    const i = info(key);
    const q = market.quote(key);
    let priceJpy = q?.priceJpy;
    if (priceJpy == null) { priceJpy = p.mark ?? p.cost / p.qty; stale++; }
    else { p.mark = priceJpy; p.markAt = Date.now(); }
    const v = p.qty * priceJpy;
    const dc = q && q.change != null ? p.qty * q.change * (i.ccy === "USD" ? fx || 0 : 1) : 0;
    rows.push({
      key, info: i, qty: p.qty, cost: p.cost, avg: p.cost / p.qty, avgUsd: p.costUsd ? p.costUsd / p.qty : null,
      price: q?.price ?? null, priceJpy, value: v, pnl: v - p.cost, pnlPct: p.cost ? (v - p.cost) / p.cost : 0, day: dc, quote: q,
    });
    value += v; cost += p.cost; day += dc;
  }
  const total = t.cash + value;
  const base = principal(t);
  return {
    cash: t.cash, reserved: reserved(t), power: buyingPower(t), value, cost, unrealized: value - cost, day,
    total, principal: base, pnl: total - base, pnlPct: base ? (total - base) / base : 0, rows, stale,
    realized: t.realized,
  };
}

/** 資産推移（10分に1回だけ記録） */
export function recordHistory(t, v) {
  if (v.stale) return false;
  const last = t.hist[t.hist.length - 1];
  const now = Date.now();
  if (last && now - last[0] < 10 * 60e3) return false;
  t.hist.push([now, Math.round(v.total)]);
  if (t.hist.length > 3000) t.hist = t.hist.filter((_, i) => i % 2 === 0 || i > t.hist.length - 500);
  return true;
}

export function deposit(t, amount) {
  if (!(amount !== 0) || !isFinite(amount)) return { ok: false, error: "金額を入れてください" };
  if (amount < 0 && -amount > buyingPower(t)) return { ok: false, error: "出金できる額を超えています" };
  t.cash += amount;
  t.deposits.push({ t: Date.now(), amount });
  notice(t, amount > 0 ? `${amount.toLocaleString()}円を入金しました` : `${(-amount).toLocaleString()}円を出金しました`);
  store.save();
  return { ok: true };
}

/** いま注文するとどうなるか（画面の説明用） */
export function timingNote(key, type) {
  const i = info(key);
  if (i.mkt === "cc") return type === "market" ? "すぐに約定します（24時間取引）" : "値段が指値に届いたら約定します";
  const s = marketState(i.mkt);
  const when = s.opensAt ? new Date(s.opensAt) : null;
  const wd = when ? `${when.toLocaleString("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", weekday: "short", hour: "numeric", minute: "2-digit" })}` : "";
  if (type === "market") {
    if (s.open) return "注文した時刻より後の値段が届いたときに約定します（株価が約20分遅れのため、約定まで20〜30分かかります）";
    return `いまは取引時間外です。次の寄付（${wd} 日本時間）の始値で約定します`;
  }
  if (s.open) return "値段が指値に届いたら約定します（約20分遅れの株価で判定）";
  return `次の取引（${wd} 日本時間）から有効になります`;
}
