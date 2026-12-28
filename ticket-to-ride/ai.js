/* チケット・トゥ・ライド — the CPU. Plain script (window.TTR_AI) for the page and the CPU worker; needs map.js and
   engine.js. It sees only what its own player may see (engine.viewFor), never the hidden cards or tickets.

   Every turn it plans: the cheapest set of routes that joins the cities of its unfinished tickets (a greedy
   Steiner forest over the free and own routes, a few ticket orders tried; "cheap" counts trains, turns and the
   points the lines themselves bring), then
     - claims a planned route when the cards are there, sooner when the route is hard to replace or long;
     - otherwise draws the colours the plan still lacks (a face-up locomotive when nothing useful shows);
     - with its tickets done and trains to spare it draws new tickets and keeps those its network reaches cheaply;
     - near the end it spends what is left on the routes that score most.
   How much each of these weighs is a table of numbers, tuned by playing hundreds of thousands of games
   (tools/ttr-tune.mjs).
   Levels: 1 やさしい (plans badly, wastes draws), 2 ふつう, 3 つよい, 4 最強 (the tuned weights, and it plays its best few
   moves out to the end of the game, dealing the hidden cards at random, before it decides).
   Styles are the companions' habits: changes of the weights that show at the table without making anybody much
   stronger or weaker.
   choose(view, level, rng, opt) returns an action for engine.apply (without p); opt: a style name or
   { style, params, ms, n }. */
(function (root, factory) {
  var M = root && root.TTR_MAP ? root.TTR_MAP : (typeof require === 'function' ? require('./map.js') : null);
  var E = root && root.TTR_ENG ? root.TTR_ENG : (typeof require === 'function' ? require('./engine.js') : null);
  var api = factory(M, E);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TTR_AI = api;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this, function (M, E) {
  'use strict';

  var LOCO = 8, GRAY = 9, DECK = 5, NC = M.cities.length;
  var ROUTES = M.routes, TICKETS = M.tickets, SCORE = M.SCORE;

  /* city pairs: one entry per pair with its lanes */
  var PAIRS = [], pairOf = [];
  (function () {
    var at = {};
    ROUTES.forEach(function (r) {
      var key = r.a + '-' + r.b;
      if (at[key] == null) { at[key] = PAIRS.length; PAIRS.push({ i: PAIRS.length, a: r.a, b: r.b, len: r.len, lanes: [] }); }
      PAIRS[at[key]].lanes.push(r.i);
      pairOf[r.i] = at[key];
    });
  })();
  var NP = PAIRS.length, adjP = M.cities.map(function () { return []; }), adjC = M.cities.map(function () { return []; });
  PAIRS.forEach(function (p) { adjP[p.a].push(p.i); adjC[p.a].push(p.b); adjP[p.b].push(p.i); adjC[p.b].push(p.a); });

  /* ------------------------------------------------------------------ the weights */
  var BASE = {
    turn: 0, pts: 0,                                     // plan: a route costs its trains + turn - pts x its points
    inPlan: 6, len: 1.6, gain: 0.6, crit: 0.9, one: 1.5, // how good a planned claim looks
    off: 0.35, offPen: 6, offPlan: 4, near: 1.2,         // claims outside the plan: for points
    loco: 1.6, locoNear: 0.3, lp: 0.35, lpMid: 0,        // what a locomotive is worth in hand; the longest path
    take: 9, hand: 10, nearR: 4,                         // when to claim instead of drawing
    tixR: 9, tixT: 12, locoV: 1.25, soon: 0,             // when to draw tickets, a face-up locomotive, nearly paid routes
    spare: 2, keepR: 1.5, slope: 2.2, block: 0           // which tickets to keep; standing in others' way
  };
  /* found by tools/ttr-tune.mjs */
  var TUNED = {
    turn: 0, pts: 0.45, inPlan: 9, len: 3.2, gain: 0.8, crit: 0.9, one: 0, off: 0.7, offPen: 1, offPlan: 2, near: 1.2,
    loco: 0.6, locoNear: 0.3, lp: 0.4, lpMid: 0.2, take: 15, hand: 17, nearR: 4, tixR: 7, tixT: 20, locoV: 0.6, soon: 0.6,
    spare: 1, keepR: 1.25, slope: 3, block: 0
  };
  var STYLES = {
    long: { pts: 0.18, len: 1.5, off: 0.1, offPen: -1, crit: -0.9, tixR: 2, loco: -0.6 },
    rush: { take: -3, hand: -3, off: 0.6, offPen: -7, offPlan: -5, tixR: 8, loco: -1, nearR: 3 },
    tickets: { tixR: -4, tixT: -7, spare: -3, keepR: 0.5, pts: 0.12, offPen: -1, lp: 0.2 },
    block: { block: 4, one: 3, crit: 0.8, take: -2, pts: 0.12, offPen: -1, lp: 0.2 },
    hoard: { take: 7, hand: 6, loco: 0.4, len: 0.3 }
  };
  /* what the tuning may change */
  var GROW_SPACE = {
    turn: { min: 0, max: 2.4, step: 0.2, label: '敷く回数を減らす' }, pts: { min: 0, max: 0.6, step: 0.05, label: '長い線路の重視' },
    inPlan: { min: 2, max: 12, step: 1, label: '予定の線路を急ぐ' }, len: { min: 0, max: 3.2, step: 0.2, label: '長い線路から敷く' },
    gain: { min: 0, max: 1.6, step: 0.2, label: 'チケット達成を急ぐ' }, crit: { min: 0, max: 2.4, step: 0.2, label: '代わりのない道を先に取る' }, one: { min: 0, max: 5, step: 0.5, label: '1本しかない線路の警戒' },
    off: { min: 0, max: 1.4, step: 0.1, label: '得点だけの線路' }, offPen: { min: 0, max: 10, step: 1, label: '寄り道をしない' }, offPlan: { min: 0, max: 8, step: 1, label: 'チケットを優先' }, near: { min: 0.6, max: 2, step: 0.1, label: '終盤の点取り' },
    loco: { min: 0, max: 3.2, step: 0.2, label: 'SLの温存' }, lp: { min: 0, max: 1.4, step: 0.1, label: '終盤の一筆書き' }, lpMid: { min: 0, max: 0.8, step: 0.1, label: '序盤からの一筆書き' },
    take: { min: 2, max: 16, step: 1, label: '敷く決断' }, hand: { min: 6, max: 24, step: 1, label: 'カードをためる量' }, nearR: { min: 1, max: 9, step: 1, label: '終わりを意識する時期' },
    tixR: { min: 3, max: 18, step: 1, label: 'チケットを追加する慎重さ' }, tixT: { min: 5, max: 26, step: 1, label: 'チケット追加に残す列車' }, locoV: { min: 0.6, max: 2, step: 0.1, label: '表のSLの評価' }, soon: { min: 0, max: 3, step: 0.3, label: 'あと少しの色を優先' },
    spare: { min: -4, max: 8, step: 1, label: 'チケット選びの余裕' }, keepR: { min: 0, max: 3, step: 0.25, label: '線路の点もあてにする' }, slope: { min: 1, max: 5, step: 0.4, label: '見通しの確かさ' }, block: { min: 0, max: 4, step: 0.5, label: '相手のじゃまをする' }
  };
  function growBase() { return Object.assign({}, TUNED); }
  /* つよい stands between the hand-made weights and the tuned ones, so that every level is about the same step up: each
     wins about three games in four against the one below it (two players) */
  var MID = {};
  Object.keys(BASE).forEach(function (k) { MID[k] = BASE[k] + (TUNED[k] - BASE[k]) * 0.35; });
  function weights(level, opt) {
    var K = Object.assign({}, level >= 4 ? TUNED : level === 3 ? MID : BASE, opt && opt.params), S = opt && STYLES[opt.style];
    if (S) for (var k in S) K[k] += S[k];
    if (level === 2) K.crit = Math.min(K.crit, 0.5);
    return K;
  }

  /* ------------------------------------------------------------------ what the board offers this player */
  function laneOpen(v, me, r) {
    var R = ROUTES[r];
    if (v.owner[r] >= 0) return false;
    if (R.twin >= 0) { var o = v.owner[R.twin]; if (o === me) return false; if (o >= 0 && v.n <= 3) return false; }
    return true;
  }
  function pairState(v, me) {   // per pair: 2 = mine, 1 = open (lanes listed), 0 = gone
    var out = new Array(NP);
    for (var i = 0; i < NP; i++) {
      var L = PAIRS[i].lanes, mine = false, open = [];
      for (var k = 0; k < L.length; k++) { if (v.owner[L[k]] === me) mine = true; else if (laneOpen(v, me, L[k])) open.push(L[k]); }
      out[i] = mine ? { st: 2, open: [] } : { st: open.length ? 1 : 0, open: open };
    }
    return out;
  }
  /* which cities one's own lines join: the same number = joined, 0 = no line there */
  function groups(routes) {
    var g = new Int16Array(NC), next = 1;
    for (var i = 0; i < routes.length; i++) {
      var R = ROUTES[routes[i]], a = g[R.a], b = g[R.b];
      if (!a && !b) g[R.a] = g[R.b] = next++;
      else if (!a) g[R.a] = b; else if (!b) g[R.b] = a;
      else if (a !== b) for (var c = 0; c < NC; c++) if (g[c] === b) g[c] = a;
    }
    return g;
  }
  var D = new Float64Array(NC), VIA = new Int16Array(NC), DONE = new Uint8Array(NC);
  /* cost[] per pair (Infinity = no way) → true when `to` was reached; the way is in VIA */
  function shortest(cost, from, to) {
    D.fill(Infinity); VIA.fill(-1); DONE.fill(0); D[from] = 0;
    for (;;) {
      var u = -1, best = Infinity;
      for (var i = 0; i < NC; i++) if (!DONE[i] && D[i] < best) { best = D[i]; u = i; }
      if (u < 0) return false;
      if (u === to) return true;
      DONE[u] = 1;
      var P = adjP[u], X = adjC[u];
      for (var j = 0; j < P.length; j++) { var w = cost[P[j]]; if (w === Infinity) continue; var x = X[j]; if (best + w < D[x]) { D[x] = best + w; VIA[x] = P[j]; } }
    }
  }
  /* the cheapest set of pairs to build that joins every ticket (greedy, several ticket orders) */
  function plan(v, me, ps, tix, opt) {
    var K = opt && opt.K || BASE, g = opt && opt.g || groups(v.pl[me].routes), todo = [];
    for (var i = 0; i < tix.length; i++) { var T0 = TICKETS[tix[i]]; if (!(g[T0.a] && g[T0.a] === g[T0.b])) todo.push(tix[i]); }
    if (!todo.length) return { score: 0, cost: 0, pairs: [], todo: [], fail: [] };
    var base = new Float64Array(NP);
    for (var p = 0; p < NP; p++) { var s = ps[p].st; base[p] = s === 2 ? 0 : s === 0 ? Infinity : Math.max(0.3, PAIRS[p].len + K.turn - K.pts * SCORE[PAIRS[p].len]); }
    var down = todo.slice().sort(function (a, b) { return TICKETS[b].pts - TICKETS[a].pts; }), orders = [down];
    if (todo.length > 1) orders.push(down.slice().reverse());
    if (todo.length > 2 && todo.length <= 4) for (var k = 1; k < todo.length; k++) orders.push(todo.slice(k).concat(todo.slice(0, k)));
    var best = null, cost = new Float64Array(NP);
    for (var o = 0; o < orders.length; o++) {
      cost.set(base);
      var pairs = [], len = 0, val = 0, fail = [];
      for (var t = 0; t < orders[o].length; t++) {
        var T = TICKETS[orders[o][t]];
        if (!shortest(cost, T.a, T.b)) { fail.push(orders[o][t]); val += 100 + T.pts; continue; }
        var x = T.b;
        while (x !== T.a) { var pi = VIA[x]; if (cost[pi] > 0) { val += cost[pi]; cost[pi] = 0; if (ps[pi].st === 1) { pairs.push(pi); len += PAIRS[pi].len; } } x = PAIRS[pi].a === x ? PAIRS[pi].b : PAIRS[pi].a; }
      }
      if (!best || val < best.score) best = { score: val, cost: len, pairs: pairs, todo: todo, fail: fail };
    }
    return best;
  }

  /* ------------------------------------------------------------------ cards */
  function bestPayment(hand, R, keepCols) {
    var L = R.len, loco = hand[LOCO], best = null, bs = Infinity;
    for (var c = 0; c < 8; c++) {
      if (R.col !== GRAY && R.col !== c) continue;
      var k = Math.max(0, L - hand[c]); if (k >= L || k > loco) continue;
      var s = k * 100 + (keepCols ? keepCols[c] : 0) * 10 - hand[c] * 0.1;      // fewest locomotives; spend the colour least needed elsewhere
      if (s < bs) { bs = s; best = { c: c, k: k }; }
    }
    if (!best && loco >= L) best = { c: LOCO, k: L };
    return best;
  }
  /* the colours the plan still needs, given the hand */
  function wants(v, ps, pairs) {
    var hand = v.hand.slice(), w = [0, 0, 0, 0, 0, 0, 0, 0, 0], soon = [99, 99, 99, 99, 99, 99, 99, 99, 99], gray = [];
    var items = pairs.map(function (pi) { return { len: PAIRS[pi].len, lanes: ps[pi].open }; }).sort(function (a, b) { return b.len - a.len; });
    items.forEach(function (it) {
      if (it.lanes.some(function (r) { return ROUTES[r].col === GRAY; })) { gray.push(it); return; }
      var bc = -1, bh = -1;                                  // the colour of the lane this hand is nearest to
      it.lanes.forEach(function (r) { var c = ROUTES[r].col; if (hand[c] > bh) { bh = hand[c]; bc = c; } });
      var use = Math.min(hand[bc], it.len), lack = it.len - use;
      hand[bc] -= use; w[bc] += lack; if (lack > 0) soon[bc] = Math.min(soon[bc], lack);
    });
    gray.forEach(function (it) {
      var bc = 0; for (var c = 1; c < 8; c++) if (hand[c] > hand[bc]) bc = c;
      var use = Math.min(hand[bc], it.len), lack = it.len - use;
      hand[bc] -= use;
      if (lack > 0) { w[bc] += lack * 0.8; soon[bc] = Math.min(soon[bc], lack); for (var c2 = 0; c2 < 8; c2++) if (c2 !== bc) w[c2] += lack * 0.08; }
    });
    return { w: w, soon: soon };
  }

  /* ------------------------------------------------------------------ time */
  /* about how many more turns this player gets: the player nearest to running out of trains ends the game */
  function roundsLeft(v) {
    if (v.endIn >= 0) return v.endIn > 0 ? 1 : 0;
    var each = Math.max(1, (v.turns || 0) / v.n), left = Infinity;
    for (var i = 0; i < v.pl.length; i++) {
      var Q = v.pl[i], used = (v.len || 45) - Q.trains, rate = (used + 1.15 * 6) / (each + 6);     // trains a turn, starting from a typical 1.15
      left = Math.min(left, (Q.trains - 2) / Math.max(0.6, rate));
    }
    return Math.max(0, left) + 1;
  }
  /* turns needed to build a plan: draws for the missing cards (two a turn, colours never fit exactly) + claims */
  function turnsFor(cost, pairsN, handN) { return Math.max(0, cost - Math.min(handN * 0.75, cost)) / 2 * 1.35 + pairsN; }
  function sumHand(h) { var t = 0; for (var i = 0; i < 9; i++) t += h[i]; return t; }

  /* ------------------------------------------------------------------ ticket choice */
  function chooseTickets(v, me, level, rng, K) {
    var offer = v.offer.slice(), min = Math.min(v.keepMin || 1, offer.length);
    if (level <= 1) {
      // easy: as few as allowed, picked almost at random (a little toward short ones)
      var c1 = offer.map(function (t) { return { t: t, c: TICKETS[t].pts + rng() * 14 }; }).sort(function (a, b) { return a.c - b.c; });
      return c1.slice(0, Math.min(offer.length, min + (rng() < 0.35 ? 1 : 0))).map(function (x) { return x.t; });
    }
    var ps = pairState(v, me), g = groups(v.pl[me].routes), held = v.tix, trains = v.pl[me].trains, hand = sumHand(v.hand);
    var rounds = v.phase === 'setup' ? 34 * (v.len || 45) / 45 / (v.n <= 2 ? 0.95 : v.n === 3 ? 1.0 : 1.1) : roundsLeft(v), best = null;
    for (var mask = 1; mask < (1 << offer.length); mask++) {
      var pick = offer.filter(function (t, i) { return mask & (1 << i); });
      if (pick.length < min) continue;
      var all = held.concat(pick), pl = plan(v, me, ps, all, { K: K, g: g });
      var need = turnsFor(pl.cost, pl.pairs.length, hand), p = pl.cost > trains - 1 ? 0.02 : 1 / (1 + Math.exp(-(rounds - need - K.spare) / K.slope));
      var score = 0;
      all.forEach(function (t) { var T = TICKETS[t], pt = g[T.a] && g[T.a] === g[T.b] ? 1 : pl.fail.indexOf(t) >= 0 ? 0 : p; score += T.pts * (2 * pt - 1); });
      score += pl.cost * K.keepR * p;                         // the routes themselves score too
      if (level === 2) score += (rng() - 0.5) * 3;
      if (!best || score > best.score) best = { score: score, pick: pick };
    }
    return best.pick;
  }

  /* ------------------------------------------------------------------ the turn */
  function cardChoice(v, level, rng, need, second, K) {
    var face = v.face, i, deckOk = v.deckN + v.discN > 0;
    if (level <= 1 && rng() < 0.5) {
      var any = [];
      for (i = 0; i < 5; i++) if (face[i] >= 0 && face[i] !== LOCO) any.push(i);
      if (deckOk) any.push(DECK);
      if (any.length) return any[Math.floor(rng() * any.length)];
    }
    var bestI = -1, bestW = 0, bestV = 0, total = 0, useful = 0, locoAt = -1;
    for (i = 0; i < 8; i++) { total += need.w[i]; if (need.w[i] > 0.5) useful++; }
    for (i = 0; i < 5; i++) {
      var c = face[i];
      if (c === LOCO) { if (locoAt < 0) locoAt = i; continue; }
      if (c < 0) continue;
      var w = need.w[c], val = w + (need.soon[c] < 99 ? K.soon / need.soon[c] : 0);
      if (w > 0 && val > bestV + 1e-9) { bestV = val; bestW = w; bestI = i; }
    }
    if (!second && locoAt >= 0 && level >= 2) {
      // a sure wild card against what a blind draw (or the best face-up colour) is worth
      var pBlind = (useful * 12 + 14) / 110, blind = (bestI >= 0 ? 1 + pBlind : 2 * pBlind) * (deckOk ? 1 : 0);
      if (bestW >= 2) blind += 0.2;
      if ((total > 0 ? K.locoV : 0.4) > blind) return locoAt;
    }
    if (bestI >= 0 && bestW >= 0.5) return bestI;
    if (deckOk) return DECK;
    for (i = 0; i < 5; i++) if (face[i] >= 0 && !(second && face[i] === LOCO)) return i;    // no deck: any face-up card that may be taken
    return -1;
  }

  /* everything the rules-of-thumb player thinks about its turn: the claims with their worth, and what it would do */
  function think(v, level, rng, K) {
    var me = v.me, P = v.pl[me], trains = P.trains, ps = pairState(v, me), g = groups(P.routes), pl = plan(v, me, ps, v.tix, { K: K, g: g }), need = wants(v, ps, pl.pairs);
    if (v.step && v.step.k === 'draw2') { var i2 = cardChoice(v, level, rng, need, true, K); return { a: { t: 'card', i: i2 < 0 ? DECK : i2 }, opts: [] }; }
    var lastTurn = v.endIn > 0, rounds = roundsLeft(v), minOther = 99, q;
    for (q = 0; q < v.n; q++) if (q !== me) minOther = Math.min(minOther, v.pl[q].trains);
    var nearEnd = lastTurn || (level >= 3 ? rounds <= K.nearR : minOther <= 6) || trains <= 6;
    var inPlan = new Uint8Array(NP); pl.pairs.forEach(function (pi) { inPlan[pi] = 1; });
    var needLp = level >= 3 && (nearEnd ? K.lp > 0 : K.lpMid > 0), lp = needLp ? E.longestPath(P.routes).len : 0, opts = [], critOf = {};
    for (var r = 0; r < ROUTES.length; r++) {
      var R = ROUTES[r], pi = pairOf[r];
      if (R.len > trains || ps[pi].st !== 1 || !laneOpen(v, me, r)) continue;
      var pay = bestPayment(v.hand, R, need.w);
      if (!pay) continue;
      var s = 0, pts = SCORE[R.len], gain = 0, ga = g[R.a], gb = g[R.b];
      for (var t = 0; t < v.tix.length; t++) {                // tickets this claim would finish
        var T = TICKETS[v.tix[t]], ta = g[T.a], tb = g[T.b];
        if (ta && ta === tb) continue;
        var inA = T.a === R.a || (ga && ta === ga) ? 1 : T.a === R.b || (gb && ta === gb) ? 2 : 0, inB = T.b === R.a || (ga && tb === ga) ? 1 : T.b === R.b || (gb && tb === gb) ? 2 : 0;
        if (inA && inB && inA !== inB) gain += T.pts * 2;
      }
      if (inPlan[pi]) {
        s += K.inPlan + R.len * K.len + gain * K.gain;
        if (level >= 2 && K.crit > 0) {
          // how much more the plan costs without this pair (a bottleneck is worth taking first)
          if (critOf[pi] == null) { var ps2 = ps.slice(); ps2[pi] = { st: 0, open: [] }; critOf[pi] = Math.min(30, plan(v, me, ps2, v.tix, { K: K, g: g }).score - pl.score); }
          s += critOf[pi] * K.crit;
        }
        if (level >= 2 && ps[pi].open.length === 1 && v.n >= 3) s += K.one;        // a pair with one usable lane left is easier to lose
      } else {
        s += pts * (nearEnd ? K.near : K.off) - (nearEnd ? 0 : K.offPen) + gain;   // off the plan: only for points, or at the end
        if (!nearEnd && pl.pairs.length) s -= K.offPlan;
      }
      s -= pay.k * (nearEnd ? K.locoNear : K.loco);                                // locomotives are precious
      if (needLp) s += (E.longestPath(P.routes.concat([r])).len - lp) * (nearEnd ? K.lp : K.lpMid);
      var deny = false;
      if (K.block > 0 && R.len <= 3 && ps[pi].open.length === 1) {                 // a short, only lane where somebody else already ends
        for (q = 0; q < v.n; q++) { if (q === me) continue; var hitA = false, hitB = false; for (var z = 0; z < v.pl[q].routes.length; z++) { var Z = ROUTES[v.pl[q].routes[z]]; if (Z.a === R.a || Z.b === R.a) hitA = true; if (Z.a === R.b || Z.b === R.b) hitB = true; } if (hitA !== hitB) { s += K.block; deny = R.len <= 2 && !pay.k; break; } }
      }
      if (lastTurn) s = pts + gain + 0.01 * R.len;
      if (level <= 1) s = (inPlan[pi] ? 7 : 1) + (rng() - 0.5) * 10;
      opts.push({ r: r, pay: pay, pi: pi, s: s, plan: !!inPlan[pi], gain: gain, pts: pts, deny: deny });
    }
    opts.sort(function (a, b) { return b.s - a.s; });
    var best = opts[0], allDone = !pl.pairs.length && !pl.fail.length, take = false, act = function (o) { return { t: 'claim', r: o.r, c: o.pay.c, k: o.pay.k }; };
    if (best) {
      if (lastTurn) take = true;
      else if (best.plan) {
        // claim when it is long, a bottleneck, finishes a ticket, or the hand is big enough already
        take = level <= 1 ? rng() < 0.45 || nearEnd : best.s >= K.take || sumHand(v.hand) >= K.hand || nearEnd;
        if (!take && level === 2 && rng() < 0.25) take = true;
      } else if (nearEnd) take = best.s > 1;
      else if (allDone && ROUTES[best.r].len >= 4) take = level >= 2 ? best.s > 0 : rng() < 0.5;
    }
    // the habit of getting in first: now and then a short lane next to somebody else's line, plan or no plan
    if (!take && K.block >= 3 && trains > 22 && v.turns >= v.n * 3 && sumHand(v.hand) >= 6 && rng() < 0.15) {
      for (var y = 0; y < opts.length; y++) if (opts[y].deny && !opts[y].plan) { best = opts[y]; take = true; break; }
    }
    var info = { opts: opts, need: need, pl: pl, nearEnd: nearEnd, lastTurn: lastTurn, rounds: rounds, allDone: allDone };
    if (take) { info.a = act(best); return info; }
    // more tickets?
    var tk = allDone && v.tdeckN > 0 && !nearEnd && trains >= K.tixT && (level >= 3 ? rounds >= K.tixR : minOther >= 5 + K.tixR && trains >= 4 + K.tixT);
    if (level <= 1) tk = allDone && v.tdeckN > 0 && trains >= 14 && rng() < 0.35;
    if (tk) { info.a = { t: 'tickets' }; return info; }
    if (v.deckN + v.discN > 0 || v.face.some(function (c) { return c >= 0; })) { var i1 = cardChoice(v, level, rng, need, false, K); if (i1 >= 0) { info.a = { t: 'card', i: i1 }; return info; } }
    // nothing to draw: claim anything at all, else tickets, else pass
    info.a = best ? act(best) : v.tdeckN > 0 ? { t: 'tickets' } : { t: 'pass' };
    return info;
  }

  function choose(v, level, rng, opt) {
    level = level || 2; rng = rng || Math.random;
    if (typeof opt === 'string') opt = { style: opt };
    var K = weights(level, opt), lv = Math.min(3, level);
    if (v.phase === 'setup' || (v.step && v.step.k === 'tix')) return { t: 'keep', keep: chooseTickets(v, v.me, lv, rng, K) };
    if (v.phase !== 'play' || v.turn !== v.me) return null;
    var T = think(v, lv, rng, K);
    if (level >= 4 && !(v.step && v.step.k === 'draw2') && !T.lastTurn) return look(v, T, K, rng, opt || {}) || T.a;
    return T.a;
  }

  /* ------------------------------------------------------------------ 最強: play the candidates out */
  /* a game that could be the real one: what this player sees, everything hidden dealt at random */
  function deal(v, rng) {
    var pool = [], c, i;
    for (c = 0; c < 9; c++) pool.push(c === LOCO ? 14 : 12);
    for (c = 0; c < 9; c++) pool[c] -= v.hand[c];
    v.face.forEach(function (x) { if (x >= 0) pool[x]--; });
    var cards = []; for (c = 0; c < 9; c++) for (i = 0; i < pool[c]; i++) cards.push(c);
    var sh = function (a) { for (var x = a.length - 1; x > 0; x--) { var j = Math.floor(rng() * (x + 1)), t = a[x]; a[x] = a[j]; a[j] = t; } return a; };
    sh(cards);
    var tix = []; for (i = 0; i < TICKETS.length; i++) if (v.tix.indexOf(i) < 0 && !(v.offer && v.offer.indexOf(i) >= 0)) tix.push(i);
    sh(tix);
    var pl = v.pl.map(function (Q, q) {
      if (q === v.me) return { hand: v.hand.slice(), tix: v.tix.slice(), offer: null, keepMin: 1, trains: Q.trains, pts: Q.pts, routes: Q.routes.slice(), ready: true };
      var h = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (var k = 0; k < Q.cards && cards.length; k++) h[cards.pop()]++;
      // tickets that fit the lines this player has laid are likelier than others
      var g = groups(Q.routes), mine = [];
      for (k = 0; k < Q.tixN && tix.length; k++) { var bi = 0, bs = -1; for (var tr = 0; tr < Math.min(4, tix.length); tr++) { var T = TICKETS[tix[tr]], s = (g[T.a] ? 1 : 0) + (g[T.b] ? 1 : 0) + rng() * 0.9; if (s > bs) { bs = s; bi = tr; } } mine.push(tix.splice(bi, 1)[0]); }
      return { hand: h, tix: mine, offer: null, keepMin: 1, trains: Q.trains, pts: Q.pts, routes: Q.routes.slice(), ready: true };
    });
    var disc = cards.splice(0, Math.min(v.discN, cards.length));
    return { v: 1, n: v.n, rs: (rng() * 4294967296) >>> 0, phase: 'play', turn: v.turn, first: v.first, ply: v.ply, turns: v.turns, deck: cards, disc: disc, face: v.face.slice(), tdeck: tix, owner: v.owner.slice(), pl: pl, step: v.step ? { k: v.step.k } : null, endIn: v.endIn, trig: v.trig, result: null, wipes: 0, len: v.len || 45 };
  }
  function lightView(s, p) {       // like engine.viewFor, without copies: the playouts only read it
    return { n: s.n, me: p, phase: s.phase, turn: s.turn, turns: s.turns, face: s.face, deckN: s.deck.length, discN: s.disc.length, tdeckN: s.tdeck.length, owner: s.owner, step: s.step, endIn: s.endIn, len: s.len, hand: s.pl[p].hand, tix: s.pl[p].tix, offer: s.pl[p].offer, keepMin: s.pl[p].keepMin, pl: s.pl };
  }
  function playOut(s, K, Ko, me, rng) {
    var guard = 0;
    while (s.phase === 'play' && guard++ < 1200) {
      var p = s.turn, v = lightView(s, p), k = p === me ? K : Ko, a = s.step && s.step.k === 'tix' ? { t: 'keep', keep: chooseTickets(v, p, 3, rng, k) } : think(v, 3, rng, k).a;
      a.p = p; var r = E.apply(s, a);
      if (!r.ok) { var L = E.legalActions(s)[0]; L.p = p; E.apply(s, L); }
    }
    if (!s.result) return 0;
    var mine = s.result.rows[me].total, other = -999;
    s.result.rows.forEach(function (r2) { if (r2.p !== me) other = Math.max(other, r2.total); });
    var d = mine - other;                                    // a sure win counts 1, a photo finish about a half
    return 1 / (1 + Math.exp(-d / 14)) + mine / 2500;
  }
  function look(v, T, K, rng, opt) {
    var cand = [T.a], key = function (a) { return a.t + (a.t === 'claim' ? pairOf[a.r] : a.t === 'card' ? (a.i === DECK ? 'd' : v.face[a.i]) : ''); }, seen = {}; seen[key(T.a)] = 1;
    var add = function (a) { var k = key(a); if (!seen[k] && cand.length < 6) { seen[k] = 1; cand.push(a); } };
    T.opts.slice(0, 3).forEach(function (o) { if (o.plan || o.pts >= 7 || T.nearEnd) add({ t: 'claim', r: o.r, c: o.pay.c, k: o.pay.k }); });
    var draw = v.deckN + v.discN > 0 || v.face.some(function (c) { return c >= 0; });
    if (draw) { var i = cardChoice(v, 3, rng, T.need, false, K); if (i >= 0) add({ t: 'card', i: i }); if (v.deckN + v.discN > 0) add({ t: 'card', i: DECK }); }
    if (T.allDone && v.tdeckN > 0 && v.pl[v.me].trains >= 6) add({ t: 'tickets' });
    if (cand.length < 2) return T.a;
    // the playouts themselves are played with the quick version of the same player
    var Kq = Object.assign({}, K, { crit: 0, lpMid: 0 }), Ko = Object.assign({}, TUNED, { crit: 0, lpMid: 0 });
    var now = typeof performance !== 'undefined' ? function () { return performance.now(); } : Date.now, end = now() + (opt.ms || 1100), maxN = opt.n || 90, n = 0, left = cand.length - 1;
    var C = cand.map(function () { return { on: true, n: 0, s: 0, q: 0 }; });
    var mean = function (x) { return x.s / Math.max(1, x.n); }, err = function (x) { var m = mean(x); return Math.sqrt(Math.max(0.0025, x.q / Math.max(1, x.n) - m * m) / Math.max(1, x.n)); };
    // every candidate meets the same luck as the move the rules of thumb would make, and only the difference counts:
    // the usual move is given up only for one that is better beyond doubt
    for (; n < maxN && left > 0; n++) {
      if (n >= 6 && now() > end) break;
      var seed = (rng() * 4294967296) >>> 0, zero = 0;
      for (var c = 0; c < cand.length; c++) {
        if (!C[c].on) continue;
        var rg = E.mulberry32(seed), s = deal(v, rg), r = E.apply(s, Object.assign({ p: v.me }, cand[c])), got = r.ok ? playOut(s, Kq, Ko, v.me, rg) : -9;
        if (c === 0) zero = got; else { var d = got - zero; C[c].n++; C[c].s += d; C[c].q += d * d; }
      }
      if (n >= 9 && n % 5 === 4) for (c = 1; c < cand.length; c++) if (C[c].on && mean(C[c]) + 0.9 * err(C[c]) < 0.01) { C[c].on = false; left--; }
    }
    var best = 0, top = 0;
    for (var j = 1; j < cand.length; j++) { var m = mean(C[j]), sure = m - 1.1 * err(C[j]); if (C[j].on && m > 0.015 && sure > top) { top = sure; best = j; } }
    return cand[best];
  }

  /* ------------------------------------------------------------------ practice games (tools/ttr-tune.mjs) */
  /* strategy a against strategy b, same deal with the seats exchanged by swap; with more than two players the other
     seats are held by the standard strong player. 1 = a finished ahead of b */
  function practice(a, b, seed, swap, n, extra) {
    n = n || 2;
    var s = E.newGame({ n: n, seed: seed, first: 0, trains: extra && extra.trains }), Ks = [], rng = E.mulberry32(seed ^ 0x9E3779B9), ia = swap ? 1 : 0, ib = swap ? 0 : 1, p, guard = 0;
    for (p = 0; p < n; p++) Ks[p] = p === ia ? a : p === ib ? b : TUNED;
    for (p = 0; p < n; p++) E.apply(s, { p: p, t: 'keep', keep: chooseTickets(lightSetup(s, p), p, 3, rng, Ks[p]) });
    while (s.phase === 'play' && guard++ < 1500) {
      p = s.turn; var v = lightView(s, p), act = s.step && s.step.k === 'tix' ? { t: 'keep', keep: chooseTickets(v, p, 3, rng, Ks[p]) } : think(v, 3, rng, Ks[p]).a;
      act.p = p; var r = E.apply(s, act); if (!r.ok) { var L = E.legalActions(s)[0]; L.p = p; E.apply(s, L); }
    }
    if (!s.result) return 0.5;
    var A = s.result.rows[ia], B = s.result.rows[ib];
    if (extra && extra.out) { extra.out.a = A.total; extra.out.b = B.total; }
    return A.total > B.total ? 1 : A.total === B.total ? 0.5 : 0;
  }
  function lightSetup(s, p) { var v = lightView(s, p); v.phase = 'setup'; return v; }

  return {
    choose: choose, plan: plan, pairState: pairState, PAIRS: PAIRS, pairOf: pairOf, STYLES: STYLES, BASE: BASE, TUNED: TUNED,
    growBase: growBase, GROW_SPACE: GROW_SPACE, practice: practice, deal: deal, think: think, weights: weights
  };
});
