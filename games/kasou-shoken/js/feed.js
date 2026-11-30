// 株価フィード（GitHub のブランチ kasou-feed に GitHub Actions が10分ごとに置く JSON）を読む
import { Emitter, fetchJSON, fnv1a, sleep } from "./util.js";

const OWNER = "rkkrk18941", REPO = "compile-game", BRANCH = "kasou-feed";
const SNAP = 16, HIST = 128;
const MKTS = ["jp", "us"];

const pad = (n, w) => String(n).padStart(w, "0");

class StockFeed extends Emitter {
  constructor() {
    super();
    this.sha = null;
    this.meta = null;
    this.cache = new Map();         // path(+version) -> Promise
    this.buckets = new Map();       // "jp:03" -> { day, files:Set, latest:Map, series:Map }
    this.refs = new Map();          // key -> 購読数
    this.status = { ok: false, error: null, checkedAt: 0, updatedAt: 0 };
    this.timer = null;
    this.inflight = 0;
    this.queue = [];
    this.locks = new Map();
    this.apiAt = 0;
    this.apiBlockedUntil = 0;
  }

  // ---- URL
  url(path) { return `https://raw.githubusercontent.com/${OWNER}/${REPO}/${this.sha || BRANCH}/${path}`; }
  async urlAsync(path) { if (!this.sha) await this.ready(); return this.url(path); }

  async limited(fn) {
    while (this.inflight >= 6) await new Promise((r) => this.queue.push(r));
    this.inflight++;
    try { return await fn(); } finally {
      this.inflight--;
      const next = this.queue.shift();
      if (next) next();
    }
  }

  get(path, version = "") {
    const k = path + "#" + version;
    if (!this.cache.has(k)) {
      const p = this.limited(() => fetchJSON(this.url(path), { timeout: 20000 })).catch((e) => {
        this.cache.delete(k);
        if (e.status === 404) return null;
        throw e;
      });
      this.cache.set(k, p);
    }
    return this.cache.get(k);
  }

  // ---- 最新のコミット（SHA）と meta.json
  // GitHub API（未ログインは1時間に60回まで）で最新のコミットを調べると、すぐに新しい値が読める。
  // 使いすぎないよう3分に1回まで。断られたら30分は使わず、ブランチ名のURL（最大5分ほど古い）で読む。
  async checkSha() {
    if (Date.now() < this.apiBlockedUntil || Date.now() - this.apiAt < 3 * 60e3) return null;
    this.apiAt = Date.now();
    try {
      const r = await fetch(`https://api.github.com/repos/${OWNER}/${REPO}/commits/${BRANCH}`, {
        headers: { Accept: "application/vnd.github.sha" },
      });
      if (r.ok) {
        const t = (await r.text()).trim();
        if (/^[0-9a-f]{40}$/.test(t)) return t;
      } else if (r.status === 403 || r.status === 429) {
        this.apiBlockedUntil = Date.now() + 30 * 60e3;
      }
    } catch { /* ネットワーク */ }
    return null;
  }

  async refresh() {
    const sha = await this.checkSha();
    this.status.checkedAt = Date.now();
    if (sha && sha === this.sha && this.meta) {
      await this.syncBuckets();
      return false;
    }
    let meta, fromSha = false;
    try {
      if (sha) {
        meta = await fetchJSON(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${sha}/meta.json`, { timeout: 20000 });
        fromSha = true;
      } else {
        meta = await fetchJSON(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/meta.json?t=${Math.floor(Date.now() / 60000)}`, { timeout: 20000 });
      }
    } catch (e) {
      if (!this.meta) {
        this.status.error = "株価データを読めませんでした（" + e.message + "）";
        this.status.ok = false;
        this.emit("status", this.status);
      }
      return false;
    }
    // ブランチ名のURLはキャッシュで古いことがある。手元より古ければ使わない
    const received = meta.t || 0;
    const current = this.meta?.t || 0;
    if (this.meta && (received < current || (!fromSha && received === current))) {
      await this.syncBuckets();
      return false;
    }
    this.sha = fromSha ? sha : null;
    const changed = !this.meta || meta.t !== this.meta.t;
    this.meta = meta;
    this.status.ok = true;
    this.status.error = null;
    this.status.updatedAt = (meta.t || 0) * 1000;
    await this.syncBuckets();
    if (changed) this.emit("meta", meta);
    this.emit("status", this.status);
    return changed;
  }

  ready() {
    if (!this._ready) this._ready = this.refresh().catch(() => {});
    return this._ready;
  }

  start(intervalMs = 60000) {
    if (this.timer) return;
    const tick = async () => {
      if (!document.hidden) await this.refresh().catch(() => {});
      this.timer = setTimeout(tick, intervalMs);
    };
    this.ready().then(() => { this.timer = setTimeout(tick, intervalMs); });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - this.status.checkedAt > 30000) this.refresh().catch(() => {});
    });
  }

  // ---- 購読（必要な分割ファイルだけ読む）
  subscribe(keys) {
    const added = [];
    for (const key of keys) {
      const [m] = key.split(":");
      if (!MKTS.includes(m)) continue;
      this.refs.set(key, (this.refs.get(key) || 0) + 1);
      added.push(key);
    }
    if (added.length && this.meta) this.syncBuckets(added);
    return () => {
      for (const key of added) {
        const n = (this.refs.get(key) || 1) - 1;
        if (n <= 0) this.refs.delete(key); else this.refs.set(key, n);
      }
    };
  }

  bucketOf(key) {
    const [m, code] = key.split(":");
    return `${m}:${pad(fnv1a(code) % SNAP, 2)}`;
  }

  async syncBuckets(onlyKeys, all = false) {
    if (!this.meta) return;
    const need = new Set((onlyKeys || [...this.refs.keys()]).map((k) => this.bucketOf(k)));
    const updated = new Set();
    await Promise.all([...need].map((bk) => {
      // 同じ分割ファイルの読み込みは順番に（二重に重ねないため）
      const prev = this.locks.get(bk) || Promise.resolve();
      const job = prev.then(() => this.loadBucket(bk, updated, all)).catch((e) => console.warn(e));
      this.locks.set(bk, job);
      return job;
    }));
    if (updated.size) this.emit("quotes", [...updated]);
  }

  /**
   * 分割ファイル1つぶんの、最新の取引日のスナップショットを読む。
   * ふだんは最後の「全銘柄」の回から（最新の値だけ分かればよい）。all なら1日ぶん全部（1日チャート用）。
   */
  async loadBucket(bk, updated, all) {
    const [m, bb] = bk.split(":");
    const mm = this.meta[m];
    if (!mm || !mm.last) return;
    const day = mm.last[0];
    const names = (mm.snaps && mm.snaps[day]) || [];
    let st = this.buckets.get(bk);
    if (!st || st.day !== day) {
      st = { day, files: new Map(), all: false, latest: new Map(), series: new Map() };
      this.buckets.set(bk, st);
    }
    if (all) st.all = true;
    const fulls = (mm.full && mm.full[day]) || [];
    let from = 0;
    if (!st.all) {
      const lastFull = [...fulls].reverse().find((h) => names.includes(h));
      from = lastFull ? names.indexOf(lastFull) : 0;
    }
    const want = names.slice(from).filter((h) => !st.files.has(h));
    if (!want.length) return;
    const datas = await Promise.all(want.map((h) => this.get(`s/${m}/${day}/${h}_${bb}.json`).catch(() => null)));
    if (st !== this.buckets.get(bk)) return;
    want.forEach((h, i) => {
      if (datas[i]?.d) st.files.set(h, datas[i].d);
    });
    // 読んだファイルを古い順に重ねて、最新の値と値動きを作り直す
    const latest = new Map(), series = new Map();
    for (const h of names) {
      const d = st.files.get(h);
      if (!d) continue;
      for (const [sym, r] of Object.entries(d)) {
        latest.set(sym, r);
        let s2 = series.get(sym);
        if (!s2) series.set(sym, (s2 = []));
        const last = s2[s2.length - 1];
        if (!last || last[6] !== r[6] || last[0] !== r[0]) s2.push(r);
      }
    }
    for (const [sym, r] of latest) {
      const old = st.latest.get(sym);
      if (!old || old[0] !== r[0] || old[6] !== r[6] || old[5] !== r[5]) updated.add(`${m}:${sym}`);
    }
    st.latest = latest;
    st.series = series;
  }

  /** 最新の値 [現在値, 前日終値, 始値, 高値, 安値, 出来高, 約定時刻(秒)] */
  record(key) {
    const [, code] = key.split(":");
    return this.buckets.get(this.bucketOf(key))?.latest.get(code) || null;
  }

  quote(key) {
    const r = this.record(key);
    if (!r) return null;
    const [m] = key.split(":");
    const day = this.meta?.[m]?.last?.[0];
    return {
      key, price: r[0], prevClose: r[1], open: r[2], high: r[3], low: r[4], volume: r[5], time: r[6] * 1000,
      ccy: m === "us" ? "USD" : "JPY", source: "feed", delay: this.meta?.[m]?.delay ?? 20, sessionDay: day,
    };
  }

  /** 当日（最新の取引日）の値動き [[約定時刻(秒), 値, 高値, 安値, 出来高, 始値, 前日終値], ...] */
  async todaySeries(key) {
    const [m, code] = key.split(":");
    await this.ready();
    if (!this.meta?.[m]) return { day: null, pts: [] };
    await this.syncBuckets([key], true);
    const st = this.buckets.get(this.bucketOf(key));
    if (!st) return { day: this.meta?.[m]?.last?.[0], pts: [] };
    const s2 = st.series.get(code) || [];
    return {
      day: st.day,
      pts: s2.filter((r) => dayStr(r[6], m) === st.day).map((r) => [r[6], r[0], r[3], r[4], r[5], r[2], r[1]]),
      pc: s2.length ? s2[s2.length - 1][1] : null,
      open: s2.length ? s2[s2.length - 1][2] : null,
    };
  }

  /** 締めた日（30分ごと）の値動き */
  async pastDays(key, n = 4) {
    const [m, code] = key.split(":");
    const mm = this.meta?.[m];
    if (!mm) return [];
    const bb = pad(fnv1a(code) % SNAP, 2);
    const days = (mm.days || []).filter((d) => d !== mm.last?.[0]).slice(-n);
    const out = await Promise.all(days.map(async (day) => {
      const d = await this.get(`s/${m}/${day}/day_${bb}.json`).catch(() => null);
      const e = d?.[code];
      return e ? { day, pc: e[0], open: e[1], pts: e[2] } : null;
    }));
    return out.filter(Boolean);
  }

  /** 日足 [[YYYYMMDD, o, h, l, c, v], ...]（months か月ぶん） */
  async daily(key, months = 13) {
    const [m, code] = key.split(":");
    const mm = this.meta?.[m];
    if (!mm) return [];
    const bbb = pad(fnv1a(code) % HIST, 3);
    const now = mm.last ? +mm.last[0].slice(0, 6) : ymNow();
    const yms = [];
    for (let i = months - 1; i >= 0; i--) yms.push(monthsBack(now, i));
    const parts = await Promise.all(yms.map((ym) =>
      this.get(`hd/${m}/${bbb}/${ym}.json`, ym === now ? mm.hist || "" : "").catch(() => null)));
    const rows = [];
    for (const p of parts) if (p && p[code]) rows.push(...p[code]);
    return rows;
  }

  /** 月足 [[YYYYMM, o, h, l, c, v], ...] */
  async monthly(key, years = 5) {
    const [m, code] = key.split(":");
    const mm = this.meta?.[m];
    if (!mm) return [];
    const bbb = pad(fnv1a(code) % HIST, 3);
    const y = Math.floor((mm.last ? +mm.last[0].slice(0, 6) : ymNow()) / 100);
    const ys = [];
    for (let i = years; i >= 0; i--) ys.push(y - i);
    const parts = await Promise.all(ys.map((yy) => this.get(`hm/${m}/${bbb}/${yy}.json`, yy === y ? String(mm.hm || "") : "").catch(() => null)));
    const rows = [];
    for (const p of parts) if (p && p[code]) rows.push(...p[code]);
    return rows;
  }

  hasHistory(m) {
    const bf = this.meta?.bf?.[m];
    return bf ? bf[0] : 0;
  }

  // ---- 指数・為替
  async index(code) {
    const t = this.meta?.x?.t || "";
    const d = await this.get(`x/${code}.json`, String(t)).catch(() => null);
    if (!d) return null;
    const [p, pc, o, h, l, tt] = d.q;
    return { quote: { key: (code === "USDJPY" ? "fx:" : "ix:") + code, price: p, prevClose: pc, open: o, high: h, low: l, time: tt * 1000 }, bars: d.b };
  }

  async indexDaily(code) {
    const d = await this.get(`xd/${code}.json`, this.meta?.x?.hist || "").catch(() => null);
    return d?.d || [];
  }

  marketInfo(m) {
    const mm = this.meta?.[m];
    if (!mm) return null;
    return { day: mm.last?.[0], delay: mm.delay, updatedAt: (mm.t || 0) * 1000, lastTrade: (mm.tt || 0) * 1000, count: mm.n };
  }
}

function ymNow() {
  const d = new Date(Date.now() + 9 * 3600e3);
  return d.getUTCFullYear() * 100 + d.getUTCMonth() + 1;
}
function monthsBack(ym, n) {
  const y = Math.floor(ym / 100), m = ym % 100;
  const k = y * 12 + (m - 1) - n;
  return Math.floor(k / 12) * 100 + (k % 12) + 1;
}
const dayFmt = {};
function dayStr(sec, m) {
  const tz = m === "us" ? "America/New_York" : "Asia/Tokyo";
  dayFmt[tz] ||= new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  return dayFmt[tz].format(new Date(sec * 1000)).replace(/-/g, "");
}

export const feed = new StockFeed();
export { monthsBack, sleep, dayStr };
