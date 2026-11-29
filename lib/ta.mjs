// テクニカル指標（終値などの配列 → 数値）。配列は古い順。
export function sma(xs, n, end = xs.length) {
  if (end < n) return null;
  let s = 0;
  for (let i = end - n; i < end; i++) s += xs[i];
  return s / n;
}

export function ema(xs, n) {
  if (xs.length < n) return null;
  const k = 2 / (n + 1);
  let e = sma(xs, n, n);
  for (let i = n; i < xs.length; i++) e = xs[i] * k + e * (1 - k);
  return e;
}

/** ワイルダーの RSI */
export function rsi(xs, n = 14) {
  if (xs.length < n + 1) return null;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) {
    const d = xs[i] - xs[i - 1];
    if (d > 0) g += d; else l -= d;
  }
  g /= n; l /= n;
  for (let i = n + 1; i < xs.length; i++) {
    const d = xs[i] - xs[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n;
    l = (l * (n - 1) + Math.max(-d, 0)) / n;
  }
  if (l === 0) return 100;
  return 100 - 100 / (1 + g / l);
}

/** ATR（ワイルダー）。bars: [{h,l,c}] 古い順 */
export function atr(bars, n = 14) {
  if (bars.length < n + 1) return null;
  const tr = [];
  for (let i = 1; i < bars.length; i++) {
    const b = bars[i], pc = bars[i - 1].c;
    tr.push(Math.max(b.h - b.l, Math.abs(b.h - pc), Math.abs(b.l - pc)));
  }
  let a = tr.slice(0, n).reduce((s, x) => s + x, 0) / n;
  for (let i = n; i < tr.length; i++) a = (a * (n - 1) + tr[i]) / n;
  return a;
}

export const maxOf = (xs) => xs.reduce((m, x) => (x > m ? x : m), -Infinity);
export const minOf = (xs) => xs.reduce((m, x) => (x < m ? x : m), Infinity);
export const pctChg = (a, b) => (a != null && b ? a / b - 1 : null);
