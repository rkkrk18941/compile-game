// 取引時間と休場日（東証・米国市場）。仮想通貨は24時間365日。
import { partsIn } from "./util.js";

const JP_TZ = "Asia/Tokyo";
const US_TZ = "America/New_York";

const key = (y, m, d) => y * 10000 + m * 100 + d;
const dow = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
function nthWeekday(y, m, wd, n) {
  const first = dow(y, m, 1);
  return 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
}
function lastWeekday(y, m, wd) {
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const l = dow(y, m, last);
  return last - ((l - wd + 7) % 7);
}
function addDays(y, m, d, k) {
  const t = new Date(Date.UTC(y, m - 1, d + k));
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
}

// ---- 日本の祝日（2000〜2099年）
const jpCache = new Map();
function jpHolidays(y) {
  if (jpCache.has(y)) return jpCache.get(y);
  const s = new Set();
  const add = (m, d) => s.add(key(y, m, d));
  add(1, 1);
  add(1, nthWeekday(y, 1, 1, 2));                  // 成人の日
  add(2, 11);
  if (y >= 2020) add(2, 23);                       // 天皇誕生日
  add(3, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));  // 春分の日
  add(4, 29);
  add(5, 3); add(5, 4); add(5, 5);
  if (y === 2020) add(7, 23); else if (y === 2021) add(7, 22); else add(7, nthWeekday(y, 7, 1, 3)); // 海の日
  if (y === 2020) add(8, 10); else if (y === 2021) add(8, 8); else add(8, 11);                      // 山の日
  add(9, nthWeekday(y, 9, 1, 3));                  // 敬老の日
  add(9, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4)));  // 秋分の日
  if (y === 2020) add(7, 24); else if (y === 2021) add(7, 23); else add(10, nthWeekday(y, 10, 1, 2)); // スポーツの日
  add(11, 3);
  add(11, 23);
  // 振替休日（日曜の祝日 → 次の平日）
  for (const k of [...s].sort()) {
    const yy = Math.floor(k / 10000), mm = Math.floor(k / 100) % 100, dd = k % 100;
    if (dow(yy, mm, dd) === 0) {
      let [a, b, c] = addDays(yy, mm, dd, 1);
      while (s.has(key(a, b, c))) [a, b, c] = addDays(a, b, c, 1);
      s.add(key(a, b, c));
    }
  }
  // 国民の休日（祝日にはさまれた平日）
  for (const k of [...s]) {
    const yy = Math.floor(k / 10000), mm = Math.floor(k / 100) % 100, dd = k % 100;
    const [a, b, c] = addDays(yy, mm, dd, 2);
    const [p, q, r] = addDays(yy, mm, dd, 1);
    if (s.has(key(a, b, c)) && !s.has(key(p, q, r)) && dow(p, q, r) !== 0) s.add(key(p, q, r));
  }
  jpCache.set(y, s);
  return s;
}

export function isJpTradingDay(y, m, d) {
  const w = dow(y, m, d);
  if (w === 0 || w === 6) return false;
  if ((m === 12 && d === 31) || (m === 1 && d <= 3)) return false;  // 年末年始
  return !jpHolidays(y).has(key(y, m, d));
}

// ---- 米国市場（NYSE）の休場日
function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return [month, day];
}
const usCache = new Map();
function usHolidays(y) {
  if (usCache.has(y)) return usCache.get(y);
  const s = new Set(), early = new Set();
  const observed = (m, d) => {
    const w = dow(y, m, d);
    if (w === 6) { const [a, b, c] = addDays(y, m, d, -1); if (a === y) s.add(key(a, b, c)); }
    else if (w === 0) { const [a, b, c] = addDays(y, m, d, 1); s.add(key(a, b, c)); }
    else s.add(key(y, m, d));
  };
  observed(1, 1);
  s.add(key(y, 1, nthWeekday(y, 1, 1, 3)));       // キング牧師の日
  s.add(key(y, 2, nthWeekday(y, 2, 1, 3)));       // 大統領の日
  const [em, ed] = easter(y);
  { const [a, b, c] = addDays(y, em, ed, -2); s.add(key(a, b, c)); }   // 聖金曜日
  s.add(key(y, 5, lastWeekday(y, 5, 1)));         // 戦没将兵追悼記念日
  if (y >= 2022) observed(6, 19);                 // ジューンティーンス
  observed(7, 4);
  s.add(key(y, 9, nthWeekday(y, 9, 1, 1)));       // 労働者の日
  const tg = nthWeekday(y, 11, 4, 4);
  s.add(key(y, 11, tg));                          // 感謝祭
  observed(12, 25);
  // 短縮取引（13時まで）
  early.add(key(y, 11, tg + 1));
  if (dow(y, 12, 24) >= 1 && dow(y, 12, 24) <= 5) early.add(key(y, 12, 24));
  if (dow(y, 7, 3) >= 1 && dow(y, 7, 3) <= 4) early.add(key(y, 7, 3));
  const r = { s, early };
  usCache.set(y, r);
  return r;
}
export function isUsTradingDay(y, m, d) {
  const w = dow(y, m, d);
  if (w === 0 || w === 6) return false;
  return !usHolidays(y).s.has(key(y, m, d));
}

// ---- セッション（現地時刻の分）
const SESSIONS = {
  jp: { tz: JP_TZ, parts: [[9 * 60, 11 * 60 + 30], [12 * 60 + 30, 15 * 60 + 30]], isDay: isJpTradingDay },
  us: { tz: US_TZ, parts: [[9 * 60 + 30, 16 * 60]], isDay: isUsTradingDay },
};

function sessionParts(mkt, y, m, d) {
  const S = SESSIONS[mkt];
  if (!S.isDay(y, m, d)) return [];
  if (mkt === "us" && usHolidays(y).early.has(key(y, m, d))) return [[9 * 60 + 30, 13 * 60]];
  return S.parts;
}

/** 現地の y/m/d h:mi を UTC ミリ秒に（タイムゾーンの差を2回で詰める） */
function zonedToUtc(tz, y, m, d, minutes) {
  let guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  for (let i = 0; i < 2; i++) {
    const p = partsIn(guess, tz);
    const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi);
    guess += Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60) - asUtc;
  }
  return guess;
}

/**
 * 市場の状態。
 * { open, phase: "open"|"lunch"|"pre"|"after"|"closed", sessionDay: "YYYYMMDD"（次に約定する取引日）,
 *   opensAt, closesAt（その取引日の大引け） }
 */
export function marketState(mkt, t = Date.now()) {
  if (mkt === "cc") return { open: true, phase: "open", sessionDay: null, opensAt: t, closesAt: null };
  const S = SESSIONS[mkt];
  const p = partsIn(t, S.tz);
  const mins = p.h * 60 + p.mi;
  const today = sessionParts(mkt, p.y, p.m, p.d);
  const dayStr = (y, m, d) => `${y}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
  if (today.length) {
    const first = today[0][0], last = today[today.length - 1][1];
    const closesAt = zonedToUtc(S.tz, p.y, p.m, p.d, last);
    for (const [a, b] of today) {
      if (mins >= a && mins < b) return { open: true, phase: "open", sessionDay: dayStr(p.y, p.m, p.d), opensAt: zonedToUtc(S.tz, p.y, p.m, p.d, a), closesAt };
    }
    if (mins < first) return { open: false, phase: "pre", sessionDay: dayStr(p.y, p.m, p.d), opensAt: zonedToUtc(S.tz, p.y, p.m, p.d, first), closesAt };
    if (mins < last) {
      const next = today.find(([a]) => a > mins);
      return { open: false, phase: "lunch", sessionDay: dayStr(p.y, p.m, p.d), opensAt: zonedToUtc(S.tz, p.y, p.m, p.d, next[0]), closesAt };
    }
  }
  // 次の取引日
  let [y, m, d] = [p.y, p.m, p.d];
  for (let i = 0; i < 15; i++) {
    [y, m, d] = addDays(y, m, d, 1);
    const parts = sessionParts(mkt, y, m, d);
    if (parts.length) {
      return {
        open: false, phase: today.length ? "after" : "closed", sessionDay: dayStr(y, m, d),
        opensAt: zonedToUtc(S.tz, y, m, d, parts[0][0]), closesAt: zonedToUtc(S.tz, y, m, d, parts[parts.length - 1][1]),
      };
    }
  }
  return { open: false, phase: "closed", sessionDay: null, opensAt: null, closesAt: null };
}

/** 取引日 "YYYYMMDD" の大引け（UTCミリ秒） */
export function sessionClose(mkt, day) {
  const y = +day.slice(0, 4), m = +day.slice(4, 6), d = +day.slice(6, 8);
  const parts = sessionParts(mkt, y, m, d);
  if (!parts.length) return null;
  return zonedToUtc(SESSIONS[mkt].tz, y, m, d, parts[parts.length - 1][1]);
}

export function sessionOpen(mkt, day) {
  const y = +day.slice(0, 4), m = +day.slice(4, 6), d = +day.slice(6, 8);
  const parts = sessionParts(mkt, y, m, d);
  if (!parts.length) return null;
  return zonedToUtc(SESSIONS[mkt].tz, y, m, d, parts[0][0]);
}

/** day から k 取引日あとの取引日（k=0 なら day 自身か次の取引日） */
export function addTradingDays(mkt, day, k) {
  let y = +day.slice(0, 4), m = +day.slice(4, 6), d = +day.slice(6, 8);
  const isDay = SESSIONS[mkt].isDay;
  while (!isDay(y, m, d)) [y, m, d] = addDays(y, m, d, 1);
  for (let i = 0; i < k; i++) {
    [y, m, d] = addDays(y, m, d, 1);
    while (!isDay(y, m, d)) [y, m, d] = addDays(y, m, d, 1);
  }
  return `${y}${String(m).padStart(2, "0")}${String(d).padStart(2, "0")}`;
}

/** その週の最後の取引日 */
export function weekLastTradingDay(mkt, day) {
  let y = +day.slice(0, 4), m = +day.slice(4, 6), d = +day.slice(6, 8);
  const w = dow(y, m, d);
  let [a, b, c] = addDays(y, m, d, 5 - w);        // 金曜
  const isDay = SESSIONS[mkt].isDay;
  for (let i = 0; i < 5 && !isDay(a, b, c); i++) [a, b, c] = addDays(a, b, c, -1);
  const s = `${a}${String(b).padStart(2, "0")}${String(c).padStart(2, "0")}`;
  return s < day ? day : s;
}

export function dayOf(mkt, t) {
  const p = partsIn(t, SESSIONS[mkt].tz);
  return `${p.y}${String(p.m).padStart(2, "0")}${String(p.d).padStart(2, "0")}`;
}

export const TZ = { jp: JP_TZ, us: US_TZ };
