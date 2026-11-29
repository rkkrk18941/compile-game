// 小さな道具：数字の書き方・DOM・ハッシュ・イベント
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** フィード（feed.py）と同じハッシュ。分割ファイルの番号に使う。 */
export function fnv1a(s) {
  let h = 0x811c9dc5;
  const bytes = new TextEncoder().encode(s);
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

const nf = new Map();
function fmt(digits, minDigits = digits) {
  const k = digits + ":" + minDigits;
  if (!nf.has(k)) nf.set(k, new Intl.NumberFormat("ja-JP", { maximumFractionDigits: digits, minimumFractionDigits: minDigits }));
  return nf.get(k);
}

export function n(x, digits = 0, minDigits) {
  if (x == null || !isFinite(x)) return "—";
  return fmt(digits, minDigits ?? digits).format(x);
}

/** 1,234,567円 */
export function yen(x, digits = 0) {
  if (x == null || !isFinite(x)) return "—";
  return fmt(digits).format(Math.round(x * 10 ** digits) / 10 ** digits) + "円";
}

/** 符号つき（+1,234 / -1,234） */
export function signed(x, digits = 0, unit = "") {
  if (x == null || !isFinite(x)) return "—";
  const v = Math.abs(x) < 0.5 * 10 ** -digits ? 0 : x;
  return (v > 0 ? "+" : v < 0 ? "-" : "±") + fmt(digits).format(Math.abs(v)) + unit;
}

export function pct(x, digits = 2) {
  if (x == null || !isFinite(x)) return "—";
  return signed(x * 100, digits, "%");
}

export function cls(x) {
  if (x == null || !isFinite(x) || Math.abs(x) < 1e-12) return "flat";
  return x > 0 ? "up" : "down";
}

/** 値段の桁数：日本株・円建ては小数1桁まで、安いものは有効数字で */
export function priceDigits(p, ccy = "JPY") {
  if (p == null || !isFinite(p)) return 0;
  const a = Math.abs(p);
  if (ccy === "USD") return a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
  if (a >= 10000) return 0;
  if (a >= 100) return Number.isInteger(Math.round(a * 10) / 10) ? 0 : 1;
  if (a >= 1) return 2;
  if (a >= 0.01) return 4;
  return 6;
}

export function price(p, ccy = "JPY") {
  if (p == null || !isFinite(p)) return "—";
  const d = priceDigits(p, ccy);
  return (ccy === "USD" ? "$" : "") + fmt(d).format(p);
}

export function qtyText(q, unit = "株") {
  if (q == null || !isFinite(q)) return "—";
  const d = Number.isInteger(q) ? 0 : 8;
  return fmt(d, 0).format(q) + unit;
}

const tzFmt = new Map();
export function partsIn(t, tz) {
  if (!tzFmt.has(tz)) {
    tzFmt.set(tz, new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
      second: "2-digit", weekday: "short", hour12: false,
    }));
  }
  const o = {};
  for (const p of tzFmt.get(tz).formatToParts(new Date(t))) o[p.type] = p.value;
  const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday];
  return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd };
}

const pad = (x) => String(x).padStart(2, "0");
export function ymdOf(t, tz = "Asia/Tokyo") {
  const p = partsIn(t, tz);
  return `${p.y}${pad(p.m)}${pad(p.d)}`;
}

/** 11/30 14:05 のような日本時間の表記 */
export function jtime(t, withDate = true) {
  if (!t) return "—";
  const p = partsIn(t, "Asia/Tokyo");
  const now = partsIn(Date.now(), "Asia/Tokyo");
  const sameDay = p.y === now.y && p.m === now.m && p.d === now.d;
  const hm = `${p.h}:${pad(p.mi)}`;
  if (!withDate || sameDay) return hm;
  return `${p.m}/${p.d} ${hm}`;
}

export function jdate(t) {
  const p = partsIn(t, "Asia/Tokyo");
  return `${p.y}/${pad(p.m)}/${pad(p.d)}`;
}

export function jdatetime(t) {
  const p = partsIn(t, "Asia/Tokyo");
  return `${p.y}/${pad(p.m)}/${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`;
}

export function ago(t) {
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "たった今";
  if (s < 3600) return `${Math.floor(s / 60)}分前`;
  if (s < 86400) return `${Math.floor(s / 3600)}時間前`;
  return `${Math.floor(s / 86400)}日前`;
}

export class Emitter {
  constructor() { this.h = new Map(); }
  on(ev, fn) {
    if (!this.h.has(ev)) this.h.set(ev, new Set());
    this.h.get(ev).add(fn);
    return () => this.h.get(ev)?.delete(fn);
  }
  emit(ev, ...a) {
    for (const fn of this.h.get(ev) || []) {
      try { fn(...a); } catch (e) { console.error(e); }
    }
  }
}

export async function fetchJSON(url, { timeout = 15000, ...opt } = {}) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { ...opt, signal: ctl.signal });
    if (!r.ok) {
      const e = new Error(`HTTP ${r.status}`);
      e.status = r.status;
      throw e;
    }
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function debounce(fn, ms) {
  let t = null;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** 数字入力（全角・カンマ・「万」を受け付ける） */
export function parseNum(s) {
  if (s == null) return NaN;
  let t = String(s).normalize("NFKC").replace(/[,，\s円]/g, "");
  let mul = 1;
  if (/億$/.test(t)) { mul = 1e8; t = t.slice(0, -1); }
  else if (/万$/.test(t)) { mul = 1e4; t = t.slice(0, -1); }
  if (t === "" || !/^-?\d*\.?\d*$/.test(t)) return NaN;
  return parseFloat(t) * mul;
}

export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
