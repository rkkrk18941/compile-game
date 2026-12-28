/* チケット・トゥ・ライド — the guide: how far each ticket is from done, which line is the short way, what a good move
   would be and why. It looks only at what the player can see. Plain script (window.TTR_PLAN) and node module; needs
   map.js, engine.js and ai.js. */
(function (root, factory) {
  var node = typeof module === 'object' && module.exports;
  var M = root && root.TTR_MAP ? root.TTR_MAP : (node ? require('./map.js') : null);
  var E = root && root.TTR_ENG ? root.TTR_ENG : (node ? require('./engine.js') : null);
  var AI = root && root.TTR_AI ? root.TTR_AI : (node ? require('./ai.js') : null);
  var api = factory(M, E, AI);
  if (node) module.exports = api;
  if (root) root.TTR_PLAN = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this, function (M, E, AI) {
  'use strict';
  var ROUTES = M.routes, TICKETS = M.tickets, NC = M.cities.length, LOCO = 8, GRAY = 9;

  function open(v, r) {
    var R = ROUTES[r];
    if (v.owner[r] >= 0) return false;
    if (R.twin >= 0) { var o = v.owner[R.twin]; if (o === v.me || (o >= 0 && v.n <= 3)) return false; }
    return true;
  }
  /* cards still missing for a lane with this hand (locomotives counted once per call, not shared) */
  function lacking(hand, R) {
    var best = 0;
    if (R.col === GRAY) { for (var c = 0; c < 8; c++) best = Math.max(best, hand[c]); } else best = hand[R.col];
    return Math.max(0, R.len - best - hand[LOCO]);
  }
  /* the short way for one ticket → { done, lost, lay: [lanes to lay], own: [own lanes on the way], trains, hops } */
  function ticket(v, t, handOpt) {
    var T = TICKETS[t], me = v.me, mine = v.pl[me].routes, hand = handOpt || v.hand || [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var res = { t: t, a: T.a, b: T.b, pts: T.pts, done: false, lost: false, lay: [], own: [], trains: 0, hops: [], short: false };
    var d = new Array(NC).fill(Infinity), via = new Array(NC).fill(-1), seen = new Array(NC).fill(false);
    d[T.a] = 0;
    for (;;) {
      var u = -1;
      for (var i = 0; i < NC; i++) if (!seen[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
      if (u < 0 || u === T.b) break;
      seen[u] = true;
      M.byCity[u].forEach(function (r) {
        var R = ROUTES[r], x = R.a === u ? R.b : R.a, w;
        if (v.owner[r] === me) w = 0.001;
        else if (open(v, r)) w = R.len + lacking(hand, R) * 0.12 + 0.05;
        else return;
        if (d[u] + w < d[x] - 1e-9) { d[x] = d[u] + w; via[x] = r; }
      });
    }
    if (d[T.b] === Infinity) { res.lost = !E.connected(mine, T.a, T.b); res.done = !res.lost; return res; }
    var x = T.b;
    while (x !== T.a) {
      var r = via[x], R = ROUTES[r];
      res.hops.unshift({ r: r, rev: R.a === x });
      if (v.owner[r] === me) res.own.unshift(r); else { res.lay.unshift(r); res.trains += R.len; }
      x = R.a === x ? R.b : R.a;
    }
    res.done = res.lay.length === 0;
    res.short = res.trains > v.pl[me].trains;
    return res;
  }
  /* the way through one's own lines between two cities (for the engine that rides a finished ticket) */
  function ownWay(routesOwned, a, b) {
    var adj = {}, via = {}, q = [a]; via[a] = -1;
    routesOwned.forEach(function (r) { var R = ROUTES[r]; (adj[R.a] = adj[R.a] || []).push(r); (adj[R.b] = adj[R.b] || []).push(r); });
    while (q.length) { var u = q.shift(); if (u === b) break; (adj[u] || []).forEach(function (r) { var R = ROUTES[r], x = R.a === u ? R.b : R.a; if (via[x] == null) { via[x] = r; q.push(x); } }); }
    if (via[b] == null) return [];
    var out = [], x = b;
    while (x !== a) { var r = via[x], R = ROUTES[r]; out.unshift({ r: r, rev: R.a === x }); x = R.a === x ? R.b : R.a; }
    return out;
  }
  /* a trail's routes in riding order → hops */
  function trailHops(path) {
    if (!path.length) return [];
    var R0 = ROUTES[path[0]], start = R0.a;
    if (path.length > 1) { var R1 = ROUTES[path[1]]; if (R0.a === R1.a || R0.a === R1.b) start = R0.b; if ((R0.b === R1.a || R0.b === R1.b) && (R0.a === R1.a || R0.a === R1.b)) { start = walk(R0.a) ? R0.a : R0.b; } }
    function walk(s) { var at = s; for (var i = 0; i < path.length; i++) { var R = ROUTES[path[i]]; if (R.a === at) at = R.b; else if (R.b === at) at = R.a; else return false; } return true; }
    if (!walk(start)) start = start === R0.a ? R0.b : R0.a;
    var at = start;
    return path.map(function (r) { var R = ROUTES[r], rev = R.b === at; at = rev ? R.a : R.b; return { r: r, rev: rev }; });
  }
  /* one lane for every pair of cities to join: where two lanes lie side by side, the colour that is nearest to being
     paid once the other lines are counted, so the plan does not ask for one colour over and over */
  function lanesFor(v, ps, pairs) {
    var hand = (v.hand || [0, 0, 0, 0, 0, 0, 0, 0, 0]).slice(), need = [0, 0, 0, 0, 0, 0, 0, 0], out = [];
    var list = pairs.map(function (pi) { return { pi: pi, open: ps[pi].open, len: AI.PAIRS[pi].len }; });
    list.sort(function (a, b) { return a.open.length - b.open.length || b.len - a.len; });
    list.forEach(function (it) {
      var best = null;
      it.open.forEach(function (r) { var c = ROUTES[r].col, k = c === GRAY ? 0 : Math.max(0, need[c] + it.len - hand[c]) + need[c] * 0.2; if (!best || k < best.k - 1e-9) best = { r: r, k: k, c: c }; });
      if (!best) return;
      if (best.c !== GRAY) need[best.c] += it.len;
      out.push(best.r);
    });
    return out;
  }
  /* the lanes worth laying for all unfinished tickets together */
  function overall(v) {
    if (!v.hand) return { lay: [], trains: 0 };
    var ps = AI.pairState(v, v.me), pl = AI.plan(v, v.me, ps, v.tix), lay = lanesFor(v, ps, pl.pairs), trains = 0;
    lay.forEach(function (r) { trains += ROUTES[r].len; });
    return { lay: lay, trains: trains, fail: pl.fail };
  }
  function together(v, tix) {          // trains needed for a set of tickets at once (choosing tickets)
    var ps = AI.pairState(v, v.me), pl = AI.plan(v, v.me, ps, v.tix.concat(tix)), n = 0, lay = lanesFor(v, ps, pl.pairs);
    lay.forEach(function (r) { n += ROUTES[r].len; });
    return { trains: n, lay: lay, fail: pl.fail };
  }
  /* what claiming lane r would do for the tickets in hand */
  function claimGain(v, r) {
    var own = v.pl[v.me].routes, after = own.concat([r]);
    return v.tix.filter(function (t) { var T = TICKETS[t]; return !E.connected(own, T.a, T.b) && E.connected(after, T.a, T.b); });
  }

  /* ---------------------------------------------------------------- a suggestion, with its reason */
  /* the strong player may plan another way than the shortest one the guide shows: longer lines score more */
  function strongPlan(v) {
    var ps = AI.pairState(v, v.me), pl = AI.plan(v, v.me, ps, v.tix, { K: AI.growBase() });
    return lanesFor(v, ps, pl.pairs);
  }
  function hint(v, rng) {
    var a = AI.choose(v, 3, rng || E.mulberry32(7), { params: AI.growBase() });
    if (!a) return null;
    var why = { k: 'plain' }, all = overall(v).lay, own = v.pl[v.me].routes, names = v.tix.filter(function (t) { return !E.connected(own, TICKETS[t].a, TICKETS[t].b); });
    if (a.t === 'claim') {
      var gain = claimGain(v, a.r), pi = AI.pairOf[a.r], has = function (r) { return AI.pairOf[r] === pi; };
      // the ticket this line brings nearer: on its short way, or on the way through everything that is planned
      var nearer = names.filter(function (t) { return ticket(v, t).lay.some(has); }), through = function (lay) { return names.filter(function (t) { return ownWay(own.concat(lay), TICKETS[t].a, TICKETS[t].b).some(function (h) { return has(h.r); }); }); };
      if (gain.length) why = { k: 'done', t: gain };
      else if (v.endIn > 0) why = { k: 'points', pts: E.SCORE[ROUTES[a.r].len], last: true };
      else if (nearer.length) why = { k: 'way', t: nearer[0] };
      else if (all.some(has) && (nearer = through(all)).length) why = { k: 'way', t: nearer[0] };
      else if ((nearer = through(strongPlan(v))).length) why = { k: 'detour', t: nearer[0], pts: E.SCORE[ROUTES[a.r].len] };
      else why = { k: 'points', pts: E.SCORE[ROUTES[a.r].len], last: false };
    } else if (a.t === 'card') {
      if (a.i === 5) why = { k: 'deck' };
      else if (v.face[a.i] === LOCO) why = { k: 'loco' };
      else {
        var c = v.face[a.i], pick = function (lay) {
          var best = null;
          lay.forEach(function (r) { var R = ROUTES[r]; if (R.col !== c && R.col !== GRAY) return; var miss = R.len - v.hand[c]; if (miss <= 0) return; if (R.col === GRAY) miss += 0.5; if (!best || miss < best.m) best = { r: r, m: miss }; });
          return best;
        }, best = pick(all) || pick(strongPlan(v));
        why = best ? { k: 'card', c: c, r: best.r, miss: Math.floor(best.m) } : { k: 'any', c: c };
      }
    } else if (a.t === 'tickets') why = { k: 'tickets' };
    else if (a.t === 'keep') why = { k: 'keep' };
    return { a: a, why: why };
  }

  /* lanes that can be claimed now, the most useful first */
  function options(v) {
    var out = [], all = overall(v), planPairs = {};
    all.lay.forEach(function (r) { planPairs[AI.pairOf[r]] = true; });
    ROUTES.forEach(function (R, r) {
      if (E.laneBlock({ owner: v.owner, n: v.n, pl: v.pl }, v.me, r)) return;
      var pays = E.payments(v.hand, R);
      if (!pays.length) return;
      var gain = claimGain(v, r), planned = !!planPairs[AI.pairOf[r]];
      out.push({ r: r, gain: gain, plan: planned, pts: E.SCORE[R.len], k: pays[0].k, s: gain.length * 100 + (planned ? 40 : 0) + E.SCORE[R.len] - pays[0].k * 0.5 });
    });
    return out.sort(function (a, b) { return b.s - a.s; });
  }

  return { ticket: ticket, ownWay: ownWay, trailHops: trailHops, overall: overall, together: together, claimGain: claimGain, hint: hint, strongPlan: strongPlan, options: options, lacking: lacking, open: open };
});
