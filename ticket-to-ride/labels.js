/* チケット・トゥ・ライド — the city names. They are HTML over the 3D board, so a name keeps a readable size however far
   out the map is, and stays sharp. Names are plain words without a box; only the cities the player is heading for and
   the two ends of a chosen line get a plate. Every city has its name at every zoom: the names are set the way a map maker
   sets them, each beside its own pin, never on another name or pin, and over as few lines as can be. They are set with room
   for the plates of all the player's cities, so nothing moves when one ticket or one line is looked at. With the setting
   "線路に重ならない分だけ" the ones that lie on a line are left out while the map is small. */
import { GEO } from './scene.js?v=20270101';

const M = window.TTR_MAP;
/* long names may stand in two lines where that finds the better place */
const TWO = { 'ソルトレイクシティ': ['ソルトレイク', 'シティ'], 'オクラホマシティ': ['オクラホマ', 'シティ'], 'カンザスシティ': ['カンザス', 'シティ'], 'スーセントマリー': ['スーセント', 'マリー'], 'サンフランシスコ': ['サンフラン', 'シスコ'], 'ニューオーリンズ': ['ニュー', 'オーリンズ'], 'ニューヨーク': ['ニュー', 'ヨーク'], 'リトルロック': ['リトル', 'ロック'], 'セントルイス': ['セント', 'ルイス'], 'ピッツバーグ': ['ピッツ', 'バーグ'], 'ラスベガス': ['ラス', 'ベガス'], 'モントリオール': ['モント', 'リオール'], 'チャールストン': ['チャール', 'ストン'], 'ロサンゼルス': ['ロサン', 'ゼルス'], 'ポートランド': ['ポート', 'ランド'] };
const POINTS = [];             // what a name should not cover: the spaces, sampled
GEO.forEach((g) => g.spaces.forEach((s) => { [-0.36, -0.12, 0.12, 0.36].forEach((k) => POINTS.push([s.x + Math.cos(s.ang) * s.len * k, s.y + Math.sin(s.ang) * s.len * k])); }));

const EM = 0.93;               // the kana of this typeface are a little narrower than high
const PLATE = 1.06;            // names on a plate are a little larger
const FAR = [0, 0.12, 0.28, 0.5, 0.8];   // how far from its pin a name may stand, in board units

/* where the names go. sx: px per board unit across, tall: how much more it is down, fs: letters in px, cx: how narrow they
   are set, plate: names that stand on a plate, bounds: what is in the window, avoid: what lies on the map (both in units
   across, that is with y already stretched) → [{ dx, dy, lines, hit }] in px from the pin; hit: how much of lines it covers */
export function layout({ sx, tall = 1, fs, cx = 1, plate = new Set(), bounds, avoid = [], only = null }) {
  const em = EM * fs * cx, pr = 0.27 * Math.sqrt(tall) + 0.5 / sx, gap = 1.2 / sx, pad = 0.135 + 0.5 / sx, pts = POINTS.map((p) => [p[0], p[1] * tall]);
  const all = M.cities.map((c, i) => {
    const big = plate.has(i), f = big ? PLATE : 1, forms = TWO[c.ja] ? [[c.ja], TWO[c.ja]] : [[c.ja]];
    return { i, x: c.x, y: c.y * tall, big, r: big ? 0.46 : pr, p: null, forms: forms.map((lines, k) => ({ lines, more: k * 0.5, w: (Math.max(...lines.map((t) => t.length)) * em * f + (big ? 10 : 1)) / sx, h: (lines.length * fs * f * 1.14 + (big ? 5 : -1)) / sx })) };
  }), items = only ? all.filter((it) => only.has(it.i)) : all;
  // every place a name could take, with what it costs by itself
  items.forEach((it) => {
    const w = Math.max(...it.forms.map((q) => q.w)), h = Math.max(...it.forms.map((q) => q.h)), at = [];
    const near = pts.filter((p) => Math.abs(p[0] - it.x) < w + 1.6 && Math.abs(p[1] - it.y) < h + 1.6), pins = all.filter((o) => o !== it && Math.abs(o.x - it.x) < w + 1.8 && Math.abs(o.y - it.y) < h + 1.8);
    for (const q of it.forms) for (const ex of FAR) for (let a = 0; a < 32; a++) {
      const co = Math.cos(a / 16 * Math.PI), si = Math.sin(a / 16 * Math.PI), k = Math.min((q.w / 2 + it.r + gap) / Math.max(1e-6, Math.abs(co)), (q.h / 2 + it.r + gap) / Math.max(1e-6, Math.abs(si))) + ex;
      const x = it.x + co * k, y = it.y + si * k, x0 = x - q.w / 2, x1 = x + q.w / 2, y0 = y - q.h / 2, y1 = y + q.h / 2;
      let hit = 0, cost = ex * 2.4 + q.more + (Math.abs(si) > 0.35 && Math.abs(co) > 0.35 ? 0.2 : 0);
      for (const p of near) { const dx = Math.max(x0 - p[0], 0, p[0] - x1), dy = Math.max(y0 - p[1], 0, p[1] - y1); if (dx === 0 && dy === 0) hit += 1; else if (dx < pad && dy < pad) hit += 0.35; }
      const own = Math.hypot(Math.max(x0 - it.x, 0, it.x - x1), Math.max(y0 - it.y, 0, it.y - y1));
      for (const o of pins) { const d = Math.hypot(Math.max(x0 - o.x, 0, o.x - x1), Math.max(y0 - o.y, 0, o.y - y1)); if (d < o.r + gap) cost += 9; else if (d < own + 0.12) cost += 1.6; }      // on another pin, or nearer to it than to its own
      if (bounds) { const out = Math.max(0, bounds.x0 - x0) + Math.max(0, x1 - bounds.x1) + Math.max(0, bounds.y0 - y0) + Math.max(0, y1 - bounds.y1); if (out > 0) cost += 8 + out * 20; }
      for (const r of avoid) if (x1 > r.x0 && x0 < r.x1 && y1 > r.y0 && y0 < r.y1) cost += 14;
      at.push({ cost: cost + hit * 0.75, hit, x, y, x0, x1, y0, y1, lines: q.lines, side: q.lines.length + ':' + (a >> 2) });
    }
    // the cheapest places, and the best ones on every side, so that there is always somewhere to go when a neighbour needs the room
    const side = new Map(); it.at = at.sort((p, q) => p.cost - q.cost).filter((p, i) => { const n = (side.get(p.side) || 0) + 1; side.set(p.side, n); return i < 60 || n <= 2; });
  });
  const m = 1.5 / sx, clash = (a, b) => { const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + m, h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + m * 0.4; return w > 0 && h > 0 ? 4 + w * h * 14 : 0; };
  const best = (it) => { let win = it.at[0], wc = 1e9; for (const p of it.at) { if (p.cost >= wc) break; let c = p.cost; for (const o of items) if (o !== it && o.p) { c += clash(p, o.p); if (c >= wc) break; } if (c < wc) { wc = c; win = p; } } return win; };
  const order = items.slice().sort((a, b) => (b.big - a.big) || b.at[0].cost - a.at[0].cost);
  order.forEach((it) => { it.p = best(it); });
  for (let k = 0; k < 8; k++) { let moved = 0; order.forEach((it) => { const old = it.p; it.p = best(it); if (it.p !== old) moved++; }); if (!moved) break; }
  // a name that is badly placed may push its neighbours aside when that is better for all of them
  const around = (list) => { const set = new Set(list); let c = 0; list.forEach((o) => { c += o.p.cost; items.forEach((x) => { if (x === o || (set.has(x) && x.i < o.i)) return; c += clash(o.p, x.p); }); }); return c; };
  for (let k = 0; k < 2; k++) order.forEach((it) => {
    if (it.p.cost < 0.8) return;
    for (const p of it.at.slice(0, 18)) {
      if (p === it.p || p.cost >= it.p.cost + 6) continue;
      const push = items.filter((o) => o !== it && clash(o.p, p) > 0), all = [it].concat(push), keep = all.map((o) => o.p), was = around(all);
      it.p = p; push.forEach((o) => { o.p = best(o); });
      if (around(all) >= was - 1e-6) all.forEach((o, i) => { o.p = keep[i]; });
    }
  });
  return all.map((it) => (it.p ? { dx: (it.p.x - it.x) * sx, dy: (it.p.y - it.y) * sx, lines: it.p.lines, hit: it.p.hit } : { dx: 0, dy: 0, lines: it.forms[0].lines, hit: 99 }));
}

export function createLabels(host) {
  const els = M.cities.map((c, i) => { const d = document.createElement('div'); d.className = 'city'; d.dataset.i = i; d.innerHTML = '<span></span>'; host.appendChild(d); return { d, s: d.firstChild, txt: '' }; });
  const cache = new Map(), BX = M.BOX, MX = (BX.x0 + BX.x1) / 2, MY = (BX.y0 + BX.y1) / 2;
  let state = { goal: new Map(), focus: new Set(), way: new Set(), base: new Set(), big: 1, all: true, avoid: [], on: '', cover: 0 }, key = '', cur = null, lastSc = 0, movedAt = 0, timer = 0, settle = 0;
  const fontFor = (sc) => Math.max(10.5, Math.min(17, 6.6 + sc * 0.3)), narrow = (sc) => (sc < 17 ? 0.88 : sc < 23 ? 0.94 : 1);
  function plan(scene, sc) {
    const whole = Math.abs(sc / scene.whole - 1) < 0.03, tall = scene.tall, size = scene.size, step = Math.round(Math.log(sc) / Math.log(1.2)), s = whole ? scene.whole : Math.pow(1.2, step), tiny = sc < Math.min(11.6, scene.whole * 0.94), goals = [...(tiny ? state.goal.keys() : state.base)].sort((a, b) => a - b);      // tiny: the map stands small above a sheet, only the plates are set
    const k = (tiny ? 't' : '') + (whole ? 'w' + size.w.toFixed() + 'x' + size.h.toFixed() + ':' + state.on : step) + '|' + tall.toFixed(2) + '|' + state.big + '|' + goals.join();
    if (!cache.has(k)) {
      const fs = fontFor(s) * state.big, cx = narrow(s), at = scene.seen(1), my = MY * tall;
      const bounds = whole ? { x0: MX - at.x + 3 / s, x1: MX + at.x - 3 / s, y0: my - at.z * tall + 3 / s, y1: my + at.z * tall - 3 / s } : { x0: BX.x0 - 0.4, x1: BX.x1 + 0.4, y0: (BX.y0 - 0.4) * tall, y1: (BX.y1 + 0.4) * tall };
      const avoid = whole ? state.avoid.map((r) => ({ x0: MX + (r.x0 - size.w / 2) / s, x1: MX + (r.x1 - size.w / 2) / s, y0: my + (r.y0 - size.h / 2) / s, y1: my + (r.y1 - size.h / 2) / s })) : [];
      const plate = new Set(goals); cache.set(k, { fs, cx, scale: s, whole, tiny, pos: layout({ sx: s, tall, fs, cx, plate, bounds, avoid, only: tiny ? plate : null }) });
      if (cache.size > 40) cache.delete(cache.keys().next().value);
    }
    return cache.get(k);
  }
  /* called on every drawn frame */
  function update(scene) {
    const sc = scene.scale(), W = scene.size.w, H = scene.size.h - state.cover, now = performance.now();      // H: as far down as nothing covers the map
    if (Math.abs(sc - lastSc) > 0.02) { lastSc = sc; movedAt = now; }
    // while the map is being zoomed the names keep their places; they are set anew when it comes to rest
    const moving = cur && now - movedAt < 130 && sc / cur.scale < 1.7 && sc / cur.scale > 0.75;
    if (moving) { clearTimeout(timer); timer = setTimeout(() => scene.kick(), 150); }
    const P = moving ? cur : plan(scene, sc), k = sc / P.scale;
    if (P !== cur) {
      if (cur) { host.classList.add('settle'); clearTimeout(settle); settle = setTimeout(() => host.classList.remove('settle'), 260); }
      cur = P; host.style.setProperty('--fs', P.fs.toFixed(2) + 'px');
      els.forEach((e, i) => { const p = P.pos[i], t = p.lines.join('\n'); if (t !== e.txt) { e.txt = t; e.s.innerHTML = p.lines.join('<br>'); } });
    }
    const slack = (sc > 23 ? 3 : 0.5) * 1.4;
    els.forEach((e, i) => {
      const p = scene.screenOfCity(i), on = p[0] > -4 && p[0] < W + 4 && p[1] > -4 && p[1] < H + 4, L = P.pos[i], plate = state.goal.has(i) || state.focus.has(i), own = plate || state.way.has(i);
      let see = on && (P.tiny ? plate : state.all || plate || L.hit < (own ? Math.max(2.4, slack) : slack) || sc > 30), dx = L.dx * k, dy = L.dy * k;
      if (see) {
        const big = plate ? PLATE : 1, hw = (Math.max(...L.lines.map((t) => t.length)) * P.fs * P.cx * EM * big + (plate ? 10 : 1)) / 2 + 1, hh = (L.lines.length * P.fs * big * 1.14 + (plate ? 5 : 0)) / 2 + 1;
        // a name never runs off the edge of the window while its city is in it; one that would have to move far waits outside
        const x = Math.max(hw - p[0], Math.min(W - hw - p[0], dx)), y = Math.max(hh - p[1], Math.min(H - hh - p[1], dy)), far = Math.abs(x - dx) + Math.abs(y - dy);
        const covered = !P.whole && under(p[0] + x, p[1] + y, hw, hh);
        if (!plate && !P.whole && (far > hw * 0.8 || covered)) see = false;
        else if (plate && far > 4 && Math.abs(x) < hw + 6 && Math.abs(y) < hh + 6) { const up = p[1] + -hh - 9 > hh; dx = x; dy = up ? -hh - 9 : hh + 9; }      // pushed onto its own pin: over it or under it instead
        else { dx = x; dy = y; }
      }
      if (e.d.hidden === see) e.d.hidden = !see;
      if (!see) return;
      e.d.style.transform = 'translate3d(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px,0)';
      e.s.style.transform = 'translate(-50%,-50%) translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)' + (P.cx < 1 ? ' scaleX(' + P.cx + ')' : '');
    });
  }
  /* would a name lie under a button that stands on the map? */
  const under = (x, y, hw, hh) => state.avoid.some((r) => Math.min(x + hw, r.x1) > Math.max(x - hw, r.x0) && Math.min(y + hh, r.y1) > Math.max(y - hh, r.y0));
  function set(s) {
    state = Object.assign(state, s);
    const nk = [...state.goal.keys()].join(';') + '|' + [...state.focus].join(',') + '|' + [...state.way].join(',') + '|' + [...state.base].join(',');
    if (nk === key) return; key = nk;
    els.forEach((e, i) => { e.d.classList.toggle('goal', state.goal.has(i)); e.d.classList.toggle('focus', state.focus.has(i)); });
  }
  return { update, set, clear() { set({ goal: new Map(), focus: new Set(), way: new Set(), base: new Set() }); }, big(k) { state.big = k; cache.clear(); cur = null; }, all(on) { state.all = on; }, avoid(list) { state.avoid = list; state.on = list.map((r) => [r.x0, r.y0, r.x1, r.y1].map(Math.round).join()).join(';'); }, cover(px) { state.cover = px; }, el: (i) => els[i].d, refresh() { cur = null; } };
}
