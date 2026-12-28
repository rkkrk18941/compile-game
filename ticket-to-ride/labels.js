/* チケット・トゥ・ライド — the city names. They are HTML over the 3D board, so a name keeps a readable size however far
   out the map is, and stays sharp. For each scale the names are placed around their pins where they hide the fewest
   route spaces, pins and other names; when the whole map is on a phone, names that would cover the lines are set
   small and without a plate (cities the player is heading for always get the plate). */
import { GEO } from './scene.js?v=20261230';

const M = window.TTR_MAP;
const TWO = { 'ソルトレイクシティ': ['ソルトレイク', 'シティ'], 'オクラホマシティ': ['オクラホマ', 'シティ'], 'カンザスシティ': ['カンザス', 'シティ'], 'スーセントマリー': ['スーセント', 'マリー'], 'サンフランシスコ': ['サンフラン', 'シスコ'], 'ニューオーリンズ': ['ニュー', 'オーリンズ'] };
const POINTS = [];             // what a name should not cover: the spaces, sampled
GEO.forEach((g, r) => g.spaces.forEach((s) => { [-0.32, 0, 0.32].forEach((k) => POINTS.push([s.x + Math.cos(s.ang) * s.len * k, s.y + Math.sin(s.ang) * s.len * k])); }));

/* where the name of every city goes at `scale` px per board unit with `fs` px letters → [{ dx, dy, lines, w, h, hit }] */
export function layout(scale, fs, twoLines, small, loud) {
  const pr = 0.33, gap = 1.5 / scale;
  const items = M.cities.map((c) => {
    const lines = twoLines && TWO[c.ja] ? TWO[c.ja] : [c.ja], it = { c, lines, box: null, cost: 0, quiet: false };
    it.fit = (f, px, py) => {
      it.w = (Math.max(...lines.map((t) => t.length)) * f * 1.01 + px) / scale; it.h = (lines.length * f * 1.16 + py) / scale;
      it.near = POINTS.filter((p) => Math.abs(p[0] - c.x) < it.w + 1.2 && Math.abs(p[1] - c.y) < it.h + 1.4);
    };
    it.fit(fs, 8, 3); return it;
  });
  const pads = 0.17;
  const over = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const tries = [];
  for (let i = 0; i < 24; i++) tries.push(i / 24 * Math.PI * 2);
  const place = (it, final) => {
    let best = null;
    for (const a of tries) for (const ex of [0, 0.22]) {
      const co = Math.cos(a), si = Math.sin(a);
      const k = Math.min((it.w / 2 + pr + gap) / Math.max(1e-6, Math.abs(co)), (it.h / 2 + pr + gap) / Math.max(1e-6, Math.abs(si))) + ex;
      const x = it.c.x + co * k, y = it.c.y + si * k, b = { x0: x - it.w / 2, x1: x + it.w / 2, y0: y - it.h / 2, y1: y + it.h / 2 };
      let hit = 0;
      for (const p of it.near) { const dx = Math.max(b.x0 - p[0], 0, p[0] - b.x1), dy = Math.max(b.y0 - p[1], 0, p[1] - b.y1); if (dx === 0 && dy === 0) hit += 1; else if (dx < pads && dy < pads) hit += 0.45; }
      let cost = hit * 1.0 + ex * 1.2, clash = 0;
      for (const o of items) {
        if (o === it) continue;
        const px = Math.max(b.x0 - o.c.x, 0, o.c.x - b.x1), py = Math.max(b.y0 - o.c.y, 0, o.c.y - b.y1);
        if (px < pr && py < pr) { cost += 9; clash += 1; }
        if (o.box) { const ov = over(b, o.box) / (it.w * it.h); clash += ov * 5; cost += ov * 40 + (over({ x0: b.x0 - 0.06, x1: b.x1 + 0.06, y0: b.y0 - 0.06, y1: b.y1 + 0.06 }, o.box) > 0 ? 0.6 : 0); }
      }
      if (b.x0 < M.BOX.x0 + 0.45 || b.x1 > M.BOX.x1 - 0.45 || b.y0 < M.BOX.y0 + 0.45 || b.y1 > M.BOX.y1 - 0.45) cost += 6;
      cost += Math.abs(si) > 0.3 && Math.abs(co) > 0.3 ? 0.15 : 0;
      if (!best || cost < best.cost - 1e-9) best = { cost, x, y, b, hit, clash };
    }
    it.box = best.b; it.x = best.x; it.y = best.y; it.cost = best.cost; it.hit = best.hit; it.clash = best.clash;
  };
  const order = items.slice().sort((a, b) => b.near.length * b.w - a.near.length * a.w);
  const settle = () => { for (let k = 0; k < 2; k++) order.forEach((it) => { it.box = null; place(it); }); };
  order.forEach((it) => place(it)); settle();
  if (small) { items.forEach((it, i) => { if (it.hit >= 1.6 && !loud.has(i)) { it.quiet = true; it.fit(small, 1, 0); } }); settle(); }
  return items.map((it) => ({ dx: (it.x - it.c.x) * scale, dy: (it.y - it.c.y) * scale, lines: it.lines, cost: it.cost, hit: it.hit, clash: it.clash, quiet: it.quiet }));
}

export function createLabels(host) {
  const els = M.cities.map((c, i) => { const d = document.createElement('div'); d.className = 'city'; d.dataset.i = i; d.innerHTML = '<span></span>'; host.appendChild(d); return { d, s: d.firstChild, txt: '' }; });
  const cache = new Map();
  let state = { goal: new Map(), focus: new Set(), big: 1 }, key = '', cur = null;
  const fontFor = (sc) => Math.max(9.5, Math.min(18, 5.2 + sc * 0.285));
  function plan(sc) {
    const step = Math.round(Math.log(sc) / Math.log(1.13)), k = step + ':' + state.big + (Math.pow(1.13, step) < 18.6 ? ':' + [...state.goal.keys()].sort().join() : '');
    if (!cache.has(k)) { const s = Math.pow(1.13, step), fs = fontFor(s) * state.big; cache.set(k, { fs, scale: s, pos: layout(s, fs, s < 34, s < 18.6 ? Math.max(8.4, fs * 0.88) : 0, state.goal) }); if (cache.size > 40) cache.delete(cache.keys().next().value); }
    return cache.get(k);
  }
  /* called on every drawn frame */
  function update(scene) {
    const sc = scene.scale(), P = plan(sc), size = scene.size, k = sc / P.scale;
    const low = sc < 17.5;
    if (P !== cur) {
      cur = P; host.style.setProperty('--fs', P.fs.toFixed(2) + 'px');
      els.forEach((e, i) => { const p = P.pos[i], t = p.lines.join('\n'); if (t !== e.txt) { e.txt = t; e.s.innerHTML = p.lines.join('<br>'); } });
    }
    const shown = [], pushed = [];
    els.forEach((e, i) => {
      const p = scene.screenOfCity(i), on = p[0] > -40 && p[0] < size.w + 40 && p[1] > -30 && p[1] < size.h + 30, L = P.pos[i];
      const own = state.goal.has(i) || state.focus.has(i), quiet = L.quiet && !own, keep = !low || own || (sc > 10.5 && (!quiet || sc > 14 || L.clash < 0.5));
      if (e.q !== quiet) { e.q = quiet; e.d.classList.toggle('quiet', quiet); }
      if (e.d.hidden !== !(on && keep)) e.d.hidden = !(on && keep);
      if (e.d.hidden) return;
      e.d.style.transform = 'translate3d(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px,0)';
      const big = state.focus.has(i) ? 1.12 : 1, hw = (Math.max(...L.lines.map((t) => t.length)) * P.fs * big + 8) / 2 + 2, hh = (L.lines.length * P.fs * big * 1.16) / 2 + 3;
      const o = { e, i, p, hw, hh, own, dx: L.dx * k, dy: L.dy * k };
      // a name never runs off the edge of the window while its city is in it
      o.fx = p[0] > 0 && p[0] < size.w ? (x) => Math.max(hw - p[0], Math.min(size.w - hw - p[0], x)) : (x) => x;
      o.fy = p[1] > 0 && p[1] < size.h ? (y) => Math.max(hh - p[1], Math.min(size.h - hh - p[1], y)) : (y) => y;
      const x = o.fx(o.dx), y = o.fy(o.dy), far = Math.abs(x - o.dx) + Math.abs(y - o.dy);
      if (far > 5) { o.far = far; pushed.push(o); } else { o.dx = x; o.dy = y; put(o); shown.push(o); }
    });
    // the ones the edge pushes away look for a free side of their pin; when there is none, a name that is not needed goes
    pushed.sort((a, b) => b.own - a.own).forEach((o) => {
      const { hw, hh, p } = o; let best = null;
      [[o.dx, o.dy, 0], [0, -hh - 9, 1], [0, hh + 9, 1], [-hw - 9, 0, 2], [hw + 9, 0, 2]].forEach(([x0, y0, c0]) => {
        const x = o.fx(x0), y = o.fy(y0); let c = c0 + (Math.abs(x) < hw + 5 && Math.abs(y) < hh + 5 ? 12 : 0);      // on top of its own pin
        shown.forEach((q) => { const w = Math.min(p[0] + x + hw, q.p[0] + q.dx + q.hw) - Math.max(p[0] + x - hw, q.p[0] + q.dx - q.hw), h = Math.min(p[1] + y + hh, q.p[1] + q.dy + q.hh) - Math.max(p[1] + y - hh, q.p[1] + q.dy - q.hh); if (w > 0 && h > 0) c += w * h / (4 * hw * hh) * 60; });
        if (!best || c < best.c) best = { x, y, c };
      });
      if (!o.own && best.c > 11) { o.e.d.hidden = true; return; }
      o.dx = best.x; o.dy = best.y; put(o); shown.push(o);
    });
  }
  const put = (o) => { o.e.s.style.transform = 'translate(-50%,-50%) translate(' + o.dx.toFixed(1) + 'px,' + o.dy.toFixed(1) + 'px)'; };
  function set(s) {
    state = Object.assign(state, s);
    const nk = [...state.goal.entries()].join(';') + '|' + [...state.focus].join(',');
    if (nk === key) return; key = nk;
    els.forEach((e, i) => { e.d.classList.toggle('goal', state.goal.has(i)); e.d.classList.toggle('focus', state.focus.has(i)); });
  }
  return { update, set, clear() { set({ goal: new Map(), focus: new Set() }); }, big(k) { state.big = k; cache.clear(); cur = null; }, el: (i) => els[i].d, refresh() { cur = null; } };
}
