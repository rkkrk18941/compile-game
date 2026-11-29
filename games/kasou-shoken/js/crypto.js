// 仮想通貨の値段：bitbank（円建て・公開API）を2〜3秒ごとに。bitbankに無い銘柄は Binance（USDT建て）を
// WebSocketで受けて円に直す。ドル円は Coinbase の公開レート。
import { Emitter, fetchJSON, ymdOf } from "./util.js";
import { CRYPTO } from "./catalog.js";

const BB = "https://public.bitbank.cc";
const BN = "https://data-api.binance.vision";
const BN_WS = "wss://data-stream.binance.vision/stream?streams=";

const byCode = new Map(CRYPTO.map((c) => [c.code, c]));
const byPair = new Map(CRYPTO.filter((c) => c.bitbank).map((c) => [c.bitbank, c.code]));

class CryptoFeed extends Emitter {
  constructor() {
    super();
    this.q = new Map();            // code -> quote
    this.bbPairs = null;
    this.bnSymbols = null;
    this.refs = new Map();
    this.fx = { rate: null, at: 0, src: "" };
    this.ws = null;
    this.wsKey = "";
    this.pollTimer = null;
    this.fast = false;
    this.lastPoll = 0;
    this.status = { bitbank: null, binance: null };
  }

  async init() {
    if (this._init) return this._init;
    this._init = (async () => {
      await Promise.all([this.pollBitbank(), this.loadBinanceSymbols(), this.refreshFx()]);
      this.loop();
      setInterval(() => { if (!document.hidden) this.refreshFx(); }, 60000);
      document.addEventListener("visibilitychange", () => {
        if (!document.hidden) { this.pollBitbank(); this.ensureWs(true); }
      });
    })();
    return this._init;
  }

  source(code) {
    const c = byCode.get(code);
    if (!c) return null;
    if (c.bitbank && this.bbPairs?.has(c.bitbank)) return "bitbank";
    if (this.bnSymbols?.has(c.binance)) return "binance";
    if (!this.bbPairs && !this.bnSymbols) return "pending";
    return null;
  }

  available(code) {
    const s = this.source(code);
    return s === "bitbank" || s === "binance" || s === "pending";
  }

  // ---- ドル円
  async refreshFx() {
    try {
      const d = await fetchJSON("https://api.coinbase.com/v2/exchange-rates?currency=USD", { timeout: 10000 });
      const r = parseFloat(d?.data?.rates?.JPY);
      if (r > 50 && r < 500) { this.setFx(r, Date.now(), "Coinbase"); return; }
    } catch { /* 次へ */ }
    if (this.fx.rate && Date.now() - this.fx.at < 3600e3) return;
    try {
      const d = await fetchJSON("https://open.er-api.com/v6/latest/USD", { timeout: 10000 });
      const r = d?.rates?.JPY;
      if (r > 50 && r < 500) this.setFx(r, (d.time_last_update_unix || 0) * 1000 || Date.now(), "ExchangeRate-API");
    } catch { /* そのまま */ }
  }

  setFx(rate, at, src) {
    if (!(rate > 0)) return;
    if (this.fx.rate && at < this.fx.at - 60000) return;
    const changed = rate !== this.fx.rate;
    this.fx = { rate, at, src };
    if (changed) {
      for (const [code, q] of this.q) {
        if (q.src === "binance" && q.usd != null) this.applyBinance(code, q.usd, q.usdOpen, q.usdHigh, q.usdLow, q.volume, q.time, false);
      }
      this.emit("fx", this.fx);
    }
  }

  // ---- bitbank
  async pollBitbank() {
    this.lastPoll = Date.now();
    try {
      const d = await fetchJSON(`${BB}/tickers_jpy`, { timeout: 8000 });
      if (!d || d.success !== 1) throw new Error("bitbank");
      const pairs = new Set();
      const changed = [];
      for (const t of d.data) {
        pairs.add(t.pair);
        const code = byPair.get(t.pair);
        if (!code) continue;
        const last = parseFloat(t.last);
        const prev = this.q.get(code);
        const q = {
          key: "cc:" + code, price: last, prevClose: parseFloat(t.open), high: parseFloat(t.high), low: parseFloat(t.low),
          volume: parseFloat(t.vol), time: t.timestamp, ask: parseFloat(t.sell), bid: parseFloat(t.buy),
          ccy: "JPY", src: "bitbank", delay: 0,
        };
        this.q.set(code, q);
        if (!prev || prev.price !== q.price || prev.time !== q.time) changed.push(q.key);
      }
      const first = !this.bbPairs;
      this.bbPairs = pairs;
      this.status.bitbank = { ok: true, at: Date.now() };
      if (first) this.ensureWs();
      if (changed.length) this.emit("quotes", changed);
    } catch (e) {
      this.status.bitbank = { ok: false, at: Date.now(), error: String(e.message || e) };
      if (!this.bbPairs) this.bbPairs = new Set();
    }
  }

  loop() {
    clearTimeout(this.pollTimer);
    const wantBitbank = [...this.refs.keys()].some((c) => this.source(c) === "bitbank");
    const every = document.hidden ? 30000 : wantBitbank ? (this.fast ? 2000 : 4000) : 20000;
    this.pollTimer = setTimeout(async () => {
      if (!document.hidden || Date.now() - this.lastPoll > 30000) await this.pollBitbank();
      this.loop();
    }, every);
  }

  // ---- Binance（bitbankに無い銘柄）
  async loadBinanceSymbols() {
    try {
      const cached = JSON.parse(localStorage.getItem("kasou.bnSymbols") || "null");
      if (cached && Date.now() - cached.t < 12 * 3600e3) { this.bnSymbols = new Set(cached.s); return; }
    } catch { /* 読めない */ }
    try {
      const list = await fetchJSON(`${BN}/api/v3/ticker/price`, { timeout: 15000 });
      const all = new Set(list.map((x) => x.symbol));
      // 一覧にあっても取引が止まっている銘柄があるので、24時間の値動きで確かめる
      const cand = CRYPTO.map((c) => c.binance).filter((x) => all.has(x));
      const t24 = await fetchJSON(`${BN}/api/v3/ticker/24hr?symbols=${encodeURIComponent(JSON.stringify(cand))}`, { timeout: 15000 });
      const s = t24.filter((x) => x.closeTime > Date.now() - 2 * 3600e3 && +x.count > 0).map((x) => x.symbol);
      this.bnSymbols = new Set(s);
      try { localStorage.setItem("kasou.bnSymbols", JSON.stringify({ t: Date.now(), s })); } catch { /* 容量 */ }
      this.status.binance = { ok: true, at: Date.now() };
    } catch (e) {
      this.bnSymbols = new Set();
      this.status.binance = { ok: false, at: Date.now(), error: String(e.message || e) };
    }
  }

  applyBinance(code, usd, usdOpen, usdHigh, usdLow, vol, time, emit = true) {
    const fx = this.fx.rate;
    const q = {
      key: "cc:" + code, usd, usdOpen, usdHigh, usdLow,
      price: fx ? usd * fx : null, prevClose: fx ? usdOpen * fx : null, high: fx ? usdHigh * fx : null, low: fx ? usdLow * fx : null,
      volume: vol, time, ccy: "JPY", src: "binance", delay: 0, fx,
    };
    this.q.set(code, q);
    if (emit) this.emit("quotes", [q.key]);
  }

  ensureWs(force = false) {
    // 購読が続けて変わるときに何度もつなぎ直さないよう、少し待ってからまとめて
    clearTimeout(this.wsTimer);
    return new Promise((r) => { this.wsTimer = setTimeout(() => r(this.connectWs(force)), 400); });
  }

  async connectWs(force = false) {
    const codes = [...this.refs.keys()].filter((c) => this.source(c) === "binance").sort();
    const streams = codes.map((c) => byCode.get(c).binance.toLowerCase() + "@miniTicker").join("/");
    if (!force && streams === this.wsKey && this.ws && this.ws.readyState <= 1) return;
    this.wsKey = streams;
    if (this.ws) { try { this.ws.onclose = null; this.ws.close(); } catch { /* 閉じ済み */ } this.ws = null; }
    if (!codes.length) return;
    // まず REST で今の値
    try {
      const syms = JSON.stringify(codes.map((c) => byCode.get(c).binance));
      const list = await fetchJSON(`${BN}/api/v3/ticker/24hr?symbols=${encodeURIComponent(syms)}`, { timeout: 10000 });
      for (const t of list) {
        const code = codes.find((c) => byCode.get(c).binance === t.symbol);
        if (code) this.applyBinance(code, +t.lastPrice, +t.openPrice, +t.highPrice, +t.lowPrice, +t.volume, t.closeTime);
      }
    } catch { /* WSで来る */ }
    try {
      const ws = new WebSocket(BN_WS + streams);
      this.ws = ws;
      ws.onmessage = (ev) => {
        try {
          const m = JSON.parse(ev.data);
          const d = m.data;
          if (!d || d.e !== "24hrMiniTicker") return;
          const code = codes.find((c) => byCode.get(c).binance === d.s);
          if (code) this.applyBinance(code, +d.c, +d.o, +d.h, +d.l, +d.v, d.E);
        } catch { /* 無視 */ }
      };
      ws.onclose = () => {
        if (this.ws === ws) { this.ws = null; setTimeout(() => this.ensureWs(true), 5000); }
      };
      ws.onerror = () => {};       // つなぎ直しは onclose で
    } catch { /* WebSocketが使えない */ }
  }

  subscribe(keys) {
    const codes = keys.filter((k) => k.startsWith("cc:")).map((k) => k.slice(3));
    for (const c of codes) this.refs.set(c, (this.refs.get(c) || 0) + 1);
    if (codes.length) { this.init().then(() => { this.ensureWs(); this.loop(); }); }
    return () => {
      for (const c of codes) {
        const n = (this.refs.get(c) || 1) - 1;
        if (n <= 0) this.refs.delete(c); else this.refs.set(c, n);
      }
      setTimeout(() => this.ensureWs(), 1000);
    };
  }

  setFast(on) { this.fast = on; this.loop(); }

  quote(key) {
    const q = this.q.get(key.slice(3));
    return q && q.price != null ? q : null;
  }

  // ---- ローソク足
  async candles(key, period) {
    const code = key.slice(3);
    const c = byCode.get(code);
    const src = this.source(code);
    const now = Date.now();
    const span = { "1d": 864e5, "5d": 5 * 864e5, "1m": 31 * 864e5, "6m": 183 * 864e5, "1y": 366 * 864e5, "5y": 5 * 366 * 864e5 }[period];
    if (src === "bitbank") {
      const type = { "1d": "5min", "5d": "1hour", "1m": "4hour", "6m": "1day", "1y": "1day", "5y": "1week" }[period];
      const daily = ["5min", "1hour"].includes(type);
      const keys = [];
      if (daily) {
        const days = period === "1d" ? 2 : 6;
        for (let i = days - 1; i >= 0; i--) keys.push(ymdOf(now - i * 864e5));
      } else {
        const y0 = new Date(now - span).getFullYear(), y1 = new Date(now).getFullYear();
        for (let y = y0; y <= y1; y++) keys.push(String(y));
      }
      const parts = await Promise.all(keys.map((k) =>
        fetchJSON(`${BB}/${c.bitbank}/candlestick/${type}/${k}`, { timeout: 15000 }).catch(() => null)));
      const rows = [];
      for (const p of parts) for (const r of p?.data?.candlestick?.[0]?.ohlcv || []) rows.push(r);
      return rows.filter((r) => r[5] >= now - span).sort((a, b) => a[5] - b[5]).map((r) => ({
        time: Math.floor(r[5] / 1000), open: +r[0], high: +r[1], low: +r[2], close: +r[3], volume: +r[4],
      }));
    }
    if (src === "binance") {
      const [iv, limit] = { "1d": ["5m", 288], "5d": ["1h", 120], "1m": ["4h", 186], "6m": ["1d", 183], "1y": ["1d", 366], "5y": ["1w", 261] }[period];
      const rows = await fetchJSON(`${BN}/api/v3/klines?symbol=${c.binance}&interval=${iv}&limit=${limit}`, { timeout: 15000 });
      const fx = this.fx.rate || 0;
      return rows.map((r) => ({ time: Math.floor(r[0] / 1000), open: r[1] * fx, high: r[2] * fx, low: r[3] * fx, close: r[4] * fx, volume: +r[5] }));
    }
    return [];
  }

  /** 指値の約定判定用：since 以降の足（古い順）{t(ms), o, h, l, c}。円建て */
  async barsSince(key, since) {
    const code = key.slice(3);
    const c = byCode.get(code);
    const src = this.source(code);
    const now = Date.now();
    if (now - since < 60000) return [];
    if (src === "bitbank") {
      const minute = now - since <= 3 * 864e5;
      const type = minute ? "1min" : "1hour";
      const keys = [];
      for (let t = since - 864e5; t <= now + 864e5; t += 864e5) keys.push(ymdOf(t));
      const uniq = [...new Set(keys)].slice(-(minute ? 4 : 40));
      const parts = await Promise.all(uniq.map((k) =>
        fetchJSON(`${BB}/${c.bitbank}/candlestick/${type}/${k}`, { timeout: 15000 }).catch(() => null)));
      const rows = [];
      for (const p of parts) for (const r of p?.data?.candlestick?.[0]?.ohlcv || []) rows.push(r);
      return rows.filter((r) => r[5] >= since - 60000).sort((a, b) => a[5] - b[5])
        .map((r) => ({ t: r[5], o: +r[0], h: +r[1], l: +r[2], c: +r[3] }));
    }
    if (src === "binance") {
      const gap = now - since;
      const iv = gap <= 16 * 3600e3 ? "1m" : gap <= 10 * 864e5 ? "15m" : "1h";
      const rows = await fetchJSON(`${BN}/api/v3/klines?symbol=${c.binance}&interval=${iv}&startTime=${since}&limit=1000`, { timeout: 15000 });
      const fx = this.fx.rate || 0;
      return rows.map((r) => ({ t: r[0], o: r[1] * fx, h: r[2] * fx, l: r[3] * fx, c: r[4] * fx }));
    }
    return [];
  }
}

export const crypto = new CryptoFeed();
