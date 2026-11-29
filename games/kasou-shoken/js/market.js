// 値段まわりの窓口：株（フィード）・仮想通貨・指数・為替を同じ形で返す
import { Emitter, ymdOf } from "./util.js";
import { feed, dayStr } from "./feed.js";
import { crypto } from "./crypto.js";
import { info, INDICES } from "./catalog.js";
import { marketState, sessionClose, sessionOpen } from "./calendar.js";

const JST_OFFSET = 9 * 3600;

class Market extends Emitter {
  constructor() {
    super();
    this.idx = new Map();          // ix:N225 -> {quote, bars}
    this.started = false;
    feed.on("quotes", (keys) => this.emit("quotes", keys));
    feed.on("meta", () => { this.loadIndices(); this.emit("meta"); });
    feed.on("status", (s) => this.emit("status", s));
    crypto.on("quotes", (keys) => this.emit("quotes", keys));
    crypto.on("fx", () => this.emit("quotes", ["fx:USDJPY"]));
  }

  start() {
    if (this.started) return;
    this.started = true;
    feed.start(60000);
    crypto.init();
  }

  subscribe(keys) {
    const k = [...new Set(keys)];
    const a = feed.subscribe(k);
    const b = crypto.subscribe(k);
    return () => { a(); b(); };
  }

  async loadIndices() {
    const codes = feed.meta?.x?.keys || [];
    await Promise.all(codes.map(async (code) => {
      const d = await feed.index(code);
      if (!d) return;
      const key = (code === "USDJPY" ? "fx:" : "ix:") + code;
      this.idx.set(key, d);
      if (code === "USDJPY" && d.quote.price && !crypto.fx.rate) crypto.setFx(d.quote.price, d.quote.time, "Yahoo");
    }));
    this.emit("quotes", [...this.idx.keys()]);
  }

  /** 米ドル/円 */
  fx() {
    if (crypto.fx.rate) return crypto.fx.rate;
    return this.idx.get("fx:USDJPY")?.quote?.price || null;
  }

  /**
   * 同じ形の値段: { key, price, prevClose, change, changePct, open, high, low, volume, time,
   *   ccy, priceJpy, src, delay, live }
   */
  quote(key) {
    const [m] = key.split(":");
    let q = null;
    if (m === "jp" || m === "us") q = feed.quote(key);
    else if (m === "cc") q = crypto.quote(key);
    else if (m === "ix" || m === "fx") {
      const d = this.idx.get(key);
      if (key === "fx:USDJPY" && crypto.fx.rate) {
        const base = d?.quote;
        q = { ...(base || {}), key, price: crypto.fx.rate, time: crypto.fx.at, prevClose: base?.prevClose ?? null, src: crypto.fx.src };
      } else if (d) q = { ...d.quote, src: "feed", delay: m === "fx" ? 0 : 20 };
    }
    if (!q || q.price == null) return null;
    const fx = this.fx();
    const ccy = q.ccy || (m === "us" ? "USD" : "JPY");
    const change = q.prevClose != null ? q.price - q.prevClose : null;
    return {
      ...q, ccy,
      change, changePct: q.prevClose ? change / q.prevClose : null,
      priceJpy: ccy === "USD" ? (fx ? q.price * fx : null) : q.price,
      live: m === "cc",
    };
  }

  status(key) {
    const [m] = key.split(":");
    if (m === "cc") return { open: true, phase: "open", label: "24時間取引" };
    const mk = m === "ix" ? (INDICES.find((x) => x.key === key)?.mkt || "jp") : m;
    if (mk === "fx") return { open: true, phase: "open", label: "" };
    const s = marketState(mk);
    const label = s.open ? "取引時間中" : s.phase === "lunch" ? "昼休み" : "取引時間外";
    return { ...s, label };
  }

  feedInfo(m) { return feed.marketInfo(m); }

  // ---------------------------------------------------------------- チャート
  /**
   * period: 1d 5d 1m 6m 1y 5y
   * → { kind: "line"|"candle", data: [...], volume: [...], base, note }
   */
  async chart(key, period) {
    const [m, code] = key.split(":");
    if (m === "cc") {
      const bars = await crypto.candles(key, period);
      const q = this.quote(key);
      const line = period === "1d" || period === "5d";
      const data = bars.map((b) => line ? { time: b.time + JST_OFFSET, value: b.close }
        : { time: b.time + JST_OFFSET, open: b.open, high: b.high, low: b.low, close: b.close });
      return {
        kind: line ? "line" : "candle", data,
        volume: bars.map((b) => ({ time: b.time + JST_OFFSET, value: b.volume, color: b.close >= b.open ? "rgba(215,38,30,.35)" : "rgba(21,86,184,.35)" })),
        base: line ? (period === "1d" ? q?.prevClose : bars[0]?.open) : null,
        note: crypto.source(code) === "binance" ? "Binance（USDT建て）を今のドル円で円に直した値" : "bitbank（円建て）",
        intraday: line || period === "1m",
      };
    }
    if (m === "ix" || m === "fx") return this.indexChart(key, period);
    // 株
    await feed.ready();
    if (period === "1d" || period === "5d") {
      const today = await feed.todaySeries(key);
      let days = [];
      if (period === "5d") days = await feed.pastDays(key, 4);
      let pts = [];
      for (const d of days) for (const p of d.pts) pts.push([p[0], p[1], p[4]]);
      for (const p of today.pts) pts.push([p[0], p[1], p[4]]);
      let base = period === "1d" ? today.pc : days[0]?.pc ?? today.pc;
      if (period === "1d" && !today.pts.length) {
        const last = await feed.pastDays(key, 1);
        if (last[0]) { pts = last[0].pts.map((p) => [p[0], p[1], p[4]]); base = last[0].pc; }
      }
      // 出来高は累計なので差にする
      const vol = [];
      let prevV = null, prevDay = null;
      for (const [t, , v] of pts) {
        const d = dayStr(t, m);
        const dv = prevDay === d && prevV != null ? Math.max(0, v - prevV) : v;
        vol.push({ time: t + JST_OFFSET, value: dv, color: "rgba(11,61,145,.28)" });
        prevV = v; prevDay = d;
      }
      return {
        kind: "line", data: pts.length >= 2 ? dedupe(pts.map(([t, p]) => ({ time: t + JST_OFFSET, value: p }))) : [],
        volume: pts.length >= 2 ? dedupe(vol) : [], base,
        note: "10分ごとの値（約20分遅れ）", intraday: true, empty: pts.length < 2,
      };
    }
    if (period === "5y") {
      const [months, days] = await Promise.all([feed.monthly(key, 5), feed.daily(key, 1)]);
      const rows = months.map((r) => ({ time: ymToStr(r[0]), open: r[1], high: r[2], low: r[3], close: r[4], v: r[5] }));
      // 今月ぶん（日足から）
      const cur = days.filter((r) => Math.floor(r[0] / 100) === Math.floor((days[days.length - 1]?.[0] || 0) / 100));
      const q = this.quote(key);
      addToday(cur, q, m);
      if (cur.length) {
        const ym = Math.floor(cur[0][0] / 100);
        if (!rows.length || rows[rows.length - 1].time < ymToStr(ym)) {
          rows.push({ time: ymToStr(ym), open: cur[0][1], high: Math.max(...cur.map((r) => r[2] ?? -Infinity)),
            low: Math.min(...cur.map((r) => r[3] ?? Infinity)), close: cur[cur.length - 1][4], v: cur.reduce((s, r) => s + (r[5] || 0), 0) });
        }
      }
      return candleResult(rows, "月足", !months.length);
    }
    const months = { "1m": 2, "6m": 7, "1y": 13 }[period];
    const rows = await feed.daily(key, months);
    const q = this.quote(key);
    addToday(rows, q, m);
    const keep = { "1m": 22, "6m": 125, "1y": 250 }[period];
    const sl = rows.slice(-keep).map((r) => ({ time: dToStr(r[0]), open: r[1], high: r[2], low: r[3], close: r[4], v: r[5] }));
    return candleResult(sl, "日足", rows.length <= 1);
  }

  async indexChart(key, period) {
    const code = key.split(":")[1];
    if (period === "1d") {
      const d = this.idx.get(key) || (await feed.index(code));
      const bars = d?.bars || [];
      return {
        kind: "line", data: bars.map((b) => ({ time: b[0] + JST_OFFSET, value: b[4] })), volume: [],
        base: d?.quote?.prevClose, note: "5分足", intraday: true, empty: !bars.length,
      };
    }
    const rows = await feed.indexDaily(code);
    const n = { "5d": 5, "1m": 22, "6m": 125, "1y": 250, "5y": 1300 }[period];
    const sl = rows.slice(-n);
    if (period === "5y") {
      const byM = new Map();
      for (const r of sl) {
        const ym = Math.floor(r[0] / 100);
        const e = byM.get(ym);
        if (!e) byM.set(ym, { time: ymToStr(ym), open: r[1], high: r[2], low: r[3], close: r[4], v: 0 });
        else { e.high = Math.max(e.high, r[2]); e.low = Math.min(e.low, r[3]); e.close = r[4]; }
      }
      return candleResult([...byM.values()], "月足", !sl.length, false);
    }
    return candleResult(sl.map((r) => ({ time: dToStr(r[0]), open: r[1], high: r[2], low: r[3], close: r[4], v: 0 })), "日足", !sl.length, false);
  }

  // ---------------------------------------------------------------- 約定判定用
  /** 株：since（秒）より後の値の並び（古い順）{ t, day, p, o, h, l, kind } */
  async stockObs(key, since) {
    const [m] = key.split(":");
    await feed.ready();
    const out = [];
    const sinceDay = dayStr(since, m);
    const mm = feed.meta?.[m];
    if (!mm) return out;
    const today = await feed.todaySeries(key);
    const covered = new Set();
    // 日足（スナップショットが残っていない古い日）
    const oldest = (mm.days || [])[0] || today.day;
    if (sinceDay < oldest) {
      const months = Math.min(13, monthsBetween(sinceDay, today.day || oldest) + 1);
      const rows = await feed.daily(key, months);
      for (const r of rows) {
        const d = String(r[0]);
        if (d < sinceDay || d >= oldest) continue;
        const close = sessionClose(m, d);
        out.push({ t: Math.floor((close || 0) / 1000), day: d, p: r[4], o: r[1], h: r[2], l: r[3], kind: "daily" });
        covered.add(d);
      }
    }
    const past = await feed.pastDays(key, 5);
    for (const d of past) {
      if (d.day < sinceDay || covered.has(d.day)) continue;
      for (const p of d.pts) out.push({ t: p[0], day: d.day, p: p[1], o: d.open, h: p[2], l: p[3], kind: "30m" });
      covered.add(d.day);
    }
    for (const p of today.pts) out.push({ t: p[0], day: today.day, p: p[1], o: p[5], h: p[2], l: p[3], kind: "snap" });
    return out.filter((o) => o.t > since).sort((a, b) => a.t - b.t);
  }

  sessionOpen(m, day) { return sessionOpen(m, day); }
  sessionClose(m, day) { return sessionClose(m, day); }
}

function dedupe(arr) {
  const out = [];
  for (const x of arr) {
    if (out.length && out[out.length - 1].time >= x.time) {
      if (out[out.length - 1].time === x.time) out[out.length - 1] = x;
      continue;
    }
    out.push(x);
  }
  return out;
}
function dToStr(d) { const s = String(d); return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`; }
function ymToStr(ym) { const s = String(ym); return `${s.slice(0, 4)}-${s.slice(4, 6)}-01`; }
function monthsBetween(a, b) {
  const ya = +a.slice(0, 4), ma = +a.slice(4, 6), yb = +b.slice(0, 4), mb = +b.slice(4, 6);
  return (yb - ya) * 12 + (mb - ma);
}
function addToday(rows, q, m) {
  if (!q || !q.time || q.open == null) return;
  const d = +dayStr(q.time / 1000, m);
  if (rows.length && rows[rows.length - 1][0] >= d) return;
  rows.push([d, q.open, q.high, q.low, q.price, q.volume]);
}
function candleResult(rows, note, empty, withVol = true) {
  return {
    kind: "candle", data: rows.map(({ v, ...r }) => r),
    volume: withVol ? rows.map((r) => ({ time: r.time, value: r.v || 0, color: r.close >= r.open ? "rgba(215,38,30,.35)" : "rgba(21,86,184,.35)" })) : [],
    note, empty, intraday: false,
  };
}

export const market = new Market();
export { ymdOf };
