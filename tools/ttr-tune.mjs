// チケット・トゥ・ライド: tuning the strong CPU by playing against itself.
//   node tools/ttr-tune.mjs [minutes] [seed]
// A careful hill climb over the weights in ticket-to-ride/ai.js (TUNED, within GROW_SPACE): change one to three weights,
// play the same deals with the seats exchanged against the current best at 2, 3 and 4 players, keep the change only when
// it is clearly better. Prints the weights to paste into TUNED and checks them on fresh deals.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const AI = require('../ticket-to-ride/ai.js');
const minutes = Number(process.argv[2] || 10), seed0 = Number(process.argv[3] || 1), SPACE = AI.GROW_SPACE, keys = Object.keys(SPACE);
let a0 = (seed0 * 7919) >>> 0;
const rnd = () => { a0 = (a0 + 0x6D2B79F5) >>> 0; let t = a0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NS = [2, 3, 2, 4];
function pair(a, b, seed) {        // half the result is who won, half by how much: far less noise than wins alone
  const n = NS[seed % 4]; let v = 0, w = 0;
  for (const swap of [false, true]) { const out = {}; const r = AI.practice(a, b, seed, swap, n, { out }); w += r; v += 0.5 * r + 0.5 * (0.5 + Math.max(-0.5, Math.min(0.5, (out.a - out.b) / 90))); }
  return [v / 2, w / 2];
}
const snap = (v, s) => Math.round(Math.max(s.min, Math.min(s.max, Math.round((v - s.min) / s.step) * s.step + s.min)) * 1e4) / 1e4;
let best = AI.growBase(), games = 0, tried = 0, kept = 0; const end = Date.now() + minutes * 60000;
const good = {};
while (Date.now() < end) {
  const c = { ...best }, n = rnd() < 0.5 ? 1 : rnd() < 0.7 ? 2 : 3, ch = [];
  for (let i = 0; i < n; i++) { const k = keys[Math.floor(rnd() * keys.length)], s = SPACE[k], v = snap(best[k] + (rnd() < 0.5 ? -1 : 1) * s.step * (1 + Math.floor(rnd() * 3)), s); if (v !== c[k]) { c[k] = v; ch.push(k); } }
  if (!ch.length) continue;
  tried++; let s1 = 0, s2 = 0, m = 0, ok = false; const base = Math.floor(rnd() * 1e9);
  for (let i = 0; i < 900; i++) {
    const [v] = pair(c, best, base + i); games += 2; m++; s1 += v; s2 += v * v;
    if (m >= 40 && m % 10 === 0) { const mean = s1 / m, se = Math.sqrt(Math.max(1e-5, s2 / m - mean * mean) / m); if (mean - 2.6 * se > 0.5) { ok = true; break; } if (mean + 1.1 * se < 0.503 || (m >= 300 && mean < 0.505)) break; }
  }
  if (ok) { best = c; kept++; console.log(`${((minutes * 60000 - (end - Date.now())) / 1000).toFixed(0)}s kept ${ch.map((k) => k + '=' + c[k]).join(' ')}  (${(s1 / m).toFixed(3)} over ${m} pairs)`); }
}
let w = 0, N = 1500; for (let i = 0; i < N; i++) w += pair(best, AI.growBase(), 88000000 + seed0 * 100000 + i)[1];
console.log(`games ${games} tried ${tried} kept ${kept}; against the starting weights on fresh deals: ${(100 * w / N).toFixed(1)}%`);
console.log(JSON.stringify(best));
