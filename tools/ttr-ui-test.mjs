// チケット・トゥ・ライド: the things the interface tells the player must be true. No browser required.
//   node tools/ttr-ui-test.mjs [games]
// Plays CPU games and, every few turns, checks what ticket-to-ride/plan.js would show the player on turn against the rules
// engine: finished / lost / still possible tickets, the way the guide draws, the list of lines that can be laid and its
// prices, the hint and its reason, and the order in which the engine rides a ticket or the longest line.
// (What taps do is checked in a real browser: tools/ttr-browser-check.mjs.)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const M = require('../ticket-to-ride/map.js'), E = require('../ticket-to-ride/engine.js'), AI = require('../ticket-to-ride/ai.js'), P = require('../ticket-to-ride/plan.js');
const games = Number(process.argv[2] || 80);
let checks = 0, bad = 0; const why = {};
const check = (ok, what, info) => { checks++; if (!ok) { bad++; if (bad < 12) console.log('FAIL ' + what, info == null ? '' : JSON.stringify(info)); } };
/* a list of { r, rev } that leads from a to b without a gap */
function rides(hops, a, b) { let at = a; for (const h of hops) { const R = M.routes[h.r]; if ((h.rev ? R.b : R.a) !== at) return false; at = h.rev ? R.a : R.b; } return b == null || at === b; }
const start = (hops) => { const R = M.routes[hops[0].r]; return hops[0].rev ? R.b : R.a; };

for (let g = 0; g < games; g++) {
  const n = 2 + g % 4, s = E.newGame({ n, seed: g + 1, trains: g % 5 === 4 ? 30 : 45 });
  for (let p = 0; p < n; p++) {
    const v = E.viewFor(s, p), some = v.offer.slice(0, 2), T = P.together(v, some);
    check(some.every((t) => E.connected(T.lay, M.tickets[t].a, M.tickets[t].b)) && T.trains === T.lay.reduce((x, r) => x + M.routes[r].len, 0), 'the way shown while choosing tickets joins them', { g, p });
    E.apply(s, Object.assign({ p }, AI.choose(v, 3, E.mulberry32(p + 1))));
  }
  for (let i = 1; s.phase === 'play' && i < 1200; i++) {
    const p = s.turn, v = E.viewFor(s, p), own = v.pl[p].routes;
    if (i % 5 === 0 && !s.step) {
      for (const t of v.tix) {
        const T = M.tickets[t], w = P.ticket(v, t), done = E.connected(own, T.a, T.b);
        check(w.done === done, 'a ticket is marked done exactly when it is', { g, t });
        if (done) check(rides(P.ownWay(own, T.a, T.b), T.a, T.b), 'the train rides a finished ticket from end to end', { g, t });
        else if (!w.lost) { check(E.connected(own.concat(w.lay), T.a, T.b), 'the way shown for a ticket joins its cities', { g, t }); check(w.lay.every((r) => { const b = E.laneBlock({ owner: v.owner, n: v.n, pl: v.pl }, p, r); return !b || b === 'trains'; }), 'the way shown uses only free lines', { g, t }); check(rides(w.hops, T.a, T.b), 'the way shown has no gap', { g, t }); }
        else check(!E.connected(M.routes.map((R, r) => r).filter((r) => own.includes(r) || P.open(v, r)), T.a, T.b), 'a ticket is marked lost only when nothing can join it', { g, t });
      }
      const list = P.options(v), legal = new Set(E.legalActions(s).filter((a) => a.t === 'claim').map((a) => a.r));
      check(list.length === legal.size && list.every((o) => legal.has(o.r)), 'the list has every line that can be laid and no other', { g, i });
      for (const o of list) { const pay = E.payments(v.hand, M.routes[o.r])[0], c = E.clone(s), r = E.apply(c, { p, t: 'claim', r: o.r, c: pay.c, k: pay.k }); check(r.ok && c.pl[p].pts - v.pl[p].pts === o.pts, 'a listed line can be laid for the points shown', { g, r: o.r }); check(o.gain.every((t) => E.connected(own.concat([o.r]), M.tickets[t].a, M.tickets[t].b)), 'チケット達成 is shown only when it is true', { g, r: o.r }); }
      const h = P.hint(v), r = h && E.apply(E.clone(s), Object.assign({ p }, h.a)); check(!!r && r.ok, 'a hint is a legal move', h && h.a); if (h) { why[h.why.k] = (why[h.why.k] || 0) + 1; if (h.why.k === 'done') check(h.why.t.every((t) => E.connected(own.concat([h.a.r]), M.tickets[t].a, M.tickets[t].b)), 'a hint that promises a ticket keeps it', h); if (h.why.k === 'card') check(v.hand[h.why.c] < M.routes[h.why.r].len && h.why.miss === M.routes[h.why.r].len - v.hand[h.why.c], 'a hint counts the missing cards right', h); if (h.why.k === 'way' || h.why.k === 'detour') check(v.tix.includes(h.why.t) && !E.connected(own, M.tickets[h.why.t].a, M.tickets[h.why.t].b), 'a hint names an unfinished ticket', h); }
      for (let q = 0; q < n; q++) { const L = E.longestPath(v.pl[q].routes), hops = P.trailHops(L.path); check(!hops.length || (rides(hops, start(hops)) && new Set(L.path).size === L.path.length && L.path.reduce((x, r2) => x + M.routes[r2].len, 0) === L.len), 'the longest line is ridden in one go', { g, q }); }
    }
    const a = AI.choose(v, 1 + (g + p) % 3, E.mulberry32(g * 1000 + i)); if (!E.apply(s, Object.assign({ p }, a)).ok) E.apply(s, Object.assign({ p }, E.legalActions(s)[0]));
  }
  check(s.phase === 'over', 'every game ends', { g });
}
console.log((bad ? bad + ' FAILED of ' : 'all ') + checks + ' checks' + (bad ? '' : ' passed') + '   hints: ' + Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, c]) => k + ' ' + c).join(', '));
process.exit(bad ? 1 : 0);
