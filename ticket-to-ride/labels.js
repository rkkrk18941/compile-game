/* チケット・トゥ・ライド — the city names. They are HTML over the 3D board, so a name keeps a readable size however far
   out the map is, and stays sharp. Names are plain words without a box; only the cities the player is heading for and
   the two ends of a chosen line get a plate. When the map is small, only the names that matter are set: those plates,
   the cities on the way to them, and whatever else fits without lying on a line, a pin or another name (a little closer up
   a name may touch a line). Closer still, or with the setting "全部", every city has its name. */
import { GEO } from './scene.js?v=20261231';

const M = window.TTR_MAP;
const TWO = { 'ソルトレイクシティ': ['ソルトレイク', 'シティ'], 'オクラホマシティ': ['オクラホマ', 'シティ'], 'カンザスシティ': ['カンザス', 'シティ'], 'スーセントマリー': ['スーセント', 'マリー'], 'サンフランシスコ': ['サンフラン', 'シスコ'], 'ニューオーリンズ': ['ニュー', 'オーリンズ'] };
const POINTS = [];             // what a name should not cover: the spaces, sampled
GEO.forEach((g, r) => g.spaces.forEach((s) => { [-0.32, 0, 0.32].forEach((k) => POINTS.push([s.x + Math.cos(s.ang) * s.len * k, s.y + Math.sin(s.ang) * s.len * k])); }));

const PLATE = 1.08;            // names on a plate are a little larger
const FAR = [0, 0.15, 0.32, 0.5];   // how far from its pin a name may stand, in board units

/* where names go at `scale` px per board unit with `fs` px letters. plate: always set, all: so is the rest, must: cities on
   the way, set before the others
   → [{ dx, dy, lines, show }] */
export function layout(scale, fs, twoLines, must, plate, all, tiny, slack = 0.5) {
  const pr = 0.27, gap = 1.5 / scale, pads = 0.1;
  const items = M.cities.map((c, i) => {
    const big = plate.has(i), f = fs * (big ? PLATE : 1), it = { i, c, box: null, must: big, way: must.has(i), r: big ? 0.46 : pr };
    // a long name may stand in one line or in two, whichever finds the better place
    it.forms = (TWO[c.ja] ? (twoLines ? [TWO[c.ja]] : [[c.ja], TWO[c.ja]]) : [[c.ja]]).map((lines, k) => ({ lines, more: k * 0.5, w: (Math.max(...lines.map((t) => t.length)) * f + (big ? 11 : 2)) / scale, h: (lines.length * f * 1.18 + (big ? 5 : 0)) / scale }));
    it.w = Math.max(...it.forms.map((q) => q.w)); it.h = Math.max(...it.forms.map((q) => q.h));
    it.near = POINTS.filter((p) => Math.abs(p[0] - c.x) < it.w + 1.4 && Math.abs(p[1] - c.y) < it.h + 1.6);
    return it;
  });
  items.forEach((it) => { it.by = items.filter((o) => o !== it && Math.abs(o.c.x - it.c.x) < it.w * 1.5 + o.w * 1.5 + 1.6 && Math.abs(o.c.y - it.c.y) < it.h * 1.5 + o.h * 1.5 + 1.6); });
  const over = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  const tries = []; for (let i = 0; i < 24; i++) tries.push(i / 24 * Math.PI * 2);
  const find = (it) => {
    let best = null;
    for (const q of it.forms) for (const ex of FAR) for (const a of tries) {
      const least = ex * 2.2 + q.more; if (best && least >= best.cost) break;      // cannot get better any more
      const co = Math.cos(a), si = Math.sin(a), k = Math.min((q.w / 2 + it.r + gap) / Math.max(1e-6, Math.abs(co)), (q.h / 2 + it.r + gap) / Math.max(1e-6, Math.abs(si))) + ex;
      const x = it.c.x + co * k, y = it.c.y + si * k, b = { x0: x - q.w / 2, x1: x + q.w / 2, y0: y - q.h / 2, y1: y + q.h / 2 };
      let hit = 0, clash = 0;
      for (const p of it.near) { const dx = Math.max(b.x0 - p[0], 0, p[0] - b.x1), dy = Math.max(b.y0 - p[1], 0, p[1] - b.y1); if (dx === 0 && dy === 0) hit += 1; else if (dx < pads && dy < pads) hit += 0.4; }
      for (const o of it.by) {
        const px = Math.max(b.x0 - o.c.x, 0, o.c.x - b.x1), py = Math.max(b.y0 - o.c.y, 0, o.c.y - b.y1); if (px < o.r && py < o.r) clash += 1;
        if (o.box) clash += over(b, o.box) / (q.w * q.h) * 5 + (over({ x0: b.x0 - 0.1, x1: b.x1 + 0.1, y0: b.y0 - 0.06, y1: b.y1 + 0.06 }, o.box) > 0 ? 0.12 : 0);
      }
      const out = b.x0 < M.BOX.x0 - 0.4 || b.x1 > M.BOX.x1 + 0.4 || b.y0 < M.BOX.y0 + 0.2 || b.y1 > M.BOX.y1 - 0.2;
      const cost = hit + least + clash * 8 + (out ? 6 : 0) + (Math.abs(si) > 0.3 && Math.abs(co) > 0.3 ? 0.15 : 0);
      if (!best || cost < best.cost - 1e-9) best = { cost, x, y, b, hit, clash, lines: q.lines };
    }
    return best;
  };
  const place = (it, p) => { it.box = p.b; it.x = p.x; it.y = p.y; it.lines = p.lines; it.show = true; };
  const first = items.filter((it) => it.must || all).sort((a, b) => b.near.length * b.w - a.near.length * a.w);
  first.forEach((it) => place(it, find(it))); for (let k = 0; k < 2; k++) first.forEach((it) => { it.box = null; place(it, find(it)); });
  // the rest where there is room: the cities on the way first (they may touch a line), then the easy ones
  if (!tiny) items.filter((it) => !it.show).sort((a, b) => (b.way - a.way) || a.near.length * a.w - b.near.length * b.w).forEach((it) => { const p = find(it); if (p.hit < (it.way ? Math.max(1.6, slack) : slack) && p.clash < 0.1) place(it, p); });
  return items.map((it) => ({ dx: it.show ? (it.x - it.c.x) * scale : 0, dy: it.show ? (it.y - it.c.y) * scale : 0, lines: it.lines || [it.c.ja], show: !!it.show }));
}

export function createLabels(host) {
  const els = M.cities.map((c, i) => { const d = document.createElement('div'); d.className = 'city'; d.dataset.i = i; d.innerHTML = '<span></span>'; host.appendChild(d); return { d, s: d.firstChild, txt: '' }; });
  const cache = new Map();
  let state = { goal: new Map(), focus: new Set(), way: new Set(), big: 1, all: false, avoid: [] }, key = '', cur = null;
  const fontFor = (sc) => Math.max(12, Math.min(17, 9 + sc * 0.225));
  function plan(sc) {
    const step = Math.round(Math.log(sc) / Math.log(1.13)), s = Math.pow(1.13, step), all = state.all || s > 30, k = step + ':' + state.big + ':' + (all ? 'all' : [...state.way].join()) + ':' + [...state.goal.keys()].join() + ':' + [...state.focus].join();
    if (!cache.has(k)) { const fs = fontFor(s) * state.big, plate = new Set([...state.goal.keys(), ...state.focus]); cache.set(k, { fs, scale: s, pos: layout(s, fs, s < 34, s < 10.5 ? new Set() : state.way, plate, all, s < 10.5, s > 23 ? 3 : 0.5) }); if (cache.size > 40) cache.delete(cache.keys().next().value); }
    return cache.get(k);
  }
  /* called on every drawn frame */
  function update(scene) {
    const sc = scene.scale(), P = plan(sc), size = scene.size, k = sc / P.scale;
    if (P !== cur) {
      cur = P; host.style.setProperty('--fs', P.fs.toFixed(2) + 'px');
      els.forEach((e, i) => { const p = P.pos[i], t = p.lines.join('\n'); if (t !== e.txt) { e.txt = t; e.s.innerHTML = p.lines.join('<br>'); } });
    }
    const shown = [], pushed = [];
    els.forEach((e, i) => {
      const p = scene.screenOfCity(i), on = p[0] > -4 && p[0] < size.w + 4 && p[1] > -4 && p[1] < size.h + 4, L = P.pos[i];
      const plate = state.goal.has(i) || state.focus.has(i), own = plate || state.way.has(i), see = on && L.show;
      if (e.d.hidden === see) e.d.hidden = !see;
      if (e.d.hidden) return;
      e.d.style.transform = 'translate3d(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px,0)';
      const big = plate ? PLATE : 1, hw = (Math.max(...L.lines.map((t) => t.length)) * P.fs * big + (plate ? 11 : 2)) / 2 + 2, hh = (L.lines.length * P.fs * big * 1.16) / 2 + 3;
      const o = { e, i, p, hw, hh, own, dx: L.dx * k, dy: L.dy * k };
      // a name never runs off the edge of the window while its city is in it
      o.fx = p[0] > 0 && p[0] < size.w ? (x) => Math.max(hw - p[0], Math.min(size.w - hw - p[0], x)) : (x) => x;
      o.fy = p[1] > 0 && p[1] < size.h ? (y) => Math.max(hh - p[1], Math.min(size.h - hh - p[1], y)) : (y) => y;
      const x = o.fx(o.dx), y = o.fy(o.dy), far = Math.abs(x - o.dx) + Math.abs(y - o.dy);
      if (far > 5 || (state.avoid.length && under(p[0] + x, p[1] + y, hw, hh) > 0)) { if (!own && !state.all) { e.d.hidden = true; return; } pushed.push(o); } else { o.dx = x; o.dy = y; put(o); shown.push(o); }
    });
    // the ones the edge pushes away look for a free side of their pin; when there is none, a name that is not needed goes
    pushed.sort((a, b) => b.own - a.own).forEach((o) => {
      const { hw, hh, p } = o; let best = null;
      [[o.dx, o.dy, 0], [0, -hh - 9, 1], [0, hh + 9, 1], [-hw - 9, 0, 2], [hw + 9, 0, 2]].forEach(([x0, y0, c0]) => {
        const x = o.fx(x0), y = o.fy(y0); let c = c0 + (Math.abs(x) < hw + 5 && Math.abs(y) < hh + 5 ? 12 : 0);      // on top of its own pin
        shown.forEach((q) => { const w = Math.min(p[0] + x + hw, q.p[0] + q.dx + q.hw) - Math.max(p[0] + x - hw, q.p[0] + q.dx - q.hw), h = Math.min(p[1] + y + hh, q.p[1] + q.dy + q.hh) - Math.max(p[1] + y - hh, q.p[1] + q.dy - q.hh); if (w > 0 && h > 0) c += w * h / (4 * hw * hh) * 60; });
        c += under(p[0] + x, p[1] + y, hw, hh) * 60;
        if (!best || c < best.c) best = { x, y, c };
      });
      if (!o.own && best.c > 11) { o.e.d.hidden = true; return; }
      o.dx = best.x; o.dy = best.y; put(o); shown.push(o);
    });
  }
  /* how much of a name would lie under a button that stands on the map */
  const under = (x, y, hw, hh) => state.avoid.reduce((s, r) => { const w = Math.min(x + hw, r.x1) - Math.max(x - hw, r.x0), h = Math.min(y + hh, r.y1) - Math.max(y - hh, r.y0); return s + (w > 0 && h > 0 ? w * h / (4 * hw * hh) : 0); }, 0);
  const put = (o) => { o.e.s.style.transform = 'translate(-50%,-50%) translate(' + o.dx.toFixed(1) + 'px,' + o.dy.toFixed(1) + 'px)'; };
  function set(s) {
    state = Object.assign(state, s);
    const nk = [...state.goal.keys()].join(';') + '|' + [...state.focus].join(',') + '|' + [...state.way].join(',');
    if (nk === key) return; key = nk;
    els.forEach((e, i) => { e.d.classList.toggle('goal', state.goal.has(i)); e.d.classList.toggle('focus', state.focus.has(i)); });
  }
  return { update, set, clear() { set({ goal: new Map(), focus: new Set(), way: new Set() }); }, big(k) { state.big = k; cache.clear(); cur = null; }, all(on) { state.all = on; cur = null; }, avoid(list) { state.avoid = list; }, el: (i) => els[i].d, refresh() { cur = null; } };
}
