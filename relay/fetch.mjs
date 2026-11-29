// GitHub Actions（.github/workflows/claude-relay.yml）で動く。
// bitbank の公開APIから仮想通貨の今の値段とローソク足を取り、prices.json に書く。
// （Claude の作業環境からは bitbank に直接つながらないため、GitHub に取ってきてもらう）
//
// 入力 relay/request.json: { id, at, pairs: ["btc_jpy", ...], minute: [{ pair, since }] }
//   minute … 待機中の指値の約定判定に使う1分足（since 以降）
// 出力: { id, requestedAt, fetchedAt, tickers: <tickers_jpy の応答>, candles: { "btc_jpy/1day/2026": <応答>, ... } }
import { readFile, writeFile } from "node:fs/promises";

const BB = process.env.RELAY_BB || "https://public.bitbank.cc";
const OUT = process.argv[2] || "prices.json";
const req = JSON.parse(await readFile(new URL("./request.json", import.meta.url), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (r.ok) {
        const d = await r.json();
        if (d?.success === 1) return d;
      }
    } catch { /* もう一度 */ }
    await sleep(700 * (i + 1));
  }
  return null;
}

const ymd = (t, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
  .format(new Date(t)).replaceAll("-", "");
const now = Date.now();
const pairs = [...new Set((req.pairs || []).filter((p) => /^[a-z0-9]+_jpy$/.test(p)))].slice(0, 20);
const candles = {};
const keep = (k, d, filter) => {
  const c = d?.data?.candlestick?.[0];
  if (!c) return;
  if (filter) c.ohlcv = c.ohlcv.filter(filter);
  candles[k] = d;
};
const jobs = [];
const year = new Date(now).getUTCFullYear();
for (const pair of pairs) {
  // 日足（去年と今年・直近400本）…トレンドの判断用
  for (const y of [year - 1, year]) {
    jobs.push(get(`${BB}/${pair}/candlestick/1day/${y}`).then((d) => keep(`${pair}/1day/${y}`, d, (r) => r[5] >= now - 400 * 864e5)));
  }
  // 1時間足（直近4日）
  for (const k of new Set([0, 1, 2, 3].map((i) => ymd(now - i * 864e5, "UTC")))) {
    jobs.push(get(`${BB}/${pair}/candlestick/1hour/${k}`).then((d) => keep(`${pair}/1hour/${k}`, d)));
  }
}
// 1分足（指値の判定用）。同じ銘柄は一番古い since にそろえる。アプリと同じく直近4日ぶんまで
const since = new Map();
for (const m of (req.minute || []).slice(0, 40)) {
  if (!pairs.includes(m.pair) || !(m.since > 0)) continue;
  since.set(m.pair, Math.min(since.get(m.pair) ?? Infinity, m.since));
}
for (const [pair, s] of since) {
  const keys = new Set();
  for (let t = Math.max(s - 864e5, now - 4 * 864e5); t <= now + 864e5; t += 864e5) {
    keys.add(ymd(t, "UTC"));
    keys.add(ymd(t, "Asia/Tokyo"));
  }
  for (const k of keys) {
    jobs.push(get(`${BB}/${pair}/candlestick/1min/${k}`).then((d) => keep(`${pair}/1min/${k}`, d, (r) => r[5] >= s - 120e3)));
  }
}
await Promise.all(jobs);
// 今の値段は最後に取る（いちばん新しく）
const tickers = await get(`${BB}/tickers_jpy`);
if (!tickers) {
  console.error("bitbank の値段を取れませんでした");
  process.exitCode = 1;
}
await writeFile(OUT, JSON.stringify({ id: req.id, requestedAt: req.at, fetchedAt: Date.now(), tickers, candles }));
console.log(`prices: ${pairs.length}銘柄・ローソク足 ${Object.keys(candles).length}ファイル`);
