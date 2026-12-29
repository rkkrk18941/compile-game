/* チケット・トゥ・ライド — the app: screens, turn flow, what the player sees and presses, CPU and online play.
   Solo: the engine runs here and the companions (cpu-worker.js) play the other seats.
   Online: the host's browser runs the engine and the CPUs; every guest sends its moves and gets back its own view.
   Whatever happens arrives as (events, view): the presenter replays the events one by one (engine.reduceView), then
   settles on the view. One rule runs through the whole interface: the first tap only looks, the second one commits. */
import { COLORS, COLOR_NAME, SEATS, cardFace, cardVars, wagonSVG, faceSVG, FACE_IDS, icon, postmark } from './art.js?v=20270101';
import { loadThree, createScene } from './scene.js?v=20270101';
import { createLabels } from './labels.js?v=20270101';
import { CAST, castBy, lineOf, STAMPS } from './cast.js?v=20270101';
import { createSound } from './sound.js?v=20270101';
import { createFx } from './fx.js?v=20270101';
import * as REC from './records.js?v=20270101';

const M = window.TTR_MAP, E = window.TTR_ENG, AI = window.TTR_AI, P = window.TTR_PLAN, N = window.TTR_NET;
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const TEST = params.get('test') === '1', QUIET = TEST && params.get('tips') !== '1';
const NETKIND = params.get('net') === 'local' ? 'local' : 'peer';
const store = {
  get(k, d) { try { const v = localStorage.getItem('ttr.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ttr.' + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem('ttr.' + k); } catch (e) { /* ignore */ } }
};
const prefs = {
  name: store.get('name', ''), face: store.get('face', 'kitsune'), level: store.get('level', 2), count: store.get('count', 3), color: store.get('color', 0),
  len: store.get('len', 45), cast: store.get('cast', [0, 1, 2, 3, 4]), sound: store.get('sound', true), bgm: store.get('bgm', true), buzz: store.get('buzz', true),
  sort: store.get('sort', 'good'), speed: store.get('pace', 1), guide: store.get('guide', 2), oneTap: store.get('oneTap', false), talk: store.get('talk', true), big: store.get('big', false),
  towns: store.get('towns', 'all'), marks: store.get('marks', false),
  quality: store.get('quality', navigator.deviceMemory && navigator.deviceMemory < 4 ? 'low' : 'high')
};
function pref(k, v) { prefs[k] = v; store.set(k === 'speed' ? 'pace' : k, v); }
if (TEST && params.get('speed')) prefs.speed = Number(params.get('speed')) || 1;
if (TEST && params.get('q')) prefs.quality = params.get('q') === 'low' ? 'low' : 'high';
const LEVEL_NAME = { 1: 'やさしい', 2: 'ふつう', 3: 'つよい', 4: '最強' };
const LEVEL_NOTE = { 1: 'よく寄り道をします。はじめての人に。', 2: 'チケットを素直につなぎにきます。', 3: '長い線路と近道を取り合う、手ごわい相手。', 4: '1手ごとに終点まで何十回も試し打ちして決めます。' };
const MAX_SEATS = 5, LOCO = 8, GRAY = 9, DECK = 5;
const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

function myCid() {
  let c = null;
  try { c = sessionStorage.getItem('ttr.cid'); } catch (e) { /* ignore */ }
  if (!c || !/^[A-Za-z0-9]{6,32}$/.test(c)) { c = N.makeCid(); try { sessionStorage.setItem('ttr.cid', c); } catch (e) { /* ignore */ } }
  return c;
}
const CID = myCid();

/* ================================================================ state */
let scene = null, labels = null, fx = null, match = null, view = null, lobby = null;
let presenting = false, presentStep = '', ff = false, skip = false;
const queue = [];
const freshUi = () => ({ sel: -1, pay: 0, card: -1, cardC: -1, ply: -1, color: -1, tix: -1, ask: null, hint: null, pick: null, lines: null, lay: false, who: -1, only: null });
let ui = freshUi();
let log = [];
const snd = createSound(prefs, TEST);

/* ================================================================ little helpers */
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pace = () => (prefs.speed || 1) * (ff ? 4 : 1) * (skip ? 24 : 1);
const dur = (ms) => ms / pace();
const wait = (ms) => sleep(dur(ms));
function setPace() { if (scene) scene.setSpeed(pace()); }
function setFF(on) { if (ff === on) return; ff = on; setPace(); }
const city = (i) => M.cities[i].ja, nb = (i) => '<span class="nb">' + M.cities[i].ja + '</span>';
const routeName = (r) => city(M.routes[r].a) + '―' + city(M.routes[r].b);
const tixName = (t) => city(M.tickets[t].a) + '→' + city(M.tickets[t].b);
const seat = (p) => SEATS[match && match.players[p] && match.players[p].color != null ? match.players[p].color : p];
const nameOf = (p) => (!match || !view ? '' : p === view.me ? 'あなた' : (match.players[p] ? match.players[p].nm : 'P' + (p + 1)));
const faceOf = (p) => (match && match.players[p] && match.players[p].face) || FACE_IDS[p % FACE_IDS.length];
function chip(c, n) { const cls = c === GRAY ? 'gray' : 'c' + c; return '<span class="chip ' + cls + '"' + (c < 8 ? ' style="' + cardVars(c) + '"' : ' style="color:' + (c === GRAY ? 'var(--ink)' : '#fff') + '"') + '>' + (c === GRAY ? '灰' : COLORS[c].kanji) + (n != null ? '<b>×' + n + '</b>' : '') + '</span>'; }
const DECKCHIP = '<span class="chip" style="--bg:#5d6a76;--on:#fff">山札</span>';
const payHTML = (pay, R) => (pay.c === LOCO ? chip(LOCO, pay.k) : chip(pay.c, R.len - pay.k) + (pay.k ? chip(LOCO, pay.k) : ''));
const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; };
function toast(html, cls = '', ms = 2700) {
  const box = $('#toasts'), el = document.createElement('div');
  el.className = 'toast ' + cls; el.innerHTML = html; box.appendChild(el);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 260); }, ms / Math.min(2, prefs.speed || 1));
}
function addLog(p, html) { log.unshift({ p, h: html }); if (log.length > 160) log.length = 160; }

/* ================================================================ sheets */
let layerClose = null;
function openLayer(html, o = {}) {
  const l = $('#layer');
  l.innerHTML = html; l.classList.toggle('peek', !!o.peek); layerClose = o.onClose || null;
  l.onclick = (e) => { if (e.target === l && !o.hold) closeLayer(); };
  l.querySelectorAll('[data-close]').forEach((b) => { b.onclick = () => { snd.play('tap'); closeLayer(); }; });
  document.body.classList.add('sheeted'); hideCoach(); coverNow();
  return l;
}
/* names keep out of what a sheet covers */
function coverNow() { if (labels && match) { labels.cover(insetNow().bottom); scene.kick(); } }
function closeLayer() { const l = $('#layer'); if (!l.firstChild) return; l.innerHTML = ''; l.classList.remove('peek'); document.body.classList.remove('sheeted'); const f = layerClose; layerClose = null; coverNow(); if (f) f(); }
const sheet = (title, body, foot, o = {}) => '<div class="sheet ' + (o.cls || '') + '" role="dialog" aria-label="' + esc(title) + '"' + (o.max ? ' style="max-height:' + o.max + '"' : '') + '><div class="sheet-h"><h3>' + title + '</h3>' + (o.noX ? '' : '<button class="ghost" data-close aria-label="閉じる">' + icon('x') + '</button>') + '</div>' + (o.bar || '') + '<div class="sheet-b ' + (o.b || '') + '">' + body + '</div>' + (foot ? '<div class="sheet-f">' + foot + '</div>' : '') + '</div>';

/* one-time tips while somebody learns the game */
function coach(key, html) {
  if (QUIET || store.get('tip.' + key, false) || !match) return false;
  const box = $('#coach'); if (!box.hidden) return false;
  store.set('tip.' + key, true);
  box.innerHTML = '<p>' + html + '</p><button class="btn main">わかった</button>'; box.hidden = false;
  box.querySelector('button').onclick = () => { snd.play('tap'); hideCoach(); nextTip(); };
  return true;
}
function hideCoach() { $('#coach').hidden = true; }
function nextTip() {
  if (!view || presenting || $('#layer').firstChild) return;
  if (view.phase === 'play' && view.turn === view.me && !view.step) {
    if (coach('turn', '1回の番でできるのは<b>1つだけ</b>。<span class="nb"><b>カードを2枚取る</b>（2回タップ）</span>・<span class="nb"><b>線路を敷く</b></span>・<span class="nb"><b>チケットを引く</b></span>のどれかです。')) return;
    if (prefs.guide && planLanes().length && coach('guide', '<b>水色の道</b>が、チケットをつなぐ近道です。同じ色のカードを、点線の数だけ集めましょう。')) return;
    if (options().length && coach('claim', 'カードがそろいました。<span class="nb">地図の点線をタップするか、</span><span class="nb"><b>「線路を敷く」</b>の一覧から選びます。</span>')) return;
    if (view.face.includes(LOCO) && coach('loco', '<b>SL</b>はどの色の代わりにもなります。ただし表のSLを取ると、その番はその1枚で終わりです。')) return;
  }
}

/* ================================================================ the desk is built once and then only updated */
const slots = [], hands = [];
function buildDesk() {
  $('#market').innerHTML = [0, 1, 2, 3, 4].map((i) => '<button class="tc" data-i="' + i + '"></button>').join('') + '<button class="tc back deck" data-i="5" aria-label="山札"><span class="tc-in"><b></b><i>山札</i></span></button><span class="mnote" hidden></span>';
  $$('#market .tc').forEach((el) => { slots.push(el); el.onclick = () => tapCard(Number(el.dataset.i)); });
  $('#hand').innerHTML = COLORS.map((C, c) => '<button class="hc c' + c + '" data-c="' + c + '" style="' + cardVars(c) + '"><span class="hc-k">' + C.kanji + '</span><span class="hc-n"></span></button>').join('');
  $$('#hand .hc').forEach((el) => { hands.push(el); el.onclick = () => tapHand(Number(el.dataset.c)); });
  $('#btnMenu').innerHTML = icon('menu'); $('#btnHint').innerHTML = icon('bulb'); $('#btnStamp').innerHTML = icon('chat'); $('#btnView').innerHTML = icon('fit');
  $$('[data-back],#lobLeave').forEach((b) => { b.innerHTML = icon('back'); });
  document.querySelector('.ld-wag').innerHTML = wagonSVG(8).replace(/<\/?svg[^>]*>/g, '');
}

/* ================================================================ what the local player may do */
const myTurn = () => !!(match && view && view.phase === 'play' && view.turn === view.me && !presenting && !match.waiting);
const second = () => !!(view && view.step && view.step.k === 'draw2');
const cache = { k: '', ways: new Map(), all: null, opts: null };
function cached() { const k = view ? view.ply + '|' + view.phase + '|' + view.turn + '|' + view.owner.join('') + '|' + (view.hand || []).join('') + '|' + view.tix.join() : ''; if (k !== cache.k) { cache.k = k; cache.ways.clear(); cache.all = null; cache.opts = null; } return cache; }
function wayOf(t) { const c = cached(); if (!c.ways.has(t)) c.ways.set(t, P.ticket(view, t)); return c.ways.get(t); }
function options() { if (!view || !view.hand || view.phase !== 'play') return []; const c = cached(); if (!c.opts) c.opts = P.options(view); return c.opts; }
function claimInfo(r) {
  const R = M.routes[r], v = view, why = E.laneBlock({ owner: v.owner, n: v.n, pl: v.pl }, v.me, r), pays = why ? [] : E.payments(v.hand, R), list = [], seen = {};
  pays.forEach((p) => { if (p.c === LOCO) { list.push(p); return; } if (seen[p.c]) return; seen[p.c] = true; list.push(p); });
  // spend first what the other planned lines need least
  const want = missing(planLanes().filter((x) => x !== r));
  list.sort((a, b) => a.k - b.k || (want[a.c] || 0) - (want[b.c] || 0) || v.hand[b.c] - v.hand[a.c]);
  return { R, why, pays: list };
}
/* lanes the guide points at: for one ticket when the player looks at it, for all of them otherwise */
function planLanes() {
  if (!view || !view.hand) return [];
  if (ui.lines) return ui.lines;
  if (ui.tix >= 0) { const w = wayOf(ui.tix); return w.lay; }
  if (prefs.guide < 2 || view.phase !== 'play') return [];
  const c = cached(); if (!c.all) c.all = P.overall(view);
  return c.all.lay;
}
/* cards still missing per colour for some lanes (gray ones may use anything, so they are left out) */
function missing(lanes) { const need = new Array(9).fill(0); lanes.forEach((r) => { const R = M.routes[r]; if (R.col !== GRAY) need[R.col] += R.len; }); return need.map((n, c) => Math.max(0, n - (view.hand ? view.hand[c] : 0))); }
const longCache = [];
function longest(p) { const rs = view.pl[p].routes, k = rs.join(); if (!longCache[p] || longCache[p].k !== k) longCache[p] = { k, v: E.longestPath(rs) }; return longCache[p].v; }

/* ================================================================ rendering */
function put(el, html) { if (el._h !== html) { el._h = html; el.innerHTML = html; return true; } return false; }
function renderAll() { if (!view || !match) return; renderPlayers(); renderTickets(); renderMarket(); renderHand(); renderPanel(); renderBar(); renderMarks(); renderButtons(); }
const seatOrder = () => { const o = []; for (let i = 0; i < view.n; i++) o.push((view.me + i) % view.n); return o; };
function renderPlayers() {
  const box = $('#players'), n = view.n, lens = view.pl.map((q, p) => longest(p).len), top = Math.max(...lens), roomy = document.body.classList.contains('roomy');
  const each = roomy ? 999 : box.clientWidth / n, mini = each < 82;
  box.className = 'n' + n + (n === 2 && each > 205 ? ' flat' : '') + (each < 96 ? ' slim' : '') + (mini ? ' mini' : '') + (!roomy && match.mode !== 'cpu' ? ' named' : '');
  put(box, seatOrder().map((p) => {
    const Q = view.pl[p], pl = match.players[p] || {}, turn = view.phase === 'play' && view.turn === p, lead = top > 0 && lens[p] === top, setup = view.phase === 'setup';
    const tag = setup ? (Q.ready ? '選んだ' : '選び中') : pl.sub ? '代打' : pl.here === false ? '切断' : '';
    const long = tag ? '<span class="tagx">' + tag + '</span>' : lens[p] ? '<span class="' + (lead ? 'lead' : '') + '">' + (lead && !mini ? '<small>最長</small>' : icon('way')) + lens[p] + '</span>' : '';
    return '<button class="pl' + (turn ? ' turn' : '') + (Q.trains <= 8 ? ' low' : '') + (pl.here === false ? ' off' : '') + (setup && !Q.ready ? ' pick' : '') + '" data-p="' + p + '" style="--pc:' + seat(p).hex + '" aria-label="' + esc(nameOf(p)) + ' ' + Q.pts + '点、列車' + Q.trains + '両、カード' + Q.cards + '枚、チケット' + Q.tixN + '枚、一筆書き' + lens[p] + '両">' +
      '<span class="pl-f">' + faceSVG(faceOf(p)) + '</span><span class="pl-n">' + esc(p === view.me ? prefs.name || 'あなた' : pl.nm || '') + '</span><span class="pl-p">' + Q.pts + '<i>点</i></span><span class="pl-s">' + (did[p] ? '<span class="did">' + did[p].html + '</span>' : (setup ? '' : '<span class="tr">' + icon('train') + Q.trains + '</span>') + long) + '</span></button>';
  }).join(''));
  const left = view.endIn > 0 && view.phase === 'play';
  $('#finalTag').hidden = !left; if (left) $('#finalTag').textContent = '最後の1周　あと' + view.endIn + '手番';
}
const late = {};      // tickets whose short way somebody has just taken: how many trains more it is now
function tellLate(t, d) { const x = late[t] = { d }; renderTickets(); const el = $('#tickets .tk[data-t="' + t + '"]'); if (el) el.scrollIntoView({ inline: 'nearest', block: 'nearest' }); setTimeout(() => { if (late[t] !== x) return; delete late[t]; if (match && view) renderTickets(); }, 5200); }
function renderTickets() {
  const list = view.tix.map((t) => ({ t, w: wayOf(t) })), rank = (x) => (x.w.done ? 2 : x.w.lost ? 1 : 0);
  list.sort((a, b) => rank(a) - rank(b));
  const n = list.length, B = document.body.classList; $('#tickets').className = B.contains('roomy') || n < 3 || (B.contains('large') && !B.contains('wide') && n < 5) ? '' : B.contains('wide') && n < 5 ? 'many one' : 'many';
  const fresh = put($('#tickets'), n ? list.map(({ t, w }) => {
    const T = M.tickets[t], own = w.own.reduce((s, r) => s + M.routes[r].len, 0), k = w.done ? 100 : w.lost ? 0 : Math.round(own / Math.max(1, own + w.trains) * 100);
    const line = w.done ? '達成 ＋' + T.pts + '点' : w.lost ? 'つなげません −' + T.pts : w.short ? '列車が足りない' : (late[t] ? '回り道になって' : '') + 'あと' + w.trains + '両';
    return '<button class="tk' + (w.done ? ' done' : w.lost ? ' lost' : late[t] ? ' late' : '') + (ui.tix === t ? ' on' : '') + '" data-t="' + t + '" style="--k:' + k + '%" aria-label="' + tixName(t) + ' ' + T.pts + '点 ' + line + '"><span class="tk-c"><i><span>' + city(T.a) + '</span><span>' + city(T.b) + '</span></i></span><span class="tk-p">' + (w.done ? icon('check') : '') + T.pts + '</span>' + (late[t] && !w.done && !w.lost ? '<span class="tk-b"><i>回り道 </i>＋' + late[t].d + '両</span>' : '') + '</button>';
  }).join('') : '<div class="tk-none">' + (view.phase === 'setup' ? '行き先チケットを選んでください' : '行き先チケットはまだありません') + '</div>');
  $$('#tickets .tk').forEach((b) => { b.onclick = () => tapTicket(Number(b.dataset.t)); }); if (fresh) squeeze();
}
/* long names are set a little narrower rather than cut off */
function squeeze(boxes = $$('#tickets .tk-c')) { boxes.forEach((c) => { const i = c.firstChild; i.style.transform = ''; const k = c.clientWidth / Math.max(1, i.offsetWidth); if (k < 1) i.style.transform = 'scaleX(' + Math.max(0.5, k).toFixed(3) + ')'; }); }
function renderMarket() {
  const mine = myTurn() && !(view.step && view.step.k === 'tix') && ui.sel < 0;
  $('#market').classList.toggle('idle', !mine);
  for (let i = 0; i < 5; i++) {
    const el = slots[i], c = view.face[i];
    if (el._c !== c) { el._c = c; el.className = 'tc c' + c; el.innerHTML = c >= 0 ? cardFace(c) : ''; el.style.cssText = c >= 0 && c < 8 ? cardVars(c) : c === LOCO ? cardVars(8) : ''; el.setAttribute('aria-label', c >= 0 ? COLOR_NAME[c] + 'のカード' : 'カードなし'); }
    el.classList.toggle('gone', c < 0 || !!el._away);
    el.classList.toggle('up', ui.card === i); el.classList.toggle('no', mine && second() && c === LOCO);
    el.classList.toggle('tip', !!(ui.hint && ui.hint.a.t === 'card' && ui.hint.a.i === i));
  }
  const d = slots[5], left = view.deckN + (view.deckN ? 0 : view.discN);
  put(d.querySelector('b'), String(view.deckN)); d.classList.toggle('up', ui.card === DECK); d.classList.toggle('no', left <= 0); d.classList.toggle('thin', view.deckN < 6);
  d.classList.toggle('tip', !!(ui.hint && ui.hint.a.t === 'card' && ui.hint.a.i === DECK));
}
let handShown = new Array(9).fill(0);
function renderHand(keep) {
  if (!keep && view.hand) handShown = view.hand.slice();
  let pay = null;
  if (ui.sel >= 0 && myTurn() && !view.step) { const ci = claimInfo(ui.sel), p = ci.pays[ui.pay] || ci.pays[0]; if (p) { pay = new Array(9).fill(0); if (p.c !== LOCO) pay[p.c] = ci.R.len - p.k; pay[LOCO] += p.k; } }
  $('#hand').classList.toggle('pick', !!pay || ui.color >= 0);
  hands.forEach((el, c) => {
    const n = handShown[c]; el.classList.toggle('zero', !n); put(el.querySelector('.hc-n'), n ? String(n) : '');
    el.classList.toggle('up', ui.color === c || !!(pay && pay[c]));
    let b = el.querySelector('.hc-d'); const s = pay && pay[c] ? '−' + pay[c] : '';
    if (!s) { if (b) b.remove(); } else { if (!b) { b = document.createElement('span'); b.className = 'hc-d'; el.appendChild(b); } if (b.textContent !== s) b.textContent = s; }
    el.setAttribute('aria-label', COLOR_NAME[c] + ' ' + n + '枚');
  });
}
/* the message flips over like a departure board */
let flapText = '';
function flap(text, quiet) {
  if (text === flapText) return; const old = flapText; flapText = text;
  $('#flap').innerHTML = [...text].map((ch, i) => '<i' + (ch !== old[i] && !RM ? ' class="t" style="animation-delay:' + i * 22 + 'ms"' : '') + '>' + esc(ch) + '</i>').join('');
  if (!quiet) snd.play('flap');
}
function bar(text, sub, acts, o = {}) {
  flap(text, o.quiet !== false);
  put($('#sub'), sub || '');
  const box = $('#actions'), key = (acts || []).map((a) => a.t + (a.cls || '') + (a.off ? '-' : '')).join('|');
  if (box._k !== key) { box._k = key; box.innerHTML = (acts || []).map((a) => '<button class="act ' + (a.cls || '') + '"' + (a.off ? ' disabled' : '') + '><span>' + a.t + '</span>' + '</button>').join(''); }
  (acts || []).forEach((a, i) => { const el = box.children[i]; if (el) el.onclick = () => { snd.unlock(); a.fn(); }; });
}
/* what the player is looking at, in the words of the bar */
function lookText() {
  if (ui.sel >= 0 || view.phase !== 'play') return null;
  if (ui.tix >= 0) {
    const w = wayOf(ui.tix), T = M.tickets[ui.tix]; if (w.done) return ['＋' + T.pts + '点', '達成しました']; if (w.lost) return ['−' + T.pts + '点', '<span class="nb">もう</span><span class="nb">つなげません</span>'];
    const need = missing(w.lay).map((n, c) => (n ? chip(c, n) : '')).join(''); return ['あと' + w.trains + '両', need ? '<span class="need">' + need + '</span>' : '<span class="nb">カードは</span><span class="nb">足りています</span>'];
  }
  if (ui.color >= 0) {
    const c = ui.color, can = options().some((o) => paysWith(o.r, c)), free = linesOf(c).map((r) => ({ r })).filter(sameTwin).length;
    return c === LOCO ? ['SLを使う', can ? '敷ける所に印' : 'まだ敷けません'] : [COLORS[c].kanji + 'の線路', '<span class="nb">空き' + free + '本</span> <span class="nb">' + (can ? '敷ける所に印' : 'まだ敷けません') + '</span>'];
  }
  return null;
}
function renderBar() {
  const v = view, m = match, look = lookText(), say = (t, s, a) => (look ? bar(look[0], look[1], a) : bar(t, s, a)), no = (fn) => ({ t: 'やめる', cls: 'quiet', fn: () => { snd.play('tap'); fn(); } });
  if (v.phase === 'over') { bar('ゲーム終了', '', [{ t: '結果を見る', fn: () => runFinale(true) }]); return; }
  if (m.waiting) { bar('送信中', '', []); return; }
  if (v.phase === 'setup') {
    if (v.offer) bar('行き先を選ぶ', '', [{ t: 'チケットを見る', fn: openChoose }]);
    else bar('まもなく出発', '', []);
    return;
  }
  if (v.turn !== v.me || presenting) {
    const pl = m.players[v.turn] || {};
    if (v.turn === v.me) { say('あなたの番', '', []); return; }
    say(nameOf(v.turn) + 'の番', pl.kind !== 'cpu' && !pl.sub && pl.here === false ? '戻るのを待っています' : '', m.mode === 'cpu' ? [{ t: ff ? 'ふつうに戻す' : '早送り', cls: 'quiet', fn: () => { setFF(!ff); renderBar(); } }] : []);
    return;
  }
  if (v.step && v.step.k === 'tix') { bar('残す行き先', '', [{ t: 'チケットを見る', fn: openChoose }]); return; }
  if (ui.sel >= 0) {
    const ci = claimInfo(ui.sel), ok = !ci.why && ci.pays.length && !v.step;
    bar(ok ? 'ここに敷く？' : 'この線路', '', ok ? [no(clearSel), { t: '線路を敷く', cls: 'go', fn: () => claim(ui.sel) }] : [{ t: 'とじる', cls: 'quiet', fn: () => { snd.play('tap'); clearSel(); } }]);
    return;
  }
  if (ui.card >= 0) {
    const loco = ui.card !== DECK && v.face[ui.card] === LOCO;
    bar(ui.card === DECK ? '山札から取る？' : COLORS[v.face[ui.card]].kanji + 'を取る？', ui.hint ? hintText(ui.hint) : loco ? 'SLは1枚で番が終わります' : '', [no(() => { ui.card = -1; ui.hint = null; renderAll(); }), { t: '取る', cls: 'go', fn: () => takeCard(ui.card) }]);
    return;
  }
  if (second()) { say('もう1枚取る', '', []); return; }
  if (ui.ask === 'tickets') {
    bar('チケットを引く？', ui.hint ? hintText(ui.hint) : Math.min(3, v.tdeckN) + '枚から1枚以上残します', [no(() => { ui.ask = null; ui.hint = null; renderAll(); }), { t: '引く', cls: 'go', fn: () => act({ t: 'tickets' }) }]);
    return;
  }
  const n = options().length, canCards = v.deckN + v.discN > 0 || v.face.some((c) => c >= 0);
  if (!n && !canCards && v.tdeckN <= 0) { bar('できることがない', '', [{ t: 'パスする', fn: () => act({ t: 'pass' }) }]); return; }
  say('あなたの番', '', [{ t: 'チケット', off: v.tdeckN <= 0, cls: 'quiet', fn: () => { snd.play('tap'); ui.ask = 'tickets'; renderAll(); } }, { t: '線路を敷く', off: !n, fn: openOptions }]);
}
/* the chosen line, in place of the tickets and the market: where, how much, how to pay */
function renderPanel() {
  const el = $('#panel');
  if (ui.sel < 0 || view.phase === 'over') { if (!el.hidden) { el.hidden = true; el._h = ''; coverNow(); } return; }
  const r = ui.sel, ci = claimInfo(r), R = ci.R, own = view.owner[r], mine = myTurn() && !view.step;
  let body = '';
  if (own >= 0) body = '<div class="pn-t"><b>' + esc(nameOf(own)) + '</b>の線路です</div>';
  else if (ci.why) body = '<div class="pn-t no">' + { closed: '2〜3人のときは、ならんだ線路の片方しか使えません', both: 'ならんだ線路を、同じ人が両方は取れません', trains: '列車が足りません（残り' + view.pl[view.me].trains + '両）' }[ci.why] + '</div>';
  else if (!ci.pays.length) {
    const have = R.col === GRAY ? Math.max(...view.hand.slice(0, 8)) : view.hand[R.col], lack = R.len - have - view.hand[LOCO];
    body = '<div class="pn-t">' + (R.col === GRAY ? '好きな1色' : chip(R.col)) + ' ' + R.len + '枚の線路。<span class="no">あと' + lack + '枚</span></div>';
  } else {
    const gain = P.claimGain(view, r), left = view.pl[view.me].trains - R.len;
    const tip = ui.hint ? '<b>' + hintText(ui.hint) + '</b>' : gain.length ? '<span class="yes">' + gain.map((t) => '「' + tixName(t) + '」達成 ＋' + M.tickets[t].pts + '点').join('、') + '</span>' : !mine ? 'あなたの番になったら敷けます' : left <= 8 ? '敷くと、列車は残り' + left + '両です' : '';
    body = (ci.pays.length > 1 ? '<div class="pays">' + ci.pays.map((p, i) => ({ p, i })).sort((a, b) => a.p.c - b.p.c || a.p.k - b.p.k).map(({ p, i }) => '<button class="pay' + (i === ui.pay ? ' on' : '') + '" data-i="' + i + '" aria-pressed="' + (i === ui.pay) + '">' + payHTML(p, R) + '</button>').join('') + '</div>' : '<div class="pn-t">' + payHTML(ci.pays[0], R) + ' をはらいます</div>') + (tip ? '<div class="pn-t">' + tip + '</div>' : '');
  }
  if (put(el, '<div class="pn-h"><h3>' + nb(R.a) + '<em>―</em>' + nb(R.b) + '</h3><span class="pn-pt">' + E.SCORE[R.len] + '<small>点</small></span><button class="pn-x" aria-label="閉じる">' + icon('x') + '</button></div>' + body)) {
    el.querySelector('.pn-x').onclick = () => { snd.play('tap'); clearSel(); };
    el.querySelectorAll('.pay').forEach((b) => { b.onclick = () => { ui.pay = Number(b.dataset.i); snd.play('tap'); renderPanel(); renderHand(); }; });
  }
  if (el.hidden) { el.hidden = false; coverNow(); }
}
function renderMarks() {
  if (!scene || !view) return;
  const over = view.phase === 'over', mine = myTurn() && !view.step;
  let can = mine ? options().map((o) => o.r) : [];
  if (ui.color >= 0) can = can.filter((r) => paysWith(r, ui.color));
  const lanes = over || ui.who >= 0 || ui.only ? [] : planLanes(), goal = new Map(), focus = new Set(), rings = [];
  if (!over && !ui.pick && !(ui.who >= 0)) view.tix.forEach((t) => { if (ui.tix >= 0 && ui.tix !== t) return; const w = wayOf(t); if ((w.done || w.lost) && ui.tix !== t) return; const T = M.tickets[t]; goal.set(T.a, t); goal.set(T.b, t); });
  if (ui.pick) ui.pick.forEach((t) => { const T = M.tickets[t]; goal.set(T.a, t); goal.set(T.b, t); });
  const base = new Set(goal.keys()); (view.offer || view.tix).forEach((t) => { if (over || (!view.offer && wayOf(t).done)) return; base.add(M.tickets[t].a); base.add(M.tickets[t].b); });
  goal.forEach((t, c) => rings.push({ i: c }));
  if (ui.sel >= 0) { focus.add(M.routes[ui.sel].a); focus.add(M.routes[ui.sel].b); }
  if (ui.city >= 0) focus.add(ui.city);
  // looking at something: the lines that belong to it stay, the rest of the map steps back
  const trail = ui.glow || (ui.tix >= 0 ? wayOf(ui.tix).own : []), show = mine && (ui.lay || ui.color >= 0) && ui.sel < 0;
  const only = over ? [] : ui.only ? ui.only : ui.sel >= 0 ? [ui.sel].concat(lanes) : ui.color >= 0 ? can.concat(linesOf(ui.color)) : show ? can : ui.glow ? (trail.length ? trail : null) : ui.tix >= 0 || (ui.pick && lanes.length) ? lanes : null;
  scene.setMarks({ can, show, plan: show ? lanes.filter((r) => can.includes(r)) : lanes, sel: ui.sel, only, rings, glow: trail, glowColor: '#ffd45c' });
  const way = new Set(); (over || ui.sel >= 0 ? [] : lanes).concat(over ? [] : trail).forEach((r) => { way.add(M.routes[r].a); way.add(M.routes[r].b); });
  labels.set({ goal, focus, way, base });
}
function clearOfButtons() { const w = rect($('#window')); labels.avoid(['#btnMenu', '#btnView', '#btnStamp'].map((s) => $(s)).filter((b) => !b.hidden).map(rect).filter((r) => r.w).map((r) => ({ x0: r.x - w.x - 3, y0: r.y - w.y - 3, x1: r.x - w.x + r.w + 3, y1: r.y - w.y + r.h + 3 }))); }
function renderButtons() {
  const h = $('#btnHint'); h.hidden = !match || match.mode !== 'cpu' || ui.sel >= 0 || ui.card >= 0 || !!ui.ask; h.disabled = !(myTurn() && !(view.step && view.step.k === 'tix')); h.classList.toggle('on', !!ui.hint);
  $('#btnStamp').hidden = !match || match.mode === 'cpu'; $('#btnMenu').hidden = !match; if (labels) clearOfButtons();
}
const logHTML = (n) => log.slice(0, n).map((l) => '<div class="logline" style="--pc:' + (l.p >= 0 ? seat(l.p).hex : 'var(--edge)') + '"><i></i><span>' + l.h + '</span></div>').join('');

/* ================================================================ taps */
function clearSel() { ui.sel = -1; ui.pay = 0; ui.hint = null; ui.city = -1; renderAll(); }
function tapCard(i) {
  if (!view || !match) return; snd.unlock();
  if (view.phase === 'setup') { if (view.offer) openChoose(); return; }
  if (!myTurn()) { if (view.phase === 'play' && !presenting) toast('いまは<b>' + esc(nameOf(view.turn)) + '</b>の番です'); return; }
  if (view.step && view.step.k === 'tix') { openChoose(); return; }
  if (i === DECK && view.deckN + view.discN <= 0) { snd.play('deny'); toast('山札がありません', 'bad'); return; }
  if (i !== DECK && view.face[i] < 0) return;
  if (i !== DECK && second() && view.face[i] === LOCO) { snd.play('deny'); toast('2枚目に表のSLは取れません', 'bad'); return; }
  hideCoach();
  if (ui.card === i || (prefs.oneTap && !(i !== DECK && view.face[i] === LOCO))) { takeCard(i); return; }
  snd.play('lift'); snd.buzz(8);
  Object.assign(ui, { card: i, cardC: i === DECK ? -1 : view.face[i], ply: view.ply, sel: -1, ask: null, hint: null }); renderAll();
}
function takeCard(i) {
  if (!myTurn() || (ui.card === i && (ui.ply !== view.ply || (i !== DECK && view.face[i] !== ui.cardC)))) { ui.card = -1; renderAll(); return; }
  act({ t: 'card', i });
}
/* a colour of the hand shows its lines: the free ones of that colour, and marked, what it can pay for right now */
const paysWith = (r, c) => E.payments(view.hand, M.routes[r]).some((p) => (c === LOCO ? p.k > 0 : p.c === c));
const linesOf = (c) => M.routes.map((R, r) => r).filter((r) => M.routes[r].col === c && P.open(view, r));
function tapHand(c) {
  if (!view || !view.hand || view.phase !== 'play') return; snd.unlock(); snd.play('tap'); hideCoach();
  Object.assign(ui, { color: ui.color === c ? -1 : c, sel: -1, tix: -1, city: -1, card: -1, ask: null, hint: null }); renderAll();
}
function tapTicket(t) {
  snd.unlock(); snd.play('tap'); ui.sel = -1; ui.hint = null; ui.city = -1;
  ui.tix = ui.tix === t ? -1 : t; renderAll();
  if (ui.tix < 0) { comeBack(); return; }
  if (scene.isOverview()) return;      // it is all in sight already
  lend(); const pts = [M.tickets[t].a, M.tickets[t].b].map((i) => [M.cities[i].x, M.cities[i].y]);
  wayOf(t).hops.forEach((h) => scene.routePoints(h.r).forEach((q) => pts.push(q))); scene.focusPoints(pts, insetNow(), 2);
}
function onBoardTap(hit) {
  if (!view || !match) return; snd.unlock(); $('#stampPad').hidden = true;
  if (!hit) { if (ui.sel >= 0 || ui.tix >= 0 || ui.color >= 0 || ui.city >= 0) { if (ui.tix >= 0) comeBack(); Object.assign(ui, { tix: -1, color: -1 }); clearSel(); } return; }
  if (hit.kind === 'city') {
    snd.play('tap'); ui.sel = -1; ui.city = hit.i; renderAll();
    const c = M.cities[hit.i], tx = view.tix.filter((t) => (M.tickets[t].a === hit.i || M.tickets[t].b === hit.i) && !wayOf(t).done);
    toast('<b>' + c.ja + '</b> ' + c.en + (tx.length ? '<br>行き先：' + tx.map(tixName).join('、') : '')); return;
  }
  let r = hit.r; const R = M.routes[r], at = ui.sel >= 0 && hit.list ? hit.list.indexOf(ui.sel) : -1;
  if (at >= 0) { if (at + 1 < hit.list.length) selectRoute(hit.list[at + 1]); else { snd.play('tap'); clearSel(); } return; }      // the same place again: the next line under the finger
  if (R.twin >= 0) { const a = claimInfo(r), b = claimInfo(R.twin); if ((a.why || !a.pays.length) && !b.why && b.pays.length) r = R.twin; }
  if (ui.sel === r) { snd.play('tap'); clearSel(); return; }
  selectRoute(r);
}
function selectRoute(r, o = {}) {
  hideCoach(); snd.play('lift'); Object.assign(ui, { sel: r, pay: o.pay || 0, card: -1, ask: null, hint: o.hint || null, city: -1 }); renderAll();
  lend(); scene.showRoute(r, insetNow());
}
function claim(r) {
  if (!myTurn() || view.step) return;
  const ci = claimInfo(r), p = ci.pays[ui.pay] || ci.pays[0];
  if (ci.why || !p) { snd.play('deny'); clearSel(); return; }
  act({ t: 'claim', r, c: p.c, k: p.k });
}
/* the part of the map window that a panel covers right now */
function insetNow() {
  const w = rect($('#window')); let bottom = 0;
  [$('#panel'), $('#layer .sheet'), $('#finale')].forEach((el) => { if (!el || el.hidden) return; const r = rect(el), tr = getComputedStyle(el).transform; if (tr && tr !== 'none') r.y -= new DOMMatrix(tr).m42; if (r.h && r.x < w.x + w.w - 8 && r.y < w.y + w.h) bottom = Math.max(bottom, w.y + w.h - r.y); });
  return { bottom: Math.min(bottom, w.h * 0.8), right: 18 };
}

/* above a sheet: the whole map when it still has a readable size there, otherwise the part that matters */
function showAbove(pts, near) { const at = insetNow(); return scene.fits(at).k > Math.min(0.945, 11.62 / scene.whole) ? scene.overview(at) : scene.focusPoints(pts, at, near); }

/* ================================================================ a hint: what a good player would do, and why */
function hintText(h) {
  const w = h.why, T = (t) => '「' + tixName(t) + '」';
  if (w.k === 'done') return T(w.t[0]) + 'が達成できます';
  if (w.k === 'way') return T(w.t) + 'へ近づく線路です';
  if (w.k === 'detour') return T(w.t) + 'へ。遠回りでも＋' + w.pts + '点の道です';
  if (w.k === 'any') return 'よく使う色を集めておきます';
  if (w.k === 'points') return w.last ? 'いま一番点になる線路です' : '長い線路で＋' + w.pts + '点';
  if (w.k === 'card') return routeName(w.r) + 'に' + (w.miss > 1 ? 'あと' + w.miss + '枚ほしい色' : 'あと1枚です');
  if (w.k === 'loco') return 'SLは何色にも使えます';
  if (w.k === 'deck') return '表にほしい色がないので山札';
  if (w.k === 'tickets') return 'チケットは全部達成。もう1枚ねらえます';
  return 'これがよさそうです';
}
function askHint() {
  if (!myTurn()) return; snd.play('tap');
  if (ui.hint) { Object.assign(ui, { hint: null, sel: -1, card: -1, ask: null }); renderAll(); return; }
  const h = P.hint(view); if (!h) return;
  Object.assign(ui, { sel: -1, card: -1, ask: null, tix: -1, color: -1 });
  if (h.a.t === 'claim') { const ps = (ui.hint = h, claimInfo(h.a.r).pays), i = ps.findIndex((p) => p.c === h.a.c && p.k === h.a.k); selectRoute(h.a.r, { hint: h, pay: Math.max(0, i) }); return; }
  ui.hint = h;
  if (h.a.t === 'card') Object.assign(ui, { card: h.a.i, cardC: h.a.i === DECK ? -1 : view.face[h.a.i], ply: view.ply });
  if (h.a.t === 'tickets') ui.ask = 'tickets';
  snd.play('lift'); renderAll();
}

/* ================================================================ matches */
let matchSeq = 0;
const myName = () => prefs.name || 'あなた';
const newSeries = (n) => ({ games: 0, wins: new Array(n).fill(0), first: -1 });
function nextFirst(s, n) { s.first = s.first < 0 ? Math.floor(Math.random() * n) : (s.first + 1) % n; return s.first; }
function colorsFor(wants) {          // everybody gets the colour they like if it is free
  const out = [], free = [0, 1, 2, 3, 4];
  wants.forEach((w, i) => { const k = free.indexOf(w); if (k >= 0) { out[i] = w; free.splice(k, 1); } });
  wants.forEach((w, i) => { if (out[i] == null) out[i] = free.shift(); });
  return out;
}
function castFor(n) { const face = prefs.face, list = prefs.cast.map((i) => CAST[i]); const out = list.filter((c) => c.face !== face).concat(list.filter((c) => c.face === face)); return out.slice(0, n); }
function startSolo(again) {
  const old = again && match && match.mode === 'cpu' ? match : null, n = old ? old.players.length : prefs.count, level = old ? old.level : prefs.level, len = old ? old.s.len || 45 : prefs.len;
  let players;
  if (old) players = old.players.map((p) => ({ ...p }));
  else {
    const cs = castFor(n - 1), col = colorsFor([prefs.color].concat(cs.map(() => -1)));
    players = [{ nm: myName(), kind: 'me', cpu: 0, color: col[0], face: prefs.face }].concat(cs.map((c, i) => ({ nm: c.nm, kind: 'cpu', cpu: level, color: col[i + 1], face: c.face, style: c.style })));
  }
  const series = old ? old.series : newSeries(n), s = E.newGame({ n, first: nextFirst(series, n), trains: len });
  log = [];
  beginMatch({ mode: 'cpu', id: ++matchSeq, s, me: 0, players, level, series, alive: true, cpuBusy: false }, E.viewFor(s, 0));
  saveSolo();
}
function resumeSolo() {
  const d = store.get('save', null);
  if (!d || !d.s || d.s.phase === 'over') { store.del('save'); return false; }
  log = (d.log || []).map((l) => (typeof l === 'string' ? { p: -1, h: esc(l) } : l));
  const players = d.players.map((p, i) => { const c = castBy(p.nm); return Object.assign({ face: i ? (c ? c.face : FACE_IDS[i]) : prefs.face, style: c && p.kind === 'cpu' ? c.style : undefined }, p); });
  beginMatch({ mode: 'cpu', id: ++matchSeq, s: d.s, me: 0, players, level: d.level, series: d.series || newSeries(d.s.n), alive: true, cpuBusy: false }, E.viewFor(d.s, 0));
  toast('前回の続きから始めます', 'good');
  return true;
}
function saveSolo() {
  const m = match; if (!m || m.mode !== 'cpu') return;
  if (m.s.phase === 'over') { store.del('save'); return; }
  store.set('save', { v: 2, s: m.s, players: m.players.map((p) => ({ nm: p.nm, kind: p.kind, cpu: p.cpu, color: p.color, face: p.face, style: p.style })), level: m.level, series: m.series, log: log.slice(0, 40), at: Date.now() });
}
function beginMatch(m, v) {
  if (match && match !== m) { match.alive = false; clearTimeout(match.awayTimer); }
  stopAttract(); match = m; queue.length = 0; presenting = false; ff = false; skip = false; setPace();
  ui = freshUi(); m.busySay = 0; [did, late].forEach((o) => Object.keys(o).forEach((k) => delete o[k]));
  closeLayer(); hideScreens(); hideCoach(); document.body.classList.remove('counting'); $('#finale').hidden = true; $('#moment').hidden = true; $('#bubbles').innerHTML = ''; $('#stampPad').hidden = true; $('#fly').innerHTML = ''; fx.clear();
  document.body.classList.add('ingame'); musicTab(false); snd.setMood('game'); stayAwake(true);
  view = v; flapText = ''; slots.forEach((s) => { s._away = false; });
  scene.setSeatColors(m.players.map((pl) => pl.color));
  scene.pose({ free: false, lean: 0, orbit: 0 }); layout(); renderAll();
  scene.setView(v, { force: true }); layout();
  hand = null; if (v.phase === 'play') focusHome(false);
  if (m.mode === 'cpu' && v.phase === 'setup') setTimeout(() => { if (match === m) m.players.forEach((pl, p) => { if (pl.kind === 'cpu' && p === 1 + Math.floor(Math.random() * (m.players.length - 1))) say(p, lineOf(pl.nm, 'start')); }); }, 700);
  if (v.phase === 'setup') setTimeout(() => { if (match === m) maybeOpenTickets(); }, dur(350));
  afterIdle();
}
/* at rest the whole map is in the window, so nothing is ever outside it; closeUp goes to the part the tickets lie in */
const there = (to) => { const c = scene.cam2; return Math.hypot(c.tx - to.tx, c.tz - to.tz) < 0.3 && Math.abs(c.zoom - to.zoom) < 0.03; };
function focusHome(animate) { const B = M.BOX; return animate && there({ zoom: scene.base, tx: (B.x0 + B.x1) / 2, tz: (B.y0 + B.y1) / 2 }) ? Promise.resolve() : scene.home(animate); }
function closeUp() {
  const pts = []; view.tix.forEach((t) => { if (!wayOf(t).done) pts.push(M.tickets[t].a, M.tickets[t].b); }); if (pts.length < 2) view.pl[view.me].routes.forEach((r) => pts.push(M.routes[r].a, M.routes[r].b));
  const B = M.BOX, ends = (k) => { const v = pts.length ? pts.map((i) => M.cities[i][k]) : [B[k + 0], B[k + 1]]; return [Math.min(...v), Math.max(...v)]; }, [x0, x1] = ends('x'), [z0, z1] = ends('y');
  // as large as fits all of them, with room for their names, but always a clear step closer
  const q = scene.seen(1), zoom = Math.max(1.5, Math.min(2.2, 2 * q.x * q.s / ((x1 - x0) * q.s + 60), 2 * q.z * q.v / ((z1 - z0) * q.v + 80)));
  return scene.glide(scene.tidy({ zoom, tx: (x0 + x1) / 2, tz: (z0 + z1) / 2 }), 480);
}

/* the local player acts */
function act(a) {
  const m = match; if (!m || !view) return;
  snd.unlock(); Object.assign(ui, { sel: -1, card: -1, ask: null, color: -1, hint: null, city: -1, pay: 0, pick: null, lines: null }); hideCoach();
  if (m.mode === 'guest') {
    m.waiting = true; renderAll(); m.link.send({ k: 'act', a, ply: view.ply }); clearTimeout(m.waitTo);
    m.waitTo = setTimeout(() => { if (match === m && m.waiting) { m.waiting = false; renderAll(); toast('部屋をつくった人からの返事がありません', 'bad'); } }, 9000);
    return;
  }
  const r = E.apply(m.s, Object.assign({}, a, { p: m.me }));
  if (!r.ok) { snd.play('deny'); toast('その手は打てません', 'bad'); renderAll(); return; }
  deliver(m, r.ev);
}
function deliver(m, ev) {
  if (m.s.phase === 'over' && !m.scored) { m.scored = true; m.series.games++; m.s.result.winners.forEach((p) => { m.series.wins[p] += 1 / m.s.result.winners.length; }); }
  enqueue(m, E.viewFor(m.s, m.me), E.eventsFor(ev, m.me));
  if (m.mode === 'host') sendUpdates(m, ev);
  if (m.mode === 'cpu') saveSolo();
}

/* ================================================================ CPUs (and players who dropped out of an online game) */
let worker = null, workerFailed = false, workerSeq = 0;
const workerWait = new Map();
function cpuChoose(v, level, style) {
  const seed = (Math.random() * 4294967296) >>> 0;
  const here = () => AI.choose(v, Math.min(3, level), E.mulberry32(seed), style);
  if (!workerFailed && typeof Worker !== 'undefined') {
    try {
      if (!worker) {
        worker = new Worker('cpu-worker.js?v=20270101');
        worker.onmessage = (e) => { const r = workerWait.get(e.data.id); if (r) { workerWait.delete(e.data.id); r(e.data.a); } };
        worker.onerror = () => { workerFailed = true; workerWait.forEach((r) => r(undefined)); workerWait.clear(); };
      }
      const id = ++workerSeq;
      return new Promise((res) => {
        let done = false;
        const finish = (a) => { if (done) return; done = true; workerWait.delete(id); res(a == null ? here() : a); };
        workerWait.set(id, finish); setTimeout(() => finish(undefined), 9000);
        worker.postMessage({ id, view: v, level, seed, style });
      });
    } catch (e) { workerFailed = true; }
  }
  return new Promise((res) => setTimeout(() => res(here()), 0));
}
function afterIdle() {
  const m = match; if (!m || !m.alive || presenting || !view || m.mode === 'guest') return;
  if (m.s.phase === 'setup') { m.players.forEach((pl, p) => { if (p !== m.me && !m.s.pl[p].ready && (pl.kind === 'cpu' || (pl.kind === 'guest' && (pl.here === false || pl.sub)))) setupStep(m, p); }); return; }
  if (m.s.phase !== 'play') return;
  const p = m.s.turn, pl = m.players[p]; if (p === m.me) return;
  if (pl.kind === 'cpu') cpuStep(m); else if (pl.kind === 'guest' && (pl.here === false || pl.sub)) awayStep(m, p);
}
async function setupStep(m, p) {
  m.setupBusy = m.setupBusy || {}; if (m.setupBusy[p]) return; m.setupBusy[p] = true;
  const pl = m.players[p], a = await cpuChoose(E.viewFor(m.s, p), pl.cpu || 2, pl.style);
  await wait(400 + p * 300); m.setupBusy[p] = false;
  if (match !== m || !m.alive || m.s.phase !== 'setup' || m.s.pl[p].ready) return;
  let r = a ? E.apply(m.s, Object.assign({}, a, { p })) : { ok: false };
  if (!r.ok) r = E.apply(m.s, { p, t: 'keep', keep: m.s.pl[p].offer.slice(0, 2) });
  deliver(m, r.ev);
}
async function cpuStep(m, levelFor) {
  if (m.cpuBusy || !m.alive || m.s.phase !== 'play') return;
  const p = m.s.turn, pl = m.players[p]; m.cpuBusy = true; renderBar();
  const t0 = performance.now(), a = await cpuChoose(E.viewFor(m.s, p), levelFor || pl.cpu || 2, pl.style);
  const rest = dur(m.s.step ? 240 : 520) - (performance.now() - t0); if (rest > 0) await sleep(rest);
  m.cpuBusy = false;
  if (match !== m || !m.alive || m.s.phase !== 'play' || m.s.turn !== p || (pl.kind === 'guest' && pl.here !== false && !pl.sub)) return;
  let r = a ? E.apply(m.s, Object.assign({}, a, { p })) : { ok: false };
  if (!r.ok) { console.warn('CPU move rejected', a, r.err); r = E.apply(m.s, Object.assign({}, E.legalActions(m.s)[0], { p })); }
  deliver(m, r.ev);
}
function awayStep(m, p) {
  const pl = m.players[p]; if (pl.sub) { cpuStep(m, 2); return; } if (m.awayTimer) return;
  m.awayTimer = setTimeout(() => {
    m.awayTimer = null; if (match !== m || !m.alive || pl.here !== false) return;
    pl.sub = true; toast(esc(pl.nm) + 'さんの番は、CPUが代わりに打ちます', '', 3400); sendUpdates(m, []); renderAll(); afterIdle();
  }, TEST ? 1500 : 12000);
  renderBar();
}

/* ================================================================ presenter */
function enqueue(m, finalView, ev, reset) { queue.push({ m, finalView, ev, reset }); if (!presenting) pump(); }
async function pump() {
  presenting = true; renderAll();
  while (queue.length) {
    const u = queue.shift(); if (u.m !== match) continue;
    try { await presentOne(u); } catch (e) { console.error(e); view = u.finalView; slots.forEach((s) => { s._away = false; }); scene.setView(view, { force: true }); }
  }
  presenting = false;
  if (!view || !match) return;
  if (view.phase === 'play' && view.turn === view.me && ff) setFF(false);
  renderAll(); maybeOpenTickets(); afterIdle();
  if (view.phase === 'play' && view.turn === view.me && !view.step) setTimeout(nextTip, 500);
}
async function presentOne(u) {
  if (!view || u.reset) { view = u.finalView; scene.setView(view, { force: true }); renderAll(); return; }
  for (let i = 0; i < u.ev.length; i++) {
    const e = u.ev[i], next = u.ev[i + 1]; presentStep = e.k + ' ' + JSON.stringify(e).slice(0, 80);
    // the replacement card is turned while the taken one is still on its way
    if (e.k === 'take' && e.i !== DECK && next && next.k === 'refill' && next.i === e.i) {
      const a = animate(e, view); await wait(190); if (match !== u.m) return;
      view = E.reduceView(view, e); renderPlayers(); renderMarket(); renderHand(true);
      const b = animate(next, view); await Promise.all([a, b]); if (match !== u.m) return;
      view = E.reduceView(view, next); i++;
    } else { await animate(e, view); if (match !== u.m) return; view = E.reduceView(view, e); }
    presentStep = 'after ' + e.k; scene.setView(view); renderAll();
  }
  view = u.finalView; scene.setView(view); renderAll();
  if (view.phase === 'over' && !u.m.shownOver) { u.m.shownOver = true; await runFinale(false); }
}
/* what happens to the row of cards is told on the row itself */
function rowNote(html, ms) { const el = $('#market .mnote'), id = (el._id || 0) + 1; el._id = id; el.innerHTML = html; el.hidden = false; setTimeout(() => { if (el._id === id) el.hidden = true; }, Math.max(1100, dur(ms))); }
const chipEl = (p) => document.querySelector('.pl[data-p="' + p + '"]');
const seatRect = (p) => { const el = chipEl(p); if (!el) return { x: innerWidth / 2, y: 20, w: 24, h: 32 }; const r = rect(el.querySelector('.pl-f') || el); return { x: r.cx - 11, y: r.cy - 14, w: 22, h: 29 }; };
/* a card or ticket on its way (page pixels) */
function fly(o) {
  const el = document.createElement('div'), f = o.from, t = o.to, d = dur(o.d || 420), k = t.w / f.w;
  el.className = 'fl'; el.style.cssText = 'width:' + f.w + 'px;height:' + f.h + 'px;transform-origin:0 0';
  const size = ';width:100%;height:100%;--cw:' + f.w + 'px';
  el.innerHTML = '<div class="fl-in">' + (o.ticket ? '<div class="tkb"></div>' : '<div class="tc c' + (o.c == null ? 'x' : o.c) + '" style="' + (o.c == null ? '' : cardVars(o.c)) + size + '">' + (o.c == null ? '' : cardFace(o.c)) + '</div><div class="tc back" style="' + size.slice(1) + '"><span class="tc-in"></span></div>') + '</div>';
  $('#fly').appendChild(el);
  const arc = o.arc == null ? 34 : o.arc, mid = { x: (f.x + t.x) / 2, y: (f.y + t.y) / 2 - arc }, op = o.fade ? [1, 1, 0] : [1, 1, 1];
  const a = el.animate([{ transform: `translate(${f.x}px,${f.y}px) scale(1)`, opacity: op[0] }, { transform: `translate(${mid.x}px,${mid.y}px) scale(${(1 + k) / 2 * 1.1})`, opacity: op[1], offset: 0.52 }, { transform: `translate(${t.x}px,${t.y}px) scale(${k})`, opacity: op[2] }], { duration: d, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
  if (!o.ticket) { const u0 = o.up0 === false ? 180 : 0, u1 = o.up1 === false ? 180 : 0; el.firstChild.animate([{ transform: `rotateY(${u0}deg)` }, { transform: `rotateY(${u1}deg)` }], { duration: d, easing: 'ease-in-out', fill: 'forwards' }); }
  return Promise.race([a.finished.catch(() => {}), sleep(d + 300)]).then(() => el.remove());
}
/* what another player just did stands in their own plate for a moment, in place of the trains left: nothing lies on the map */
const did = {};
function showDid(p, html, ms = 2600) {
  const hold = Math.max(900, ms / Math.min(2.2, pace())), d = did[p] = { html }; if (view) renderPlayers();
  setTimeout(() => { if (did[p] !== d) return; delete did[p]; if (match && view) renderPlayers(); }, hold);
}
/* bubbles by a player's plate: what they say, stamps */
function bubble(p, html, kind, ms = 2600) {
  const box = $('#bubbles'), w = rect($('#window')), wide = document.body.classList.contains('wide'), c = chipEl(p); if (!c) return;
  const key = p + kind; box.querySelectorAll('[data-k="' + key + '"]').forEach((e) => e.remove());
  const el = document.createElement('div'); el.className = 'bub ' + (kind || ''); el.dataset.k = key; el.dataset.p = p; el.style.setProperty('--pi', seat(p).ink); el.innerHTML = html; box.appendChild(el);
  const r = rect(c), b = rect(el), same = [...box.querySelectorAll('[data-p="' + p + '"]')].filter((x) => x !== el && !x.classList.contains('out')).reduce((s, x) => s + x.offsetHeight + 5, 0);
  if (wide && r.x > w.x + w.w - 4 && document.body.classList.contains('roomy')) { const top = Math.max(6, r.cy - w.y - b.h / 2 + same); el.style.right = (top < 70 ? 68 : 10) + 'px'; el.style.top = top + 'px'; }
  else if (wide) { el.style.right = '58px'; el.style.top = 7 + same + 'px'; }
  else { el.style.left = Math.max(6, Math.min(w.w - b.w - 58, r.cx - w.x - b.w / 2)) + 'px'; el.style.top = 7 + same + 'px'; }
  // two people's bubbles never lie on top of each other: the older one leaves
  const me = rect(el); [...box.children].forEach((x) => { if (x === el || x.classList.contains('out')) return; const o = rect(x); if (o.x < me.x + me.w + 3 && o.x + o.w + 3 > me.x && o.y < me.y + me.h && o.y + o.h > me.y) gone(x); });
  setTimeout(() => gone(el), Math.max(700, ms / Math.min(2.2, pace())));
}
const gone = (el) => { el.classList.add('out'); setTimeout(() => el.remove(), 260); };
function say(p, text) { if (!text || !prefs.talk || QUIET || ff || !match) return; const now = performance.now(); if (now - match.busySay < 3200) return; match.busySay = now; snd.play('say'); bubble(p, esc(text), 'talk', 2900); }
function sayOne(p, k, chance) { const pl = match.players[p]; if (pl && pl.kind === 'cpu' && Math.random() < chance) setTimeout(() => { if (match) say(p, lineOf(pl.nm, k)); }, dur(260)); }
function popScore(from, p, text) {
  const el = document.createElement('div'); el.className = 'pop'; el.textContent = text; $('#fly').appendChild(el);
  const c = chipEl(p), t = c ? rect(c.querySelector('.pl-p') || c) : { x: innerWidth / 2, y: 20, w: 30, h: 20, cx: innerWidth / 2, cy: 20 }, d = dur(1000), w = el.offsetWidth, h = el.offsetHeight;
  const at = (x, y, s) => `translate(${x - w / 2}px,${y - h / 2}px) scale(${s})`;
  const a = el.animate([{ transform: at(from[0], from[1], 0.3), opacity: 0 }, { transform: at(from[0], from[1] - 26, 1.25), opacity: 1, offset: 0.22 }, { transform: at(from[0], from[1] - 32, 1), opacity: 1, offset: 0.55 }, { transform: at(t.cx, t.cy, 0.55), opacity: 0.9 }], { duration: d, easing: 'ease-in-out', fill: 'forwards' });
  return Promise.race([a.finished.catch(() => {}), sleep(d + 300)]).then(() => el.remove());
}
const pagePoint = (q) => { const w = rect($('#window')); return [Math.max(w.x + 24, Math.min(w.x + w.w - 24, q[0] + w.x)), Math.max(w.y + 40, Math.min(w.y + w.h - 24, q[1] + w.y))]; };

async function animate(e, v) {
  const me = v.me, mine = e.p === me;
  switch (e.k) {
    case 'take': {
      const from = rect(slots[e.i]), known = e.c >= 0;
      if (e.i !== DECK) { slots[e.i]._away = true; slots[e.i].classList.add('gone'); }
      snd.play('draw'); if (mine) snd.buzz(12);
      if (!mine) {
        const m = match; if (m.drawn && m.drawn.p === e.p && m.drawn.turns === v.turns) m.drawn.l.push(e.i === DECK ? DECKCHIP : chip(e.c)); else m.drawn = { p: e.p, turns: v.turns, l: [e.i === DECK ? DECKCHIP : chip(e.c)] };
        showDid(e.p, m.drawn.l.join(''));
        addLog(e.p, '<b>' + esc(nameOf(e.p)) + '</b>が' + (e.i === DECK ? '山札から1枚' : chip(e.c) + 'を表から') + '取った'); if (e.c === LOCO && e.i !== DECK) sayOne(e.p, 'loco', 0.5);
      } else addLog(e.p, (known ? chip(e.c) : 'カード') + 'を' + (e.i === DECK ? '山札から' : '表から') + '取った');
      if (mine) {
        const t = rect(hands[e.c]); await fly({ from, to: t, c: e.c, up0: e.i !== DECK, up1: true, d: e.i === DECK ? 560 : 430 });
        handShown[e.c]++; renderHand(true); hands[e.c].classList.remove('bump'); void hands[e.c].offsetWidth; hands[e.c].classList.add('bump');
      } else await fly({ from, to: seatRect(e.p), c: known ? e.c : null, up0: e.i !== DECK, up1: e.i !== DECK, d: 460, fade: true, arc: 20 });
      break;
    }
    case 'refill': {
      const s = slots[e.i]; s._away = true; s.classList.add('gone'); snd.play('flip');
      await fly({ from: rect(slots[5]), to: rect(s), c: e.c, up0: false, up1: true, d: 330, arc: 10 }); s._away = false; break;
    }
    case 'wipe': {
      rowNote('SLが3枚出たので、5枚とも入れかえます', 2300); await wait(650); const d = rect(slots[5]);
      await Promise.all([0, 1, 2, 3, 4].filter((i) => v.face[i] >= 0).map((i) => { const f = rect(slots[i]); slots[i]._away = true; slots[i].classList.add('gone'); return fly({ from: f, to: d, c: v.face[i], up1: false, d: 380, fade: true, arc: 8 }); })); break;
    }
    case 'reshuffle': rowNote('山札がなくなり、捨て札を切りなおしました', 2000); snd.play('ticket'); await wait(420); break;
    case 'claim': await animateClaim(e, v); break;
    case 'tdraw': {
      const n = e.ids ? e.ids.length : e.n; snd.play('ticket'); const from = rect($('#actions')), f = { x: from.x, y: from.y, w: 74, h: 34 };
      if (!mine) { const b = rect(slots[5]); await Promise.all(Array.from({ length: n }, (x, i) => wait(i * 90).then(() => fly({ ticket: true, from: { x: b.x, y: b.y, w: 60, h: 28 }, to: { ...seatRect(e.p), h: 12 }, d: 420, fade: true })))); showDid(e.p, icon('ticket') + n + '枚引く'); addLog(e.p, '<b>' + esc(nameOf(e.p)) + '</b>が行き先チケットを' + n + '枚引いた'); }
      else { const t = rect($('#tickets')); await Promise.all(Array.from({ length: n }, (x, i) => wait(i * 90).then(() => fly({ ticket: true, from: f, to: { x: t.x + 14 + i * 40, y: t.y + 6, w: 110, h: 46 }, d: 400 })))); addLog(e.p, '行き先チケットを' + n + '枚引いた'); }
      break;
    }
    case 'tkeep': {
      const n = e.ids ? e.ids.length : e.n;
      if (!mine) { if (v.phase !== 'setup') { showDid(e.p, icon('ticket') + n + '枚残す'); sayOne(e.p, 'ticket', 0.6); } addLog(e.p, '<b>' + esc(nameOf(e.p)) + '</b>が' + n + '枚残した'); }
      else { snd.play('punch'); addLog(e.p, e.ids.map(tixName).join('、') + ' を残した'); }
      if (mine && v.phase === 'play') { hand = null; view = E.reduceView(v, e); await focusHome(true); view = v; }
      await wait(v.phase === 'setup' ? 60 : 220); break;
    }
    case 'start':
      addLog(-1, esc(nameOf(e.p)) + 'から始める'); snd.play('toot'); await moment('<div class="mo-b">出発進行！<small>' + esc(e.p === me ? 'あなた' : nameOf(e.p)) + 'の番から始めます</small></div>', 1150);
      focusHome(true); if (e.p === me) snd.play('turn'); break;
    case 'final':
      snd.play('whistle'); snd.buzz([40, 60, 40]); addLog(-1, '<b>最後の1周</b>（' + esc(nameOf(e.p)) + 'の列車が残り' + v.pl[e.p].trains + '両）');
      await moment('<div class="mo-b">まもなく終点<small>' + esc(nameOf(e.p)) + 'の列車が残り' + v.pl[e.p].trains + '両。全員あと1回ずつです</small></div>', 2300);
      { const cs = match.players.map((pl, p) => p).filter((p) => match.players[p].kind === 'cpu'); if (cs.length) sayOne(cs[Math.floor(Math.random() * cs.length)], 'final', 1); } break;
    case 'turn':
      if (e.p === me) { match.drawn = null; setFF(false); snd.play('turn'); snd.buzz(match.mode === 'cpu' ? 18 : [30, 50, 30]); if (document.hidden) document.title = 'あなたの番です'; await comeBack(); } break;
    case 'pass': showDid(e.p, 'パス'); addLog(e.p, '<b>' + esc(nameOf(e.p)) + '</b>はパス'); await wait(400); break;
  }
}
/* the camera follows what happens; on one's own turn it goes back. hand: null while the whole map is in the window, true while
   the map is where the player's fingers left it, a place while the game has moved the camera away from there */
let hand = null;
const lend = () => { if (hand === true) hand = scene.aim; };
async function comeBack() { if (hand === true) return; if (!hand) { await focusHome(true); return; } const to = hand; hand = true; if (!there(to)) await scene.glide(to, 380); }
async function animateClaim(e, v) {
  const R = M.routes[e.r], mine = e.p === v.me, m = match, own = v.pl[v.me].routes;
  const before = mine ? null : view.tix.filter((t) => { const w = wayOf(t); return !w.done && !w.lost; }).map((t) => ({ t, w: wayOf(t) }));
  if (mine) hand = null; else lend();
  const starts = e.cards.map((c) => (mine ? rect(hands[c]) : seatRect(e.p)));
  await scene.showRoute(e.r, insetNow());
  const p0 = pagePoint(scene.screenOfRoute(e.r)), to = { x: p0[0] - 12, y: p0[1] - 16, w: 24, h: 32 };
  await Promise.all(e.cards.map((c, i) => wait(i * 55).then(() => { if (mine) { handShown[c]--; renderHand(true); } snd.play('flip'); return fly({ from: starts[i], to, c, d: 330, fade: true, arc: mine ? 60 : 20 }); })));
  let lastChug = 0;
  await scene.runTrain(e.r, e.p, (k) => { const n = performance.now(); if (n - lastChug > dur(105) && k < 0.96) { lastChug = n; snd.play('chug'); } if (k === 1) snd.play('clack'); });
  if (R.len >= 5) { snd.play('big'); snd.buzz(mine ? [20, 30, 40] : 0); } else snd.play('score');
  const q = pagePoint(scene.screenOfRoute(e.r)); if (R.len >= 5 && !ff) fx.burst(q[0], q[1], [seat(e.p).hex, '#ffd23e', '#ffffff'], 18 + R.len * 3, { v: 260 });
  const pop = popScore(q, e.p, '+' + e.pts); addLog(e.p, (mine ? '' : '<b>' + esc(nameOf(e.p)) + '</b>が') + routeName(e.r) + 'に敷いた（' + R.len + '両・<b>＋' + e.pts + '点</b>）');
  await (mine ? wait(520) : Promise.race([pop, wait(700)]));
  if (match !== m) return;
  if (!mine) {
    if (R.len >= 5) sayOne(e.p, 'long', 0.75); else sayOne(e.p, 'claim', 0.22);
    // was that on my way?
    const v2 = E.reduceView(v, e); let worst = null;
    before.forEach(({ t, w }) => { if (!w.lay.some((r) => r === e.r || M.routes[r].twin === e.r)) return; const w2 = P.ticket(v2, t), d = w2.lost ? 99 : w2.trains - w.trains; if (d > 0 && (!worst || d > worst.d)) worst = { t, d, lost: w2.lost }; });
    if (worst) { snd.play('fail'); snd.buzz([60, 40, 60]); if (worst.lost) toast('道がふさがれて、<b class="nb">' + tixName(worst.t) + '</b><span class="nb">はもうつなげません</span>', 'bad', 4200); else { view = v2; tellLate(worst.t, worst.d); view = v; } await wait(500); }
    return;
  }
  // tickets this line has finished
  const after = own.concat([e.r]), done = v.tix.filter((t) => { const T = M.tickets[t]; return !E.connected(own, T.a, T.b) && E.connected(after, T.a, T.b); });
  view = E.reduceView(v, e); scene.setView(view); renderPlayers(); renderHand();
  for (const t of done) { await ticketDone(t, after); if (match !== m) return; }
  if (done.length) { await focusHome(true); if (match !== m) return; }
  const cpus = m.players.map((pl, p) => p).filter((p) => m.players[p].kind === 'cpu');
  if (cpus.length) { const p = cpus[Math.floor(Math.random() * cpus.length)]; if (done.length) sayOne(p, 'youDone', 0.8); else if (R.len >= 5) sayOne(p, 'youLong', 0.6); else { const near = cpus.find((c) => view.pl[c].routes.some((r) => [R.a, R.b].includes(M.routes[r].a) || [R.a, R.b].includes(M.routes[r].b))); if (near != null) sayOne(near, 'near', 0.3); } }
  view = v;      // the caller steps the view itself
}
/* a finished ticket: the train rides it from end to end, then the ticket is punched */
async function ticketDone(t, routes) {
  const T = M.tickets[t], hops = P.ownWay(routes, T.a, T.b), lit = [];
  Object.assign(ui, { glow: [], pick: [t], only: hops.map((h) => h.r) }); renderMarks();
  const box = $('#moment'), d = rect($('#market'));      // the card lies on the desk, so the whole ride is in sight
  Object.assign(box.style, { top: d.y - 2 + 'px', left: d.x + 'px', right: innerWidth - d.x - d.w + 'px' });
  if (!scene.isOverview()) await scene.focusPoints(hops.flatMap((h) => scene.routePoints(h.r)), {}, 2.4, 420); snd.play('toot');
  box.innerHTML = '<div class="mo-t"><div class="mo-c">' + city(T.a) + '<br><em>→</em>' + city(T.b) + '</div><div class="mo-p">' + T.pts + '</div></div>'; box.hidden = false;
  let chug = 0; const iv = setInterval(() => { if (chug++ < 40) snd.play('chug'); }, dur(120));
  await scene.ride(hops, view.me, { size: scene.scale() < 18 ? 2.4 : 1.9, onLeg: (i) => { lit.push(hops[i].r); ui.glow = lit.slice(); renderMarks(); } }); clearInterval(iv);
  const card = box.firstChild; if (card) { snd.play('punch'); await wait(160); card.insertAdjacentHTML('beforeend', '<div class="mo-s">達成</div>'); snd.play('stamp'); snd.buzz([25, 40, 60]); renderTickets(); const r = rect(card); fx.burst(r.x + r.w - 90, r.cy, ['#ffffff', '#ffd23e', seat(view.me).hex, '#0a8fb0'], 34, { v: 330 }); }
  snd.play('done'); await wait(1250); if (card) card.classList.add('out'); await wait(240);
  box.hidden = true; box.innerHTML = ''; Object.assign(ui, { glow: null, pick: null, only: null }); renderMarks();
}
async function moment(html, ms) { const box = $('#moment'), w = rect($('#window')); Object.assign(box.style, { top: w.y + w.h * 0.36 + 'px', left: '', right: '' }); box.innerHTML = html; box.hidden = false; await wait(ms); box.hidden = true; box.innerHTML = ''; }

/* ================================================================ tickets */
function maybeOpenTickets() { if (view && match && view.offer && !$('#layer .sheet') && (view.phase === 'setup' || (view.step && view.step.k === 'tix' && view.turn === view.me))) openChoose(); }
function openChoose() {
  if (!view || !view.offer || !match) return;
  const offer = view.offer.slice(), min = Math.min(view.keepMin || 1, offer.length), pick = new Set(), m = match; let lookAt = -1;
  const info = new Map(offer.map((t) => [t, P.ticket(view, t)]));
  const show = () => { const chosen = [...pick]; ui.pick = chosen.length ? chosen : offer; const T = chosen.length ? P.together(view, chosen) : null; ui.lines = T ? T.lay : []; ui.tix = -1; renderMarks(); };
  const l = openLayer(sheet(view.phase === 'setup' ? '行き先を<b>2枚以上</b>えらぶ' : '残す行き先をえらぶ（1枚以上）', offer.map((t) => {
    const T = M.tickets[t], w = info.get(t);
    return '<button class="bt" data-t="' + t + '" aria-pressed="false"><span class="hole">' + icon('check') + '</span><span><span class="c">' + nb(T.a) + '<em>→</em>' + nb(T.b) + '</span><br><span class="i">' + (w.done ? '<span class="ok">もうつながっています</span>' : w.lost ? '<span class="ng">つなげる道がありません</span>' : '近道は' + (w.own.length ? 'あと' : '') + w.trains + '両') + '</span></span><span class="p">' + T.pts + '<small>点</small></span></button>';
  }).join(''), '<span class="sum"></span><button class="btn main" id="tkOk"></button>', { b: 'tl', cls: 'choose' }), { peek: true, onClose: () => { ui.pick = null; ui.lines = null; if (view) renderAll(); } });
  const foot = () => {
    const left = min - pick.size, ok = l.querySelector('#tkOk'), T = pick.size || view.tix.length ? P.together(view, [...pick]) : null, have = view.pl[view.me].trains;
    l.querySelector('.sum').innerHTML = pick.size ? '<span>列車</span><b' + (T.trains > have * 0.9 ? ' class="ng"' : '') + '>' + T.trains + '</b><span>／' + have + '両</span>' : '<span class="nb">タップすると</span> <span class="nb">地図に近道が出ます</span>';
    ok.disabled = left > 0; ok.textContent = left > 0 ? 'あと' + left + '枚' : 'この' + pick.size + '枚にする';
    l.querySelectorAll('.bt').forEach((b) => { const t = Number(b.dataset.t); b.setAttribute('aria-pressed', String(pick.has(t))); b.classList.toggle('look', lookAt === t && !pick.has(t)); });
  };
  l.querySelectorAll('.bt').forEach((b) => { b.onclick = () => {
    const t = Number(b.dataset.t); if (pick.has(t)) { pick.delete(t); snd.play('tap'); } else { pick.add(t); snd.play('ticket'); } lookAt = t; show(); foot();
    const see = pick.size ? [...pick] : [t], pts = see.flatMap((x) => [M.tickets[x].a, M.tickets[x].b]).map((i) => [M.cities[i].x, M.cities[i].y]); see.forEach((x) => info.get(x).hops.forEach((h) => scene.routePoints(h.r).forEach((q) => pts.push(q)))); showAbove(pts, 1.4);
  }; });
  l.querySelector('#tkOk').onclick = () => { if (pick.size < min || match !== m) return; const keep = offer.filter((t) => pick.has(t)); layerClose = null; closeLayer(); ui.pick = null; ui.lines = null; act({ t: 'keep', keep }); };
  show(); foot(); squeeze([...l.querySelectorAll('.bt .c')].map((c) => c.parentNode));
  showAbove(offer.flatMap((t) => [M.tickets[t].a, M.tickets[t].b]).map((i) => [M.cities[i].x, M.cities[i].y]), 1.3);
}
function openMyTickets() {
  if (!view) return; const list = view.tix.map((t) => ({ t, w: wayOf(t) })); let plus = 0, minus = 0; list.forEach(({ t, w }) => { if (w.done) plus += M.tickets[t].pts; else minus += M.tickets[t].pts; });
  const rank = (x) => (x.w.done ? 1 : x.w.lost ? 2 : 0); list.sort((a, b) => rank(a) - rank(b));
  const l = openLayer(sheet('あなたの行き先チケット', list.length ? list.map(({ t, w }) => { const T = M.tickets[t]; return '<button class="bt no' + (w.done ? ' done' : w.lost ? ' lost' : '') + '" data-t="' + t + '"><span><span class="c">' + nb(T.a) + '<em>→</em>' + nb(T.b) + '</span><br><span class="i">' + (w.done ? '<span class="ok">達成</span>' : w.lost ? '<span class="ng">もうつなげません</span>' : 'あと' + w.lay.length + '本・' + w.trains + '両') + '</span></span><span class="p">' + (w.done ? '＋' : '') + T.pts + '</span></button>'; }).join('') : '<p class="note">まだありません。</p>', '<span class="note">達成 <b>＋' + plus + '点</b>' + (minus ? '　残りを落とすと <b>−' + minus + '点</b>' : '') + '</span>', { b: 'tl' }), { peek: true });
  l.querySelectorAll('.bt').forEach((b) => { b.onclick = () => { closeLayer(); const t = Number(b.dataset.t); ui.tix = -1; tapTicket(t); }; });
}
/* every free line in one list, in the order the player likes: what helps the tickets, by colour, by points. What can be laid
   now comes first; while the list is open the map marks those lines too */
const SORTS = [['good', 'おすすめ順'], ['col', '色の順'], ['pts', '点の順']];
const sameTwin = (o, i, all) => { const R = M.routes[o.r]; return !(R.twin >= 0 && M.routes[R.twin].col === R.col && all.some((x, j) => j < i && x.r === R.twin)); };
function freeLines() {
  const pay = options(), has = new Set(pay.map((o) => o.r)), c = cached(); if (!c.all) c.all = P.overall(view);
  const way = new Set(c.all.lay.map((r) => AI.pairOf[r])), trains = view.pl[view.me].trains;
  const rest = M.routes.map((R, r) => ({ r, R })).filter((x) => P.open(view, x.r) && !has.has(x.r)).map(({ r, R }) => ({ r, pts: E.SCORE[R.len], plan: way.has(AI.pairOf[r]), gain: [], lack: P.lacking(view.hand, R), no: trains < R.len ? 'trains' : 'cards' }));
  return { now: pay.filter(sameTwin), later: rest.filter(sameTwin) };
}
function openOptions() {
  if (!view || !view.hand || view.phase !== 'play') return; snd.play('tap'); hideCoach(); Object.assign(ui, { sel: -1, card: -1, ask: null, hint: null, color: -1, tix: -1, city: -1 });
  const { now, later } = freeLines(), len = (o) => M.routes[o.r].len, byPts = (a, b) => len(b) - len(a) || a.r - b.r, near = (a, b) => b.plan - a.plan || a.lack - b.lack || byPts(a, b);
  const row = (o) => {
    const R = M.routes[o.r], pay = o.no ? null : claimInfo(o.r).pays[0], c = R.col, tags = [];
    if (o.gain.length) tags.push('<span class="t ok">チケット達成</span>'); else if (o.plan) tags.push('<span class="t">近道</span>');
    if (o.no) tags.push('<span class="w">' + (o.no === 'trains' ? '列車が足りない' : 'あと' + o.lack + '枚') + '</span>'); else if (pay && (c === GRAY || pay.k)) tags.push(payHTML(pay, R));
    return '<button class="op' + (o.no ? ' no' : '') + '" data-r="' + o.r + '"><span class="sq ' + (c === GRAY ? 'gray' : 'c' + c) + '"' + (c < 8 ? ' style="' + cardVars(c) + '"' : '') + '><i>' + (c === GRAY ? '灰' : COLORS[c].kanji) + '</i>' + R.len + '</span><span class="c">' + nb(R.a) + '<em>―</em>' + nb(R.b) + '</span>' + (tags.length ? '<span class="k">' + tags.join('') + '</span>' : '') + '<span class="p">' + o.pts + '<small>点</small></span></button>';
  };
  const part = (h, l, c) => (l.length ? '<h4' + (c != null ? ' data-c="' + c + '"' : '') + '>' + h + '<small>' + l.length + '本</small></h4>' + l.map(row).join('') : '');
  const show = () => {
    if (prefs.sort === 'col') return [0, 1, 2, 3, 4, 5, 6, 7, GRAY].map((c) => { const of = (o) => M.routes[o.r].col === c, l = now.filter(of).sort(byPts).concat(later.filter(of).sort((a, b) => a.lack - b.lack || byPts(a, b))); return part(chip(c) + (c === GRAY ? '好きな1色で敷ける線路' : 'の線路'), l, c); }).join('');
    if (prefs.sort === 'pts') return part('いま敷ける線路', now.slice().sort(byPts)) + part('カードが足りない線路', later.slice().sort(byPts));
    const good = now.filter((o) => o.gain.length || o.plan), other = now.filter((o) => !good.includes(o)).sort(byPts);
    return part('チケットに近づく線路', good) + part(good.length ? 'ほかの敷ける線路' : 'いま敷ける線路', other) + part('カードが足りない線路', later.slice().sort(near));
  };
  const l = openLayer(sheet('空いている線路', '<div class="ol"></div>', null, { max: '64%', bar: '<div class="sheet-t"><div class="seg" id="opSort" aria-label="並べ方">' + SORTS.map(([v, x]) => '<button data-v="' + v + '">' + x + '</button>').join('') + '</div><div class="cols" id="opCols"></div></div>' }), { peek: true, onClose: () => { ui.lay = false; if (view) renderAll(); } });
  const fill = () => {
    l.querySelector('.ol').innerHTML = show(); l.querySelector('.sheet-b').scrollTop = 0;
    l.querySelectorAll('#opSort button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === prefs.sort)));
    // by colour: a tap on a colour goes to its lines
    const cols = l.querySelector('#opCols'), heads = [...l.querySelectorAll('.ol h4[data-c]')]; cols.hidden = !heads.length;
    cols.innerHTML = heads.map((h) => { const c = Number(h.dataset.c); return '<button class="' + (c === GRAY ? 'gray' : 'c' + c) + '" data-c="' + c + '"' + (c < 8 ? ' style="' + cardVars(c) + '"' : '') + ' aria-label="' + (c === GRAY ? '灰色' : COLOR_NAME[c]) + 'の線路へ">' + (c === GRAY ? '灰' : COLORS[c].kanji) + '</button>'; }).join('');
    cols.querySelectorAll('button').forEach((b) => { b.onclick = () => { snd.play('tap'); const box = l.querySelector('.sheet-b'), h = heads.find((x) => x.dataset.c === b.dataset.c); box.scrollTo({ top: h.offsetTop - box.offsetTop - 6, behavior: RM || TEST ? 'auto' : 'smooth' }); }; });
    l.querySelectorAll('.op').forEach((b) => { b.onclick = () => { closeLayer(); selectRoute(Number(b.dataset.r)); }; });
  };
  l.querySelectorAll('#opSort button').forEach((b) => { b.onclick = () => { snd.play('flip'); pref('sort', b.dataset.v); fill(); }; });
  fill(); ui.lay = true; renderAll();
}

/* ================================================================ the last count */
let finaleRun = 0;
async function runFinale(again) {
  const res = view && view.result, m = match; if (!res) return; const run = ++finaleRun, live = () => match === m && finaleRun === run;
  snd.setMood('title'); setFF(false); skip = false; setPace(); closeLayer(); Object.assign(ui, freshUi()); hideCoach();
  if (!again) { snd.play('whistle'); await moment('<div class="mo-b">終点です<small>' + (res.why === 'stuck' ? '全員がパスしたので、ここで終わります' : '行き先チケットを開いて計算します') + '</small></div>', 1500); if (!live()) return; }
  const box = $('#finale'), top = Math.max(...res.rows.map((r) => r.route + r.plus + r.bonus), 1), pct = (n) => (n / top * 100).toFixed(1) + '%';
  const rowsOrder = again ? res.order : seatOrder();
  box.innerHTML = '<div class="fi-h"><h3>最後の計算</h3><button class="btn" id="fiX">' + (again ? '地図を見る' : '先へ') + '</button></div><div class="fi-b">' + rowsOrder.map((p) => '<button class="fr" data-p="' + p + '" style="--pc:' + seat(p).hex + '">' + faceSVG(faceOf(p)) + '<span class="nm">' + esc(nameOf(p)) + '</span><span class="tot">0</span><span class="bar"><i class="r"></i><i class="t"></i><i class="l"></i></span><span class="now-l">　</span><span class="ts"></span></button>').join('') + '</div>';
  box.hidden = false; const row = (p) => box.querySelector('.fr[data-p="' + p + '"]'), tot = {}, set = (p, n) => { tot[p] = n; row(p).querySelector('.tot').textContent = n; };
  // one line under each name says what is being counted; at the end it sums up, and a tap opens the tickets
  const line = (p, h) => { row(p).querySelector('.now-l').innerHTML = h; }, sums = (r, lng) => '<span>線路 <b>' + r.route + '</b></span><span>チケット <b>＋' + r.plus + (r.minus ? ' −' + r.minus : '') + '</b></span>' + (lng && r.bonus ? '<span class="ln">最長 <b>＋10</b></span>' : '');
  $('#fiX').onclick = () => { if (again || box._done) { closeFinale(); return; } skip = true; setPace(); };
  if (again) { skip = true; setPace(); }
  document.body.classList.add('counting'); renderAll(); const fit = () => { coverNow(); scene.overview(insetNow()); }; fit(); await wait(300); if (!live()) return;
  // the points already on the board
  res.rows.forEach((r) => { row(r.p).querySelector('.r').style.width = pct(r.route); line(r.p, '<span>線路 <b>' + r.route + '</b></span>'); });
  const maxR = Math.max(...res.rows.map((r) => r.route)); for (let k = 1; k <= 12; k++) { res.rows.forEach((r) => set(r.p, Math.round(r.route * k / 12))); if (!again) snd.play('count', k); await wait(45); } if (!live()) return;
  void maxR; await wait(350);
  // everybody's tickets, turned over one by one
  for (const p of res.order.slice().reverse()) {
    const r = res.rows[p], el = row(p); el.classList.add('now'); el.scrollIntoView({ block: 'nearest' }); let plus = 0;
    for (const t of r.tix.slice().sort((a, b) => (a.done === b.done ? a.pts - b.pts : a.done ? 1 : -1))) {
      const T = M.tickets[t.id], one = '<span class="' + (t.done ? 'ok' : 'ng') + '">' + city(T.a) + '→' + city(T.b) + ' <b>' + (t.done ? '＋' : '−') + t.pts + '</b></span>'; el.querySelector('.ts').insertAdjacentHTML('beforeend', one); line(p, one);
      if (t.done) { plus += t.pts; el.querySelector('.t').style.width = pct(plus); ui.glow = P.ownWay(view.pl[p].routes, T.a, T.b).map((h) => h.r); } else { ui.glow = []; }
      ui.pick = [t.id]; if (!skip) renderMarks(); set(p, tot[p] + (t.done ? t.pts : -t.pts)); if (!skip) snd.play(t.done ? 'score' : 'fail'); await wait(t.done ? 620 : 780); if (!live()) return;
    }
    el.classList.remove('now'); ui.pick = null; line(p, sums(r));
  }
  // the longest line
  const best = res.rows.filter((r) => r.bonus); ui.pick = null;
  for (const r of best) {
    const el = row(r.p); el.classList.add('now'); el.scrollIntoView({ block: 'nearest' }); const hops = P.trailHops(r.path), lit = []; let n = 0; ui.glow = []; renderMarks();
    line(r.p, '<span class="ln">一筆書き <b class="cnt">0</b>両</span>'); const cnt = el.querySelector('.cnt');
    if (skip) { n = r.longest; ui.glow = r.path.slice(); renderMarks(); } else await scene.ride(hops, r.p, { dur: Math.min(3600, 900 + r.longest * 70), onLeg: (i) => { lit.push(hops[i].r); n += M.routes[hops[i].r].len; cnt.textContent = n; ui.glow = lit.slice(); renderMarks(); snd.play('count', n); } });
    if (!live()) return; cnt.parentNode.innerHTML = '一筆書き最長 <b>' + r.longest + '</b>両 <b>＋10</b>'; el.querySelector('.l').style.width = pct(10); set(r.p, tot[r.p] + 10); if (!again) snd.play('big'); await wait(700); el.classList.remove('now'); if (!live()) return;
  }
  res.rows.forEach((r) => { const el = row(r.p); line(r.p, sums(r, true)); el.querySelector('.ts').insertAdjacentHTML('beforeend', '<span>一筆書き ' + r.longest + '両 <b>' + (r.bonus ? '＋10' : '') + '</b></span>'); el.setAttribute('aria-expanded', 'false'); el.onclick = () => { if (!box._done) return; snd.play('tap'); el.setAttribute('aria-expanded', String(el.classList.toggle('open'))); }; });
  // places
  const list = box.querySelector('.fi-b'), pos = {}; res.order.forEach((p) => { pos[p] = row(p).offsetTop; }); res.order.forEach((p) => { const el = row(p); list.appendChild(el); set(p, res.rows[p].total); el.insertAdjacentHTML('beforeend', '<span class="rk">' + res.rows[p].rank + '</span>'); if (res.rows[p].rank === 1) el.classList.add('win'); });
  if (!skip && !RM) res.order.forEach((p) => { const el = row(p), dy = pos[p] - el.offsetTop; if (dy) el.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,0,.2,1)' }); });
  list.scrollTop = 0; skip = false; setPace(); box._done = true; document.body.classList.remove('counting'); setTimeout(() => { if (live()) fit(); }, 60); $('#fiX').textContent = '地図を見る';
  const win = res.winners.includes(view.me), w = res.winners.map(nameOf).join('と'); box.querySelector('h3').innerHTML = win ? (res.winners.length > 1 ? '引き分けで1位' : 'あなたの勝ち！') : esc(w) + 'の勝ち';
  if (!again) { snd.play(win ? 'win' : 'lose'); if (win) { snd.buzz([40, 50, 40, 50, 90]); fx.confetti([seat(view.me).hex, '#ffd23e', '#0a8fb0', '#ffffff', '#e0559f'], 70); } }
  { const p = res.order.find((q) => m.players[q].kind === 'cpu'), t = p >= 0 && prefs.talk ? lineOf(m.players[p].nm, res.winners.includes(p) ? 'win' : 'lose') : ''; if (t) list.insertAdjacentHTML('afterbegin', '<p class="fi-say">' + esc(nameOf(p)) + '「' + esc(t) + '」</p>'); }
  if (res.order.some((p, i) => i && res.rows[res.order[i - 1]].total === res.rows[p].total)) list.insertAdjacentHTML('beforeend', '<p class="note">同点のときは、達成したチケットの多い人、次に最長の人が上です。</p>');
  if (!m.news) m.news = REC.addGame(view, { level: m.level || 0, cpu: m.mode === 'cpu', online: m.mode !== 'cpu', short: (view.len || 45) < 45 });
  // what is new in the travel log, in one line; the log itself opens on a tap
  const nw = m.news, bits = []; if (nw.best) bits.push('自己最高点'); if (nw.bestLen) bits.push('自己最長 <b>' + res.rows[view.me].longest + '</b>両'); if (nw.medals.length) bits.push('新しい勲章 <b>' + nw.medals.length + '</b>'); if (nw.stamps.length) bits.push('はじめての駅 <b>' + nw.stamps.length + '</b>');
  if (bits.length) { list.insertAdjacentHTML('beforeend', '<button class="fi-n"><span>' + bits.join('</span><span>') + '</span></button>'); list.querySelector('.fi-n').onclick = () => { snd.play('tap'); openRecords(); }; }
  if (m.series && m.series.games > 1) list.insertAdjacentHTML('beforeend', '<p class="note">通算' + m.series.games + '回　' + m.players.map((pl, p) => esc(nameOf(p)) + ' ' + Math.round(m.series.wins[p] * 10) / 10 + '勝').join('　') + '</p>');
  const can = m.mode === 'cpu' || m.mode === 'host';
  box.insertAdjacentHTML('beforeend', '<div class="fi-f"><button class="btn" id="fiTitle">タイトルへ</button><button class="btn" id="fiShare">結果を送る</button>' + (can ? '<button class="btn main" id="fiAgain">もう一度</button>' : '') + '</div>');
  $('#fiTitle').onclick = () => { snd.play('tap'); quitToTitle(); }; $('#fiShare').onclick = shareResult; if (can) $('#fiAgain').onclick = () => { snd.play('tap'); if (m.mode === 'cpu') startSolo(true); else startHostMatch(lobby, true); };
  renderMarks();
}
function closeFinale() { finaleRun++; skip = false; setPace(); document.body.classList.remove('counting'); $('#finale').hidden = true; coverNow(); if (view && view.result) { ui.glow = null; const best = view.result.rows.filter((r) => r.bonus)[0]; if (best) { ui.glow = best.path.slice(); } renderAll(); scene.home(true); } }
async function shareResult() {
  const r = view.result, me = r.rows[view.me], url = location.origin + location.pathname;
  const text = 'チケット・トゥ・ライド　' + me.total + '点で' + (me.rank === 1 ? '優勝！' : view.n + '人中' + me.rank + '位') + '\n線路 ' + me.route + '点／チケット ' + me.done + '枚達成／一筆書き ' + me.longest + '両' + (me.bonus ? '（最長）' : '');
  try { if (navigator.share) { await navigator.share({ text, url }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); toast('結果をコピーしました', 'good'); } catch (e) { toast('コピーできませんでした', 'bad'); }
}

/* ================================================================ the whole screen, and a screen that stays on */
const canFull = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function goFull(on) { try { const d = document.documentElement, p = on ? (d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen()) : (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); if (p && p.catch) p.catch(() => {}); } catch (e) { /* not allowed here */ } }
let lamp = null;
async function stayAwake(on) { try { if (!on) { if (lamp) { const l = lamp; lamp = null; await l.release(); } return; } if (navigator.wakeLock && !document.hidden && (!lamp || lamp.released)) lamp = await navigator.wakeLock.request('screen'); } catch (e) { /* battery saver: the phone decides */ } }

/* ================================================================ menus */
function openMenu() {
  const inGame = !!(match && view);
  const l = openLayer(sheet('メニュー', '<div class="stack">' + (inGame ? '<button class="btn" id="mnTix">行き先チケットを見る</button>' + (view.phase === 'play' ? '<button class="btn" id="mnOps">空いている線路の一覧</button>' : '') + '<button class="btn" id="mnLog">できごと</button>' : '') + '<button class="btn" id="mnRules">あそびかた</button><button class="btn" id="mnRec">旅の記録</button><button class="btn" id="mnSet">設定</button>' + (canFull ? '<button class="btn" id="mnFull">' + (isFull() ? '全画面をやめる' : '全画面で遊ぶ') + '</button>' : '') + (inGame ? '<button class="btn plain" id="mnQuit">タイトルへもどる</button>' : '') + '</div>'));
  const on = (id, f) => { const el = l.querySelector(id); if (el) el.onclick = () => { snd.play('tap'); closeLayer(); f(); }; };
  on('#mnTix', openMyTickets); on('#mnOps', openOptions); on('#mnLog', () => openLayer(sheet('できごと', log.length ? logHTML(80) : '<p class="note">まだ何も起きていません。</p>', null, { max: '80%' }))); on('#mnRules', openRules); on('#mnRec', openRecords); on('#mnSet', openSettings); on('#mnFull', () => goFull(!isFull()));
  on('#mnQuit', () => {
    if (!match || (match.mode === 'cpu' && view.phase !== 'over')) { quitToTitle(); return; }
    if (view.phase === 'over') { quitToTitle(); return; }
    const k = openLayer(sheet('部屋を出ますか？', '<p>' + (match.mode === 'host' ? 'あなたが部屋をつくったので、出ると全員のゲームが終わります。' : 'あなたの番はCPUが代わりに打ちます。') + '</p>', '<button class="btn plain" data-close>続ける</button><button class="btn main" id="qOk">出る</button>')); k.querySelector('#qOk').onclick = quitToTitle;
  });
}
function openPlayer(p) {
  if (!view || !match) return; snd.play('tap'); const Q = view.pl[p], pl = match.players[p] || {}, L = longest(p), c = castBy(pl.nm), tops = Math.max(...view.pl.map((q, i) => longest(i).len));
  Object.assign(ui, { sel: -1, tix: -1, glow: L.path.slice(), who: p }); renderMarks();
  openLayer(sheet(esc(nameOf(p)), '<div class="pcard" style="--pc:' + seat(p).hex + '">' + faceSVG(faceOf(p)) + '<div><b>' + Q.pts + '点</b><span>' + (pl.kind === 'cpu' ? 'CPU（' + LEVEL_NAME[pl.cpu || 2] + '）' + (c ? '　' + c.trait : '') : p === view.me ? 'あなた' : '友達') + '</span></div></div><div class="nums"><div><b>' + Q.trains + '</b>残り列車</div><div><b>' + Q.cards + '</b>カード</div><div><b>' + Q.tixN + '</b>チケット</div><div><b>' + L.len + '</b>一筆書き</div></div><p class="note">地図で光っているのが、同じ線路を2度通らずに行ける一番長い道です。終わったときに一番長い人へ<b>＋10点</b>（同じ長さなら全員）。' + (L.len && L.len === tops ? '<b>いまの1位です。</b>' : '') + '</p>' + (log.some((l) => l.p === p) ? '<div>' + log.filter((l) => l.p === p).slice(0, 5).map((l) => '<div class="logline" style="--pc:' + seat(p).hex + '"><i></i><span>' + l.h + '</span></div>').join('') + '</div>' : ''), null, { max: '58%' }), { peek: true, onClose: () => { ui.glow = null; ui.who = -1; if (view) { renderAll(); comeBack(); } } });
  lend(); if (L.path.length) scene.focusPoints(L.path.flatMap((r) => scene.routePoints(r)), insetNow(), 1.6);
}
function openSettings() {
  const seg = (id, t, opts, cur, note) => '<div class="field"><span>' + t + '</span><div class="seg" id="' + id + '">' + opts.map(([v, x]) => '<button data-v="' + v + '" aria-pressed="' + (String(v) === String(cur)) + '">' + x + '</button>').join('') + '</div>' + (note ? '<small>' + note + '</small>' : '') + '</div>';
  const sw = (id, t, on, note) => '<button class="sw" id="' + id + '" role="switch" aria-checked="' + !!on + '"><span>' + t + (note ? '<small>' + note + '</small>' : '') + '</span><i></i></button>';
  const l = openLayer(sheet('設定',
    seg('sNames', '都市の名前', [['all', '全部'], ['fit', '線路に重ならない分だけ']], prefs.towns) +
    seg('sGuide', '道案内（水色の近道）', [[2, 'いつも'], [1, '選んだときだけ'], [0, 'なし']], prefs.guide) +
    seg('sSpeed', '動きの速さ', [[0.7, 'ゆっくり'], [1, 'ふつう'], [1.7, 'はやい']], prefs.speed) +
    '<div class="sws">' + sw('sBig', '文字を大きくする', prefs.big) + sw('sMarks', '色の印を付ける', prefs.marks, '色が見分けにくいとき、線路とカードに形の印が付きます') + sw('sTap', 'カードを1回タップで取る', prefs.oneTap, '確認なしで、触ったカードをすぐ取ります') + sw('sTalk', 'CPUのおしゃべり', prefs.talk) + sw('sSound', '効果音', prefs.sound) + sw('sBgm', 'BGM', prefs.bgm) + sw('sBuzz', '振動', prefs.buzz) + (canFull ? sw('sFull', '全画面', isFull()) : '') + sw('sQ', '画質を軽くする', prefs.quality === 'low', '動きが重いとき') + '</div>' +
    '<div class="two"><button class="btn" id="sTune">曲と音量</button><button class="btn" id="sTips">案内をもう一度</button></div>'));
  const bind = (id, fn) => l.querySelectorAll('#' + id + ' button').forEach((b) => { b.onclick = () => { l.querySelectorAll('#' + id + ' button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); snd.play('tap'); fn(b.dataset.v); }; });
  const flip = (id, fn) => { const b = l.querySelector('#' + id); if (b) b.onclick = () => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(on)); snd.play('tap'); fn(on); }; };
  bind('sSpeed', (v) => { pref('speed', Number(v)); setPace(); }); bind('sNames', (v) => { pref('towns', v); labels.all(v === 'all'); scene.kick(); }); bind('sGuide', (v) => { pref('guide', Number(v)); if (view) renderAll(); });
  flip('sMarks', (on) => { pref('marks', on); colorMarks(); }); flip('sTap', (on) => pref('oneTap', on)); flip('sTalk', (on) => pref('talk', on)); flip('sBig', (on) => { pref('big', on); bigText(); });
  flip('sSound', (on) => { pref('sound', on); snd.unlock(); snd.music(); snd.play('score'); }); flip('sBgm', (on) => { pref('bgm', on); snd.unlock(); snd.music(); }); flip('sBuzz', (on) => { pref('buzz', on); snd.buzz(40); }); flip('sFull', (on) => goFull(on)); flip('sQ', (on) => { pref('quality', on ? 'low' : 'high'); scene.setQuality(prefs.quality); });
  l.querySelector('#sTune').onclick = () => { if (!snd.openMusicPanel()) toast('曲の設定を読み込めませんでした', 'bad'); };
  l.querySelector('#sTips').onclick = () => { ['turn', 'guide', 'claim', 'loco'].forEach((k) => store.del('tip.' + k)); closeLayer(); toast('次のあなたの番から案内が出ます', 'good'); };
}
function openRecords() {
  const r = REC.load(), n = Object.keys(r.cities).length, md = REC.MEDALS.filter((m) => r.medals[m.id]).length;
  const by = [1, 2, 3, 4].map((lv) => { const b = r.by[lv] || { g: 0, w: 0 }; return '<td>' + b.w + '／' + b.g + '</td>'; }).join('');
  openLayer(sheet('旅の記録', '<div class="nums"><div><b>' + r.games + '</b>遊んだ回数</div><div><b>' + r.wins + '</b>勝ち</div><div><b>' + r.best + '</b>最高点</div><div><b>' + r.bestLen + '</b>一筆書き最長</div><div><b>' + r.tix + '</b>達成チケット</div><div><b>' + r.tixMax + '</b>1回の最多</div><div><b>' + r.trains + '</b>敷いた両数</div><div><b>' + r.maxStreak + '</b>最多連勝</div></div><table class="st"><tr><th>CPU</th><th>やさしい</th><th>ふつう</th><th>つよい</th><th>最強</th></tr><tr><th>勝／回</th>' + by + '</tr></table><h4>駅のスタンプ帳　' + n + '／36</h4><p class="note">線路を通した都市のスタンプが、ゲームの終わりに押されます。</p><div class="pms">' + M.cities.map((c, i) => postmark(c.ja, c.en, !!r.cities[i], r.cities[i] || 0)).join('') + '</div><h4>勲章　' + md + '／' + REC.MEDALS.length + '</h4><div class="mds">' + REC.MEDALS.map((m) => '<div class="md' + (r.medals[m.id] ? ' on' : '') + '"><i>' + icon(r.medals[m.id] ? 'crown' : 'flag') + '</i><b>' + m.t + '</b><span>' + m.d + '</span></div>').join('') + '</div>', null, { max: '92%' }));
}
function openRules() {
  const pts = [1, 2, 3, 4, 5, 6];
  openLayer(sheet('あそびかた', '<p>線路を敷いて、手元の<b>行き先チケット</b>に書かれた2つの都市をつなぎます。最後に点が一番多い人の勝ちです。</p><h4>番が来たら、1つだけえらぶ</h4><ol><li><b>カードを2枚取る</b>　表の5枚か山札から。<ul><li>' + chip(LOCO) + '（SL）はどの色の代わりにもなります。</li><li>表のSLを取ると、その番は1枚で終わり。2枚目に表のSLは取れません。山札から出たSLは1枚として数えます。</li><li>表にSLが3枚そろうと、5枚とも入れかえます。</li></ul></li><li><b>線路を1本敷く</b>　マスの数だけ、同じ色のカードを出します。灰色の線路は好きな1色で。離れた場所でもかまいません。</li><li><b>チケットを引く</b>　3枚引いて、1枚以上残します。</li></ol><h4>線路の点</h4><table class="st"><tr><th>両</th>' + pts.map((n) => '<td>' + n + '</td>').join('') + '</tr><tr><th>点</th>' + pts.map((n) => '<td>' + E.SCORE[n] + '</td>').join('') + '</tr></table><h4>2本ならんだ線路</h4><p>同じ人が両方は取れません。2〜3人のときは、どちらか1本しか使えません（使えない方は地図から消えます）。</p><h4>終わりかた</h4><p>番の終わりに誰かの列車が<b>残り2両以下</b>になったら、その人もふくめて全員があと1回ずつ。それで終わりです。</p><h4>最後の計算</h4><ul><li>つながったチケットは点が増え、つながらなかったチケットは同じ点だけ<b>減ります</b>。</li><li>一筆書きで一番長い線路の人に<b>＋10点</b>（同じ長さなら全員）。輪になっても、同じ都市を何度通ってもよく、同じ線路は1回だけ数えます。</li><li>同点なら、達成したチケットの多い人、次に一筆書き最長の人。</li></ul><h4>画面の見かた</h4><ul><li><b>細い点線</b>は空いている線路、<b>太い帯</b>は取られた線路（色は取った人）。</li><li>上の並び：点、残り列車、一筆書きの長さ（1位に「最長」）。押すと、カードやチケットの枚数も見られます。</li><li><b>水色</b>はあなたの行き先と、そこへの近道です。</li><li>チケットや線路を押すと、関係のある線路が目立ちます。<b>手札の色</b>を押すと、その色の線路だけが目立ちます（0枚の色も押せます）。</li><li>ちがう線路が選ばれたら、同じ所をもう一度押すと、となりの線路に変わります。</li><li><b>「線路を敷く」</b>の一覧は、おすすめ順・色の順・点の順に並べかえられます。</li><li>地図：2本指で拡大、指でずらします。2回タップでそこへ寄ります。' + icon('fit') + 'で全体にもどります。</li><li>' + icon('bulb') + 'を押すと、おすすめの手と理由が出ます（CPU戦だけ）。</li></ul><p class="note">カード110枚（8色×12枚とSL14枚）、チケット30枚、都市36、線路100本、列車1人45両（「みじかめ」は30両）。カードが足りないときなど細かい場面の扱いは、このゲームのRULES.mdに書いてあります。</p>', null, { max: '92%' }));
}

/* ================================================================ screens */
const SCREENS = ['#scrTitle', '#scrSolo', '#scrOnline', '#scrLobby'];
function hideScreens() { SCREENS.forEach((s) => { $(s).hidden = true; }); }
function showScreen(id) { hideScreens(); $(id).hidden = false; $(id).scrollTop = 0; }
/* the site's music tab stays on the title pages; during a game it would lie on the map, so the settings open it */
function musicTab(on) { const h = document.getElementById('gemini-bgm-controls'), b = h && h.shadowRoot && h.shadowRoot.getElementById('open'); if (b) b.style.display = on ? '' : 'none'; }
function leaveGame() {
  if (match) { match.alive = false; clearTimeout(match.awayTimer); }
  match = null; view = null; queue.length = 0; presenting = false; ui = freshUi(); ff = skip = false; setPace(); hand = null; finaleRun++;
  document.body.classList.remove('ingame', 'counting'); $('#bubbles').innerHTML = ''; $('#toasts').innerHTML = ''; $('#fly').innerHTML = ''; $('#moment').hidden = true; $('#finale').hidden = true; $('#stampPad').hidden = true; hideCoach(); fx.clear(); labels.clear(); closeLayer(); document.title = 'チケット・トゥ・ライド';
}
function quitToTitle() { if (lobby) closeLobby(); leaveGame(); stayAwake(false); showTitle(); }
function showTitle() {
  const d = store.get('save', null), ok = d && d.s && d.s.phase !== 'over', b = $('#goResume'), solo = $('#goSolo');
  b.hidden = !ok; if (ok) b.innerHTML = '<span>続きから<small>' + d.players.length + '人・あなた' + d.s.pl[0].pts + '点・残り' + d.s.pl[0].trains + '両</small></span>'; solo.classList.toggle('main', !ok);
  const back = lastRoom(), g = $('#goBack'); g.hidden = !back; if (back) g.innerHTML = '<span>さっきの部屋にもどる<small>部屋コード ' + back.code + '</small></span>';
  showScreen('#scrTitle'); snd.setMood('title'); musicTab(true); attract();
}
/* behind the title: a table where companions have been playing, trains going about */
let attractOn = 0, attractView = null;
function attract() {
  if (!scene) return;
  if (!attractView) {
    const s = E.newGame({ n: 5, seed: 20261018, first: 0 }); for (let p = 0; p < 5; p++) E.apply(s, Object.assign({ p }, AI.choose(E.viewFor(s, p), 3, E.mulberry32(p + 1))));
    for (let i = 0; i < 170 && s.phase === 'play'; i++) { const p = s.turn; E.apply(s, Object.assign({ p }, AI.choose(E.viewFor(s, p), 3, E.mulberry32(100 + i)))); } attractView = E.viewFor(s, 0);
  }
  layout(); scene.setSeatColors([0, 1, 2, 3, 4]); scene.setView(attractView, { force: true }); scene.setMarks({});
  const wide = document.body.classList.contains('wide'), run = ++attractOn, B = M.BOX, cx = (B.x0 + B.x1) / 2, cz = (B.y0 + B.y1) / 2;
  // tilted and close: the map runs from above the top of the picture down to behind the ticket (or past the bottom)
  const lean = wide ? 0.62 : 0.5, near = wide ? innerHeight + 24 : rect($('.bigticket')).cy + 14; let zoom = scene.base * 1.2, at = cz;
  const pose = (k) => scene.pose({ free: true, zoom, tx: cx + (wide ? 4.5 : 1.5) + Math.sin(k) * 3, tz: at, lean, orbit: Math.sin(k * 0.7) * 0.16 }); pose(0);
  for (let j = 0; j < 24; j++) {
    for (let i = 0; i < 7; i++) { const y = scene.project(cx, 0, B.y1)[1], y2 = scene.project(cx, 0, B.y1 - 1)[1]; at += Math.max(-4, Math.min(4, (y - near) / Math.max(4, y - y2))); pose(0); }
    if (scene.project(cx, 0, B.y0)[1] < -16) break; zoom *= 1.07; pose(0);
  }
  if (TEST && params.get('still') === '1') return;
  const t0 = performance.now(), turn = () => { if (attractOn !== run) return; if (!document.hidden) pose((performance.now() - t0) / 9000); setTimeout(() => requestAnimationFrame(turn), prefs.quality === 'low' ? 60 : 24); }; if (!RM) turn();
  (async () => { while (attractOn === run) { const p = Math.floor(Math.random() * 5), hops = P.trailHops(E.longestPath(attractView.pl[p].routes).path).slice(0, 7); if (!document.hidden && hops.length && !RM) await scene.ride(hops, p, { dur: 5200, size: 1.5 }); await sleep(500); } })();
}
function stopAttract() { attractOn++; if (scene) scene.halt(); }

/* ================================================================ online: stamps, host */
function openStampPad() { const el = $('#stampPad'); if (!el.hidden) { el.hidden = true; return; } const b = rect($('#btnStamp')); el.innerHTML = STAMPS.map((s, i) => '<button data-i="' + i + '">' + s.t + '</button>').join(''); el.hidden = false; el.style.top = Math.max(8, Math.min(b.y - 60, innerHeight - el.offsetHeight - 8)) + 'px'; el.style.left = b.x + b.w + 8 + 'px'; el.querySelectorAll('button').forEach((x) => { x.onclick = () => { el.hidden = true; sendStamp(Number(x.dataset.i)); }; }); }
function showStamp(p, i) { const s = STAMPS[i]; if (!s || !match || !view || !(p >= 0 && p < view.n)) return; snd.play('say'); if (p !== view.me) snd.buzz(i === 3 ? [50, 40, 50, 40, 50] : 20); bubble(p, esc(s.t), 'stamp', 3000); }
function sendStamp(i) { const m = match; if (!m) return; const now = performance.now(); if (now - (m.lastStamp || 0) < 900) return; m.lastStamp = now; if (m.mode === 'guest') m.link.send({ k: 'stamp', i }); else if (m.lobby) m.lobby.link.broadcast({ k: 'stamp', p: m.me, i }); showStamp(view.me, i); }
function metaOf(m) { return { names: m.players.map((pl) => pl.nm), kinds: m.players.map((pl) => (pl.kind === 'me' ? 'host' : pl.kind)), levels: m.players.map((pl) => pl.cpu || 0), here: m.players.map((pl) => pl.here !== false), sub: m.players.map((pl) => !!pl.sub), colors: m.players.map((pl) => pl.color), faces: m.players.map((pl) => pl.face), series: m.series }; }
function sendUpdates(m, ev) { const L = m.lobby; if (!L) return; const meta = metaOf(m); m.players.forEach((pl, p) => { if (pl.kind === 'guest' && pl.cid) L.link.send(pl.cid, { k: 'upd', view: E.viewFor(m.s, p), ev: E.eventsFor(ev, p), meta }); }); }
function playersFromMeta(meta, me) { return meta.names.map((nm, p) => ({ nm: p === me ? myName() : nm, kind: p === me ? 'me' : meta.kinds[p], cpu: meta.levels[p], here: meta.here[p], sub: meta.sub[p], color: meta.colors[p], face: meta.faces ? meta.faces[p] : p === me ? prefs.face : FACE_IDS[p] })); }
function netErr(e) {
  const c = e && e.code;
  if (c === 'lib') return '通信の部品を読み込めませんでした。電波のよい所でもう一度試してください。';
  if (c === 'notfound') return 'その部屋が見つかりません。コードを確かめてください。';
  if (c === 'taken') return '部屋をつくれませんでした。もう一度押してください。';
  return 'つながりませんでした。少し待ってからもう一度試してください。';
}
function onlineErr(msg) { const e = $('#onErr'); e.textContent = msg || ''; e.hidden = !msg; }
function resetOnlineUI() { $('#onCreate').disabled = false; $('#onJoin').disabled = false; $('#onCreate').textContent = '部屋をつくる'; onlineErr(''); }
function rememberName() { const n = N.cleanName($('#onName').value); pref('name', n); return n; }
/* the room a guest was in: after a reload or a dropped line they can go back to their seat */
function lastRoom() { try { const d = JSON.parse(sessionStorage.getItem('ttr.room') || 'null'); return d && Date.now() - d.at < 3 * 3600e3 ? d : null; } catch (e) { return null; } }
function keepRoom(code) { try { if (code) sessionStorage.setItem('ttr.room', JSON.stringify({ code, at: Date.now() })); else sessionStorage.removeItem('ttr.room'); } catch (e) { /* ignore */ } }
function closeLobby() { const L = lobby; if (!L) return; lobby = null; keepRoom(null); try { if (L.role === 'host') L.link.broadcast({ k: 'bye' }); else L.link.send({ k: 'bye' }); } catch (e) { /* ignore */ } L.link.close(); }
async function hostRoom() {
  onlineErr(''); const name = rememberName(); if (!name) { onlineErr('名前を入れてください'); $('#onName').focus(); return; }
  $('#onCreate').disabled = true; $('#onCreate').textContent = '部屋をつくっています…'; const link = N.makeHost(NETKIND); let code = null, lastErr = null;
  for (let i = 0; i < 4 && !code; i++) { const c = N.makeCode(); try { await link.host(c); code = c; } catch (e) { lastErr = e; if (e.code !== 'taken') break; } }
  if (!code) { resetOnlineUI(); onlineErr(netErr(lastErr)); return; }
  const L = lobby = { role: 'host', link, code, seats: [{ kind: 'host', nm: name, cid: CID, face: prefs.face, col: prefs.color }] };
  link.on('msg', (cid, msg) => onHostMsg(L, cid, msg)); link.on('leave', (cid) => onGuestGone(L, cid)); showLobby();
}
const seatColors = (L) => colorsFor(L.seats.map((s) => (s.col == null ? -1 : s.col)));
function pushLobby(L) {
  const col = seatColors(L), seats = L.seats.map((s, i) => ({ nm: s.nm, kind: s.kind, level: s.level || 0, here: s.here !== false, face: s.face, color: col[i] }));
  L.seats.forEach((s, i) => { if (s.kind === 'guest') L.link.send(s.cid, { k: 'lobby', seats, you: i, code: L.code, len: prefs.len }); });
  if (lobby === L && !match) renderLobby({ seats, you: 0, code: L.code, len: prefs.len });
}
const goodFace = (f) => (FACE_IDS.includes(f) ? f : 'pengin');
function onHostMsg(L, cid, msg) {
  if (lobby !== L) return;
  const m = match && match.mode === 'host' && match.lobby === L && match.alive ? match : null;
  if (msg.k === 'hello') {
    if (msg.v !== N.PROTOCOL) { L.link.send(cid, { k: 'old' }); return; }
    const nm = N.cleanName(msg.nm) || 'ゲスト', face = goodFace(msg.face), col = Number.isInteger(msg.col) && msg.col >= 0 && msg.col < 5 ? msg.col : null;
    if (m) {
      const p = m.players.findIndex((pl) => pl.kind === 'guest' && pl.cid === cid); if (p < 0) { L.link.send(cid, { k: 'busy' }); L.link.drop(cid); return; }
      const pl = m.players[p]; pl.here = true; pl.sub = false; clearTimeout(m.awayTimer); m.awayTimer = null;
      L.link.send(cid, { k: 'start', view: E.viewFor(m.s, p), meta: metaOf(m), resume: true }); sendUpdates(m, []); toast('<b>' + esc(pl.nm) + '</b>さんが戻ってきました', 'good'); renderAll(); return;
    }
    const s = L.seats.find((x) => x.kind === 'guest' && x.cid === cid);
    if (s) Object.assign(s, { nm, here: true, face, col }); else if (L.seats.length >= MAX_SEATS) { L.link.send(cid, { k: 'full' }); L.link.drop(cid); return; } else { L.seats.push({ kind: 'guest', nm, cid, here: true, face, col }); snd.play('done'); snd.buzz(30); }
    pushLobby(L); return;
  }
  if (msg.k === 'stamp') { if (!m) return; const p = m.players.findIndex((pl) => pl.kind === 'guest' && pl.cid === cid); if (p < 0) return; const i = msg.i | 0; m.players.forEach((pl, q) => { if (q !== p && pl.kind === 'guest' && pl.cid) L.link.send(pl.cid, { k: 'stamp', p, i }); }); showStamp(p, i); return; }
  if (msg.k === 'act') {
    if (!m) return; const p = m.players.findIndex((pl) => pl.kind === 'guest' && pl.cid === cid); if (p < 0) return;
    const a = msg.a && typeof msg.a === 'object' ? msg.a : null, setupKeep = a && a.t === 'keep' && m.s.phase === 'setup';
    if (!a || m.players[p].sub || (!setupKeep && (m.s.turn !== p || msg.ply !== m.s.ply))) { L.link.send(cid, { k: 'err', err: 'stale', view: E.viewFor(m.s, p), meta: metaOf(m) }); return; }
    const r = E.apply(m.s, { t: a.t, i: a.i, r: a.r, c: a.c, k: a.k, keep: Array.isArray(a.keep) ? a.keep.slice(0, 3) : undefined, p });
    if (!r.ok) { L.link.send(cid, { k: 'err', err: r.err, view: E.viewFor(m.s, p), meta: metaOf(m) }); return; }
    deliver(m, r.ev); return;
  }
  if (msg.k === 'bye') onGuestGone(L, cid);
}
function onGuestGone(L, cid) {
  if (lobby !== L) return; const m = match && match.mode === 'host' && match.lobby === L && match.alive ? match : null;
  if (m) { const pl = m.players.find((x) => x.kind === 'guest' && x.cid === cid); if (pl && pl.here !== false) { pl.here = false; if (m.s.phase !== 'over') toast('<b>' + esc(pl.nm) + '</b>さんの接続が切れました', 'bad', 3400); sendUpdates(m, []); renderAll(); afterIdle(); } return; }
  const i = L.seats.findIndex((s) => s.kind === 'guest' && s.cid === cid); if (i > 0) { L.seats.splice(i, 1); pushLobby(L); }
}
function addCpu(L) { if (L.seats.length >= MAX_SEATS) return; const used = L.seats.map((s) => s.nm), c = castFor(5).find((x) => !used.includes(x.nm)) || CAST[0]; L.seats.push({ kind: 'cpu', nm: c.nm, face: c.face, style: c.style, level: prefs.level || 2 }); pushLobby(L); }
function startHostMatch(L, again) {
  if (!L || lobby !== L) return; const prev = again && match && match.mode === 'host' && match.lobby === L ? match : null;
  if (prev) {
    L.seats = [L.seats[0]].concat(prev.players.filter((pl, p) => p !== prev.me && (pl.kind === 'cpu' || pl.here !== false)).map((pl) => (pl.kind === 'cpu' ? { kind: 'cpu', nm: pl.nm, level: pl.cpu, face: pl.face, style: pl.style, col: pl.color } : { kind: 'guest', nm: pl.nm, cid: pl.cid, here: true, face: pl.face, col: pl.color })));
    if (L.seats.length < 2) { const c = CAST[0]; L.seats.push({ kind: 'cpu', nm: c.nm, level: 2, face: c.face, style: c.style }); }
  }
  const seats = L.seats.slice(0, MAX_SEATS), n = seats.length; if (n < 2) return; const col = seatColors(L);
  const players = seats.map((s, i) => (s.kind === 'host' ? { nm: s.nm, kind: 'me', cpu: 0, color: col[i], face: s.face } : s.kind === 'cpu' ? { nm: s.nm, kind: 'cpu', cpu: s.level || 2, color: col[i], face: s.face, style: s.style } : { nm: s.nm, kind: 'guest', cpu: 0, cid: s.cid, here: true, color: col[i], face: s.face }));
  const series = prev && prev.players.length === n ? prev.series : newSeries(n), s = E.newGame({ n, first: nextFirst(series, n), trains: prefs.len }); log = [];
  const m = { mode: 'host', id: ++matchSeq, s, me: 0, players, series, alive: true, lobby: L, link: L.link, cpuBusy: false }; beginMatch(m, E.viewFor(s, 0));
  const meta = metaOf(m); players.forEach((pl, p) => { if (pl.kind === 'guest') L.link.send(pl.cid, { k: 'start', view: E.viewFor(s, p), meta }); });
}
function showLobby() { const L = lobby; if (!L) return; showScreen('#scrLobby'); if (L.role === 'host') pushLobby(L); else if (L.last) renderLobby(L.last); }
function renderLobby(d) {
  const L = lobby; if (!L) return; const host = L.role === 'host';
  $('#lobCode').textContent = d.code || L.code; $('#lobNote').textContent = host ? 'このコードか、招待リンクを友達に送ってください。' : '部屋をつくった人が出発を押すのを待っています…';
  $('#lobSeats').innerHTML = d.seats.map((s, i) => '<div class="seat" style="--pc:' + SEATS[s.color != null ? s.color : i].hex + '">' + faceSVG(s.face || FACE_IDS[i]) + '<span class="nm">' + esc(s.nm) + (i === d.you ? '（あなた）' : '') + '</span>' + (host && s.kind === 'cpu' ? '<select data-lv="' + i + '" aria-label="CPUの強さ">' + [1, 2, 3, 4].map((lv) => '<option value="' + lv + '"' + (lv === s.level ? ' selected' : '') + '>' + LEVEL_NAME[lv] + '</option>').join('') + '</select>' : '<span class="who">' + (s.kind === 'cpu' ? 'CPU ' + LEVEL_NAME[s.level || 2] : s.kind === 'host' ? '部屋主' : '') + '</span>') + (host && i > 0 ? '<button class="x" data-rm="' + i + '" aria-label="外す">' + icon('x') + '</button>' : '') + '</div>').join('');
  $('#lobAddCpu').hidden = !host || d.seats.length >= MAX_SEATS; $('#lobStart').hidden = !host; $('#lobFoot').hidden = !host; $('#lobStart').disabled = d.seats.length < 2; $('#lobStart').textContent = d.seats.length < 2 ? '2人以上で出発できます' : d.seats.length + '人で出発する'; $('#lobInvite').hidden = !host; $('#lobLenBox').hidden = !host;
  if (!host) return;
  $$('#lobSeats [data-rm]').forEach((b) => { b.onclick = () => { const i = Number(b.dataset.rm), s = L.seats[i]; if (!s) return; L.seats.splice(i, 1); if (s.kind === 'guest') { L.link.send(s.cid, { k: 'kick' }); L.link.drop(s.cid); } pushLobby(L); }; });
  $$('#lobSeats [data-lv]').forEach((sel) => { sel.onchange = () => { const s = L.seats[Number(sel.dataset.lv)]; if (s) { s.level = Number(sel.value); pushLobby(L); } }; });
}

/* ================================================================ online: guest */
async function joinRoom(codeArg, silent) {
  onlineErr(''); const name = silent ? prefs.name : rememberName(); if (!name) { showScreen('#scrOnline'); onlineErr('名前を入れてください'); $('#onName').focus(); return false; }
  const code = N.cleanCode(codeArg || $('#onCode').value); if (code.length !== 4) { onlineErr('4文字の部屋コードを入れてください'); return false; }
  $('#onJoin').disabled = true; const link = N.makeGuest(NETKIND);
  try { await link.join(code); } catch (e) { resetOnlineUI(); if (!silent) onlineErr(netErr(e)); link.close(); return false; }
  resetOnlineUI(); const old = lobby; const L = lobby = { role: 'guest', link, code, last: null }; if (old && old !== L) { try { old.link.close(); } catch (e) { /* ignore */ } }
  keepRoom(code); link.on('msg', (msg) => onGuestMsg(L, msg)); link.on('close', () => onHostGone(L)); link.send({ k: 'hello', cid: CID, nm: name, v: N.PROTOCOL, face: prefs.face, col: prefs.color });
  if (!silent) { showScreen('#scrLobby'); renderLobby({ seats: [{ nm: name, kind: 'guest', here: true, face: prefs.face, color: prefs.color }], you: 0, code }); $('#lobNote').textContent = 'つながりました。部屋主の返事を待っています…'; }
  return true;
}
function onGuestMsg(L, msg) {
  if (lobby !== L) return;
  if (msg.k === 'full') { failGuest(L, 'この部屋はもういっぱいです'); return; } if (msg.k === 'busy') { failGuest(L, 'この部屋はいま対戦中です。終わってからもう一度入ってください'); return; }
  if (msg.k === 'old') { failGuest(L, '部屋主のページと版がちがいます。2人ともページを読み込みなおしてください'); return; } if (msg.k === 'kick') { failGuest(L, '部屋主が席を外しました'); return; } if (msg.k === 'bye') { L.over = true; onHostGone(L); return; }
  if (msg.k === 'lobby') { L.last = { seats: msg.seats, you: msg.you, code: msg.code, len: msg.len }; if (match && match.lobby === L) leaveGame(); showScreen('#scrLobby'); renderLobby(L.last); return; }
  if (msg.k === 'start' && msg.view) {
    const v = msg.view; if (!msg.resume) log = []; const m = { mode: 'guest', id: ++matchSeq, me: v.me, players: playersFromMeta(msg.meta, v.me), meta: msg.meta, alive: true, lobby: L, link: L.link, waiting: false, series: msg.meta.series };
    beginMatch(m, v); if (msg.resume) toast('ゲームに戻りました', 'good'); return;
  }
  const m = match; if (!m || m.mode !== 'guest' || m.lobby !== L) return;
  if (msg.k === 'stamp') { showStamp(msg.p, msg.i); return; }
  if (msg.k === 'upd' && msg.view) { m.waiting = false; clearTimeout(m.waitTo); if (msg.meta) { m.meta = msg.meta; m.players = playersFromMeta(msg.meta, m.me); m.series = msg.meta.series; } enqueue(m, msg.view, Array.isArray(msg.ev) ? msg.ev : []); return; }
  if (msg.k === 'err') { m.waiting = false; clearTimeout(m.waitTo); if (msg.err !== 'stale') toast('その手は打てません', 'bad'); if (msg.meta) { m.meta = msg.meta; m.players = playersFromMeta(msg.meta, m.me); } if (msg.view) enqueue(m, msg.view, [], true); else renderAll(); }
}
function failGuest(L, text) { if (lobby !== L) return; lobby = null; keepRoom(null); L.link.close(); if (match && match.lobby === L) leaveGame(); showTitle(); showScreen('#scrOnline'); resetOnlineUI(); onlineErr(text); }
async function onHostGone(L) {
  if (lobby !== L || L.gone) return; L.gone = true;
  if (match && match.lobby === L && view && view.phase !== 'over') {
    // the line may only have dropped for a moment: knock again a few times before giving up
    const m = match; m.waiting = false;
    for (let i = 0; i < 4 && !L.over; i++) { toast('つなぎなおしています…', 'bad', 2600); await sleep(TEST ? 400 : 1600 + i * 1500); if (match !== m) return; if (await joinRoom(L.code, true)) return; if (match !== m) return; }
    const el = openLayer(sheet('接続が切れました', '<p>部屋主とつながりません。電波や、部屋主の画面がついているかを確かめてください。</p>', '<button class="btn plain" id="hQuit">タイトルへ</button><button class="btn main" id="hTry">もう一度つなぐ</button>', { noX: true }), { hold: true });
    el.querySelector('#hQuit').onclick = () => { layerClose = null; quitToTitle(); }; el.querySelector('#hTry').onclick = async () => { closeLayer(); L.gone = false; L.over = false; onHostGone(L); }; return;
  }
  if (match && match.lobby === L) return;      // the game is over: leave the result on the screen
  failGuest(L, '部屋主との接続が切れました');
}

/* ================================================================ layout */
function layout() {
  const app = $('#app'), cs = getComputedStyle(app), W = app.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = app.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const wide = W / H > 1.12, tight = wide && H < 560, roomy = wide && H >= 620, B = document.body.classList; B.toggle('wide', wide); B.toggle('tight', tight); B.toggle('roomy', roomy); B.toggle('large', wide ? H >= 860 : W >= 600);
  let cw, hw, side = 0;
  if (wide) { side = Math.round(Math.min(W * 0.5, Math.max(tight ? (view && view.n === 5 ? 366 : 322) : roomy ? 380 : 340, Math.min(tight ? 384 : H >= 860 ? 540 : 470, W - H * 1.41)))); cw = Math.min((side - 12 - 25 - 7) / 6, H * (tight ? 0.17 : 0.125) / 1.16, 88); hw = Math.min(tight ? 48 : 58, H * (tight ? 0.13 : 0.08)); }
  else { cw = Math.min((W - 16 - 30 - 7) / 6, H * 0.1 / 1.16, 92); hw = Math.max(40, Math.min(H * 0.066, 66)); }
  const st = document.documentElement.style; st.setProperty('--side', side + 'px'); st.setProperty('--cw', cw.toFixed(1) + 'px'); st.setProperty('--hw', hw.toFixed(1) + 'px');
  if (scene) { const w = rect($('#window')); if (w.w > 4 && w.h > 4 && (Math.abs(scene.size.w - w.w) > 0.5 || Math.abs(scene.size.h - w.h) > 0.5)) { const play = B.contains('ingame'); scene.resize({ w: w.w, h: w.h, keep: play && scene.size.w > 1, flat: !play }); } }
}
function colorMarks() { document.body.classList.toggle('marks', !!prefs.marks); if (scene) scene.setColorMarks(!!prefs.marks); }
function bigText() { document.body.classList.toggle('bigtext', !!prefs.big); if (labels) { labels.big(prefs.big ? 1.18 : 1); scene.kick(); } }

/* ================================================================ wiring and boot */
function segInit(id, cur, fn) { const box = $(id); box.querySelectorAll('button').forEach((b) => { b.setAttribute('aria-pressed', String(String(cur) === b.dataset.v)); b.onclick = () => { box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); snd.unlock(); snd.play('tap'); fn(b.dataset.v); }; }); }
function renderCast() { const n = prefs.count - 1; $('#scrSolo').classList.toggle('many', n >= 3); $('#castRow').innerHTML = castFor(n).map((c) => '<div class="co">' + faceSVG(c.face) + '<div><b>' + c.nm + '</b><span>' + c.trait + '</span></div></div>').join(''); $('#reCast').hidden = n >= 5; }
function wire() {
  ['#segFace', '#segFace2'].forEach((id) => { $(id).innerHTML = FACE_IDS.map((f) => '<button data-v="' + f + '" aria-label="' + f + '">' + faceSVG(f) + '</button>').join(''); });
  const faceSet = (v) => { pref('face', v); ['#segFace', '#segFace2'].forEach((id) => $$(id + ' button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)))); renderCast(); }; segInit('#segFace', prefs.face, faceSet); segInit('#segFace2', prefs.face, faceSet);
  $('#segColor').innerHTML = SEATS.map((s, i) => '<button data-v="' + i + '" aria-label="' + s.name + '"><i style="--c:' + s.hex + '"></i></button>').join('');
  $('#goSolo').onclick = () => { snd.unlock(); snd.play('punch'); showScreen('#scrSolo'); renderCast(); }; $('#goResume').onclick = () => { snd.unlock(); snd.play('punch'); if (!resumeSolo()) showTitle(); }; $('#goOnline').onclick = () => { snd.unlock(); snd.play('punch'); resetOnlineUI(); showScreen('#scrOnline'); };
  $('#goBack').onclick = async () => { const r = lastRoom(); if (!r) { showTitle(); return; } snd.play('tap'); showScreen('#scrOnline'); $('#onCode').value = r.code; if (!(await joinRoom(r.code))) keepRoom(null); };
  $('#goRules').onclick = () => { snd.play('tap'); openRules(); }; $('#goRecord').onclick = () => { snd.play('tap'); openRecords(); }; $('#goSettings').onclick = () => { snd.play('tap'); openSettings(); };
  $$('[data-back]').forEach((b) => { b.onclick = () => { snd.play('tap'); if (lobby && !match) closeLobby(); resetOnlineUI(); showTitle(); }; });
  segInit('#segCount', prefs.count, (v) => { pref('count', Number(v)); renderCast(); }); segInit('#segLevel', prefs.level, (v) => { pref('level', Number(v)); $('#levelNote').textContent = LEVEL_NOTE[prefs.level]; }); segInit('#segLen', prefs.len, (v) => pref('len', Number(v))); segInit('#lobLen', prefs.len, (v) => { pref('len', Number(v)); $$('#segLen button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); if (lobby && lobby.role === 'host') pushLobby(lobby); }); segInit('#segColor', prefs.color, (v) => pref('color', Number(v)));
  $('#levelNote').textContent = LEVEL_NOTE[prefs.level] || ''; $('#reCast').onclick = () => { snd.play('flip'); const o = prefs.cast.slice(), k = prefs.count - 1; const next = o.slice(k).concat(o.slice(0, k)); if (k >= 3) next.sort(() => Math.random() - 0.5); pref('cast', next); renderCast(); };
  $('#soloStart').onclick = () => {
    snd.unlock(); const d = store.get('save', null);
    if (d && d.s && d.s.phase !== 'over') { const l = openLayer(sheet('新しく始めますか？', '<p>途中のゲームが1つあります。新しく始めると、それは消えます。</p>', '<button class="btn plain" id="nsResume">続きから</button><button class="btn main" id="nsNew">新しく始める</button>')); l.querySelector('#nsResume').onclick = () => { closeLayer(); resumeSolo(); }; l.querySelector('#nsNew').onclick = () => { closeLayer(); store.del('save'); startSolo(false); }; return; }
    startSolo(false);
  };
  $('#onName').value = prefs.name; $('#onCreate').onclick = () => { snd.unlock(); hostRoom(); }; $('#onJoin').onclick = () => { snd.unlock(); joinRoom(); }; $('#onCode').addEventListener('input', (e) => { e.target.value = N.cleanCode(e.target.value); }); $('#onCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom(); });
  $('#lobAddCpu').onclick = () => { if (lobby && lobby.role === 'host') { snd.play('tap'); addCpu(lobby); } }; $('#lobStart').onclick = () => { if (lobby && lobby.role === 'host') { snd.unlock(); startHostMatch(lobby, false); } }; $('#lobLeave').onclick = () => { closeLobby(); resetOnlineUI(); showTitle(); };
  $('#lobInvite').onclick = async () => { if (!lobby) return; const url = location.origin + location.pathname + '?room=' + lobby.code; try { if (navigator.share) { await navigator.share({ title: 'チケット・トゥ・ライド', text: '部屋コード ' + lobby.code, url }); return; } } catch (e) { return; } try { await navigator.clipboard.writeText(url); $('#lobNote').textContent = '招待リンクをコピーしました。友達に送ってください。'; } catch (e) { $('#lobNote').textContent = url; } };
  $('#btnMenu').onclick = () => { snd.unlock(); snd.play('tap'); openMenu(); }; $('#btnHint').onclick = askHint; $('#btnStamp').onclick = () => { snd.unlock(); openStampPad(); };
  $('#btnView').onclick = () => { snd.unlock(); snd.play('tap'); if (scene.isOverview()) { hand = true; closeUp(); } else { hand = null; focusHome(true); } };
  $('#players').onclick = (e) => { const b = e.target.closest('.pl'); if (b) openPlayer(Number(b.dataset.p)); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if ($('#layer').firstChild) closeLayer(); else if (ui.sel >= 0) clearSel(); } });
  window.addEventListener('pagehide', () => { if (lobby && lobby.role === 'host') closeLobby(); else if (lobby) { try { lobby.link.close(); } catch (e) { /* ignore */ } } saveSolo(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { document.title = 'チケット・トゥ・ライド'; if (match) stayAwake(true); } });
  if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(layout.t); layout.t = setTimeout(layout, 30); }).observe($('#window')); window.addEventListener('resize', () => { clearTimeout(layout.t); layout.t = setTimeout(layout, 50); }); window.addEventListener('orientationchange', () => setTimeout(layout, 260));
}
async function boot() {
  buildDesk(); wire(); layout();
  try { await Promise.race([Promise.all([document.fonts.load('700 30px "BIZ UDPGothic"', '線路の長さと得点チケット'), document.fonts.load('700 30px "Barlow Condensed"', '0123456789')]), sleep(2500)]); } catch (e) { /* fonts are optional */ }
  try {
    await loadThree(); fx = createFx($('#fx'));
    scene = createScene($('#stage'), { quality: prefs.quality, speed: prefs.speed, keepFrame: TEST && params.get('keep') === '1', still: TEST && params.get('still') === '1', fixedQuality: TEST });
    labels = createLabels($('#labels'));
  } catch (e) { console.error(e); $('#loader').classList.add('err'); $('#loaderMsg').innerHTML = '3Dの地図を表示できませんでした。<br>ブラウザを新しくするか、別のブラウザで開いてください。'; return; }
  scene.on('tap', onBoardTap); scene.on('gesture', () => { hand = true; $('#stampPad').hidden = true; });
  scene.on('frame', () => { if (document.body.classList.contains('ingame')) { labels.update(scene); const o = scene.isOverview(), b = $('#btnView'), none = o && scene.whole > 21; if (b.hidden !== none) { b.hidden = none; clearOfButtons(); } if (b._o !== o) { b._o = o; b.innerHTML = icon(o ? 'zoom' : 'fit'); b.setAttribute('aria-label', o ? '自分のチケットのあたりへ寄る' : '地図全体を見る'); } } });
  scene.on('slow', () => { if (prefs.quality === 'high') { pref('quality', 'low'); scene.setQuality('low'); toast('動きを軽くするため、画質を下げました（設定で戻せます）'); } });
  bigText(); colorMarks(); labels.all(prefs.towns === 'all'); layout(); $('#loader').hidden = true;
  const room = N.cleanCode(params.get('room') || '');
  if (room.length === 4) { showTitle(); showScreen('#scrOnline'); $('#onCode').value = room; if (prefs.name) joinRoom(room); else { onlineErr('名前を入れて「入る」を押してください'); $('#onName').focus(); } } else showTitle();
}

/* hooks for the browser test */
window.__ttr = {
  get view() { return view; }, get match() { return match; }, get presenting() { return presenting; }, get presentStep() { return presentStep; }, get queueN() { return queue.length; }, get scene() { return scene; }, get ui() { return ui; }, get labels() { return labels; },
  act, tapCard, tapHand, tapTicket, onBoardTap, insetNow, focusHome, selectRoute, startSolo, openChoose, openOptions, openMyTickets, openPlayer, openRecords, openRules, openSettings, askHint, quitToTitle, runFinale, options, claimInfo, renderAll, ticketDone, tellLate, moment, showStamp, prefs
};
boot();
