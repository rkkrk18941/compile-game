// カソウ証券の js（ブラウザ用）を Node でそのまま動かすための下ごしらえ。
// - localStorage / window / document / WebSocket の代わりを置く
// - fetch の行き先を振り分ける
//     相対パス（data/jp-names.json など） → アプリのフォルダのファイル
//     api.github.com の kasou-feed 最新コミット → git ls-remote
//     raw.githubusercontent.com → そのまま（失敗したら少し待って再試行）
//     public.bitbank.cc → 値段リレー（GitHub Actions が取った relay の prices.json）
//     そのほか（Binance・Coinbase など、この環境から届かない所） → 503
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import path from "node:path";

export const REPO_URL = "https://github.com/rkkrk18941/compile-game";

export function installBrowserStubs() {
  const mem = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => { mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
    clear: () => mem.clear(),
  };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  // hidden=true にしておくと、値段の取り直しの間隔が長くなる（ここでは何度も取らない）
  globalThis.document = { hidden: true, addEventListener() {}, removeEventListener() {} };
  globalThis.WebSocket = class { constructor() { this.readyState = 3; } close() {} };
}

function lsRemote(ref) {
  return new Promise((resolve) => {
    execFile("git", ["ls-remote", REPO_URL, ref], { timeout: 30000 }, (err, out) => {
      if (err) return resolve(null);
      const sha = String(out).split(/\s/)[0];
      resolve(/^[0-9a-f]{40}$/.test(sha) ? sha : null);
    });
  });
}

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const netLog = { raw: 0, rawFail: 0, relayHit: 0, relayMiss: 0, blocked: new Set() };

/**
 * relay: prices.json の中身（null なら仮想通貨の値段はなし）
 *   { id, fetchedAt, tickers: <bitbank tickers_jpy の応答>, candles: { "btc_jpy/1min/20261130": <応答>, ... } }
 */
export function installFetch({ appDir, relay }) {
  const real = globalThis.fetch.bind(globalThis);
  let feedSha;
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!/^https?:\/\//.test(url)) {
      const file = path.join(appDir, url.split("?")[0]);
      try {
        return new Response(await readFile(file), { status: 200, headers: { "content-type": "application/json" } });
      } catch { return new Response("not found", { status: 404 }); }
    }
    const u = new URL(url);
    if (u.hostname === "api.github.com" && /\/commits\/kasou-feed$/.test(u.pathname)) {
      if (feedSha === undefined) feedSha = await lsRemote("refs/heads/kasou-feed");
      return feedSha ? new Response(feedSha, { status: 200 }) : new Response("", { status: 503 });
    }
    if (u.hostname === "public.bitbank.cc") {
      if (!relay) { netLog.relayMiss++; return new Response("no relay", { status: 503 }); }
      const p = u.pathname.replace(/^\//, "");
      if (p === "tickers_jpy") { netLog.relayHit++; return json(relay.tickers); }
      const m = p.match(/^([a-z0-9_]+)\/candlestick\/([a-z0-9]+)\/(\d{4,8})$/);
      if (m) {
        const d = relay.candles?.[`${m[1]}/${m[2]}/${m[3]}`];
        if (d) { netLog.relayHit++; return json(d); }
      }
      netLog.relayMiss++;
      return new Response("", { status: 404 });
    }
    if (u.hostname === "raw.githubusercontent.com") {
      netLog.raw++;
      let last;
      for (let i = 0; i < 4; i++) {
        try {
          const r = await real(url, init);
          if (r.status === 404 || r.ok) return r;
          last = r;
        } catch (e) {
          if (init.signal?.aborted) throw e;
          last = e;
        }
        await sleep(600 * (i + 1));
      }
      netLog.rawFail++;
      if (last instanceof Response) return last;
      throw last;
    }
    netLog.blocked.add(u.hostname);
    return new Response("unreachable from this environment", { status: 503 });
  };
}
