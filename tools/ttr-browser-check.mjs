// チケット・トゥ・ライド: end-to-end check in a real browser (Chromium via Playwright, software WebGL).
//   node tools/ttr-browser-check.mjs              everything below
//   node tools/ttr-browser-check.mjs --shots DIR  also save screenshots into DIR
//   TTR_ONLY=rules,portrait,landscape,desktop,resume,online,sight,layout   run only some of the parts (TTR_SIZES=360x640,… for layout)
// rules      what a tap may and may not do: the first tap looks, the second commits; stale confirmations are refused
// portrait   a whole 3-player game on a phone held upright, landscape a whole short 5-player one held sideways
// desktop    a 4-player game with a mouse up to the middle, resume a reload in the middle and a save from the old version
// online     host + guest + CPU over BroadcastChannel (?net=local, no server): same board, stamps, reload, drop-out, rematch
// sight      everything can be seen: the whole map with all 36 names apart from each other, every ticket, all nine colours, every free line
// layout     nothing cut off, nothing covering anything else at the usual window sizes
// Moves are made through the interface the way a player would (the CPU only picks which move).
// Needs Playwright (npm i -g playwright) and Chromium. TTR_CHROMIUM=/path/to/chrome overrides the browser.
// TTR_VENDOR=/path/to/node_modules serves three.js / PeerJS / @fontsource fonts from local copies (offline check).
// TTR_GL="--use-gl=..." overrides the WebGL flags (the default software path is the one that renders this page headless).
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let playwright;
for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright', '/opt/npm-tools/node_modules/playwright', path.join(process.env.npm_config_prefix || '', 'lib/node_modules/playwright')]) {
  try { playwright = require(p); break; } catch (e) { /* try next */ }
}
if (!playwright) { console.error('Playwright was not found. Install it with: npm i -g playwright'); process.exit(2); }

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8796, BASE = `http://localhost:${PORT}/ticket-to-ride/`;
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? process.argv[shotsAt + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const VENDOR = process.env.TTR_VENDOR || '';
const ONLY = (process.env.TTR_ONLY || 'rules,portrait,landscape,desktop,resume,online,sight,layout').split(',');
const server = spawn(process.execPath, ['serve.js'], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const proxy = process.env.HTTPS_PROXY && !VENDOR ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined;
const failures = [];
let passed = 0;
function check(ok, msg) { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (ok) passed++; else failures.push(msg); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function fontCss() {
  const out = [];
  for (const [pkg, files] of [['biz-udpgothic', ['400', '700']], ['dela-gothic-one', ['400']], ['barlow-condensed', ['600', '700']]]) for (const f of files) {
    try { out.push(fs.readFileSync(path.join(VENDOR, '@fontsource', pkg, f + '.css'), 'utf8').replace(/url\(\.\/files\//g, 'url(https://fonts.gstatic.com/x/' + pkg + '/')); } catch (e) { /* not installed: system fonts */ }
  }
  return out.join('\n');
}
async function prep(ctx) {
  await ctx.route(/assets\/music\.js/, (r) => r.fulfill({ status: 200, body: '', contentType: 'text/javascript' }));
  if (!VENDOR) return;
  const cors = { 'access-control-allow-origin': '*' }, css = fontCss();
  await ctx.route(/three@0\.160\.0\/build\/three\.module\.min\.js/, (r) => r.fulfill({ path: path.join(VENDOR, 'three/build/three.module.min.js'), contentType: 'text/javascript', headers: cors }));
  await ctx.route(/peerjs@1\.5\.4\/dist\/peerjs\.min\.js/, (r) => r.fulfill({ path: path.join(VENDOR, 'peerjs/dist/peerjs.min.js'), contentType: 'text/javascript', headers: cors }));
  await ctx.route(/fonts\.googleapis\.com/, (r) => r.fulfill({ status: 200, body: css, contentType: 'text/css', headers: cors }));
  await ctx.route(/fonts\.gstatic\.com\/x\//, (r) => { const m = /\/x\/([^/]+)\/(.+)$/.exec(r.request().url().split('?')[0]); r.fulfill({ path: path.join(VENDOR, '@fontsource', m[1], 'files', m[2]), contentType: 'font/woff2', headers: cors }); });
}
function watchErrors(page, tag, list) {
  page.on('pageerror', (e) => list.push(`${tag}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|fonts\.g|ERR_FAILED|ERR_TUNNEL/.test(m.text())) list.push(`${tag}: ${m.text()}`); if (m.type() === 'warning' && /CPU move rejected/.test(m.text())) list.push(`${tag}: ${m.text()}`); });
}
const noErrors = (name, list) => check(!list.length, name + ': no errors in the page' + (list.length ? ' — ' + list.slice(0, 3).join(' | ') : ''));
async function shot(page, name) { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), timeout: 120000 }); }

const PHONE = { isMobile: true, hasTouch: true };
async function newCtx(browser, w, h, o = PHONE) { const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...o, proxy }); await prep(ctx); return ctx; }
async function open(ctx, tag, errors, { store = {}, q = '', speed = 8 } = {}) {
  const page = await ctx.newPage(); watchErrors(page, tag, errors);
  await page.addInitScript((s) => { for (const k in s) if (localStorage.getItem('ttr.' + k) == null) localStorage.setItem('ttr.' + k, JSON.stringify(s[k])); }, store);
  await page.goto(BASE + '?test=1&still=1&q=low&speed=' + speed + q);
  await page.waitForFunction(() => window.__ttr && window.__ttr.scene && document.querySelector('#loader').hidden, null, { timeout: 90000 });
  return page;
}
const idle = (page) => page.waitForFunction(() => { const a = window.__ttr; return a && a.view && !a.presenting && !(a.match && a.match.waiting) && !a.scene.busy; }, null, { timeout: 120000, polling: 50 });
const tap = async (page, sel) => { await page.locator(sel).first().click({ noWaitAfter: true, timeout: 15000 }); };
const actBtn = async (page, text) => { await page.locator('#actions .act', { hasText: text }).click({ noWaitAfter: true, timeout: 15000 }); };
async function tapBoard(page, x, y, touch) {
  const w = await page.evaluate(() => { const b = document.querySelector('#window').getBoundingClientRect(); return [b.x, b.y]; });
  if (touch) await page.touchscreen.tap(w[0] + x, w[1] + y); else await page.mouse.click(w[0] + x, w[1] + y);
}
const cpuMove = (page) => page.evaluate(() => window.TTR_AI.choose(window.__ttr.view, 3, window.TTR_ENG.mulberry32((Math.random() * 1e9) | 0)));
const freshStats = () => ({ keep: 0, cards: 0, claims: 0, tickets: 0, passes: 0, missTaps: 0, viaList: 0 });

/* one action through the interface; returns its kind */
async function uiMove(page, stats, touch = true) {
  const st = await page.evaluate(() => { const v = window.__ttr.view; return { phase: v.phase, turn: v.turn, me: v.me, step: v.step && v.step.k, offer: v.offer, layer: !!document.querySelector('#layer .sheet') }; });
  if (st.phase === 'over') return 'over';
  if (st.offer && (st.phase === 'setup' || st.step === 'tix')) {
    if (!st.layer) { await actBtn(page, 'チケットを見る'); await sleep(120); }
    const a = await cpuMove(page);
    for (const t of a.keep) await tap(page, '.bt[data-t="' + t + '"]');
    await tap(page, '#tkOk'); stats.keep++; return 'keep';
  }
  if (st.phase !== 'play' || st.turn !== st.me) return 'wait';
  const a = await cpuMove(page);
  if (a.t === 'card') {
    await tap(page, '#market .tc[data-i="' + a.i + '"]');
    if (stats.cards % 2) await tap(page, '#market .tc[data-i="' + a.i + '"]'); else await actBtn(page, '取る');
    stats.cards++;
  } else if (a.t === 'claim') {
    const twin = await page.evaluate((r) => window.TTR_MAP.routes[r].twin, a.r), same = (s) => s === a.r || (twin >= 0 && s === twin);
    if (stats.claims % 3 === 2) { await actBtn(page, '線路を敷く'); await page.waitForSelector('.op'); if (!await page.locator('.op[data-r="' + a.r + '"]').count() && await page.locator('#opAll').count()) await tap(page, '#opAll'); const at = await page.locator('.op[data-r="' + a.r + '"]').count() ? a.r : twin; await tap(page, '.op[data-r="' + at + '"]'); stats.viaList++; }
    else {
      const p = await page.evaluate(async (r) => { const s = window.__ttr.scene; await s.showRoute(r, window.__ttr.insetNow()); return s.screenOfRoute(r); }, a.r);
      await tapBoard(page, p[0], p[1], touch); await page.waitForFunction(() => window.__ttr.ui.sel >= 0, null, { timeout: 1500 }).catch(() => {});
      if (!same(await page.evaluate(() => window.__ttr.ui.sel))) { stats.missTaps++; await page.evaluate((r) => window.__ttr.selectRoute(r), a.r); }
    }
    const idx = await page.evaluate((a) => window.__ttr.claimInfo(window.__ttr.ui.sel).pays.findIndex((p) => p.c === a.c && p.k === a.k), a);
    if (idx > 0) await tap(page, '#panel .pay[data-i="' + idx + '"]');
    await actBtn(page, '線路を敷く'); stats.claims++;
  } else if (a.t === 'tickets') { await actBtn(page, 'チケット'); await actBtn(page, '引く'); stats.tickets++; }
  else { await actBtn(page, 'パス'); stats.passes++; }
  return a.t;
}
async function play(page, stats, moves, touch) {
  let n = 0;
  for (let i = 0; i < 6000 && n < moves; i++) { await idle(page); const k = await uiMove(page, stats, touch); if (k === 'over') break; if (k === 'wait') { await sleep(60); continue; } n++; }
  await idle(page); return n;
}
async function startSolo(page) { await tap(page, '#goSolo'); await tap(page, '#soloStart'); await page.waitForSelector('.bt', { timeout: 30000 }); }
const state = (page) => page.evaluate(() => { const v = window.__ttr.view; return JSON.stringify({ owner: v.owner, pts: v.pl.map((q) => q.pts), trains: v.pl.map((q) => q.trains), cards: v.pl.map((q) => q.cards), face: v.face, deck: v.deckN, turn: v.turn, phase: v.phase }); });

/* ---------------------------------------------------------------- the first tap looks, the second commits */
async function rulesOfTaps(browser) {
  const ctx = await newCtx(browser, 412, 800), errors = [], page = await open(ctx, 'taps', errors, { store: { count: 2, level: 1 } });
  await startSolo(page); await uiMove(page, freshStats());
  const mine = () => page.waitForFunction(() => { const a = window.__ttr, v = a.view; return !a.presenting && v.phase === 'play' && v.turn === v.me && !v.step; }, null, { timeout: 60000, polling: 50 });
  await mine();
  // a quiet position of one's own: the rest of the test only looks at what leaves the page
  await page.evaluate(() => {
    const a = window.__ttr, v = a.view, s = a.match.s; s.pl[0].hand = s.pl[0].hand.map(() => 8); v.hand = s.pl[0].hand.slice(); v.pl[0].cards = 72; s.face = [2, 8, 3, 4, 5]; v.face = s.face.slice(); a.renderAll();
    window.sent = []; const E = window.TTR_ENG, real = E.apply; E.apply = (st, x) => { if (st === s) window.sent.push(x); return { ok: false, err: 'test' }; }; window.unhook = () => { E.apply = real; };
  });
  const sent = () => page.evaluate(() => window.sent.splice(0)), card = (i) => tap(page, '#market .tc[data-i="' + i + '"]');
  await card(0); check((await sent()).length === 0 && await page.evaluate(() => window.__ttr.ui.card === 0), 'taps: the first tap on a card only lifts it');
  await actBtn(page, 'やめる'); check((await sent()).length === 0 && await page.evaluate(() => window.__ttr.ui.card === -1), 'taps: cancel takes nothing');
  await card(0); await card(0); let s = await sent(); check(s.length === 1 && s[0].t === 'card' && s[0].i === 0, 'taps: the second tap takes exactly that card');
  await card(1); check(/1枚で番が終わ/.test(await page.textContent('#sub')), 'taps: a face-up SL says that it ends the turn'); await actBtn(page, 'やめる');
  await card(5); await actBtn(page, '取る'); s = await sent(); check(s.length === 1 && s[0].i === 5, 'taps: the deck is taken with the button too');
  await card(2); await page.evaluate(() => { window.__ttr.view.face[2] = 6; }); await actBtn(page, '取る'); check((await sent()).length === 0, 'taps: a card that has changed since is not taken'); await page.evaluate(() => { window.__ttr.view.face[2] = 3; window.__ttr.renderAll(); });
  await card(2); await page.evaluate(() => { window.__ttr.view.ply++; }); await actBtn(page, '取る'); check((await sent()).length === 0, 'taps: an outdated confirmation is refused');
  await page.evaluate(() => { const a = window.__ttr; a.view.step = { k: 'draw2' }; a.renderAll(); }); await card(1); await card(1); check((await sent()).length === 0, 'taps: a face-up SL cannot be the second card'); await page.evaluate(() => { const a = window.__ttr; a.view.step = null; a.renderAll(); });
  const r = await page.evaluate(() => window.TTR_MAP.routes.findIndex((R) => R.len === 6 && R.twin < 0 && R.col !== 9)); await page.evaluate((r) => window.__ttr.onBoardTap({ kind: 'route', r }), r);
  const txt = await page.textContent('#panel'), names = await page.evaluate((r) => { const M = window.TTR_MAP, R = M.routes[r]; return [M.cities[R.a].ja, M.cities[R.b].ja]; }, r);
  check((await sent()).length === 0 && names.every((n) => txt.includes(n)) && /15点/.test(txt) && /×6/.test(txt), 'taps: a line shows its cities, points and price before anything is spent');
  await actBtn(page, '線路を敷く'); s = await sent(); check(s.length === 1 && s[0].t === 'claim' && s[0].r === r, 'taps: only the button lays it');
  await page.evaluate((r) => { const a = window.__ttr; a.onBoardTap({ kind: 'route', r }); }, r); await page.evaluate((r) => { window.__ttr.view.owner[r] = 1; }, r); await actBtn(page, '線路を敷く'); check((await sent()).length === 0, 'taps: a line somebody took meanwhile is not laid'); await page.evaluate((r) => { const a = window.__ttr; a.view.owner[r] = -1; a.renderAll(); }, r);
  await page.evaluate((r) => { const a = window.__ttr; a.onBoardTap({ kind: 'route', r }); a.view.hand.fill(0); }, r); await actBtn(page, '線路を敷く'); check((await sent()).length === 0, 'taps: the price is checked again at the button');
  await page.evaluate(() => { const a = window.__ttr; a.view.hand.fill(8); a.view.turn = 1; a.renderAll(); }); await card(0); check((await sent()).length === 0 && await page.evaluate(() => window.__ttr.ui.card === -1), "taps: nothing can be taken on somebody else's turn");
  await page.evaluate(() => { const a = window.__ttr; a.view.turn = 0; a.renderAll(); }); await tap(page, '#btnHint'); check(await page.evaluate(() => { const u = window.__ttr.ui; return !!u.hint && (u.sel >= 0 || u.card >= 0 || u.ask === 'tickets'); }) && (await sent()).length === 0, 'taps: a hint points at a move and plays nothing');
  noErrors('taps', errors); await ctx.close();
}

/* ---------------------------------------------------------------- whole games */
async function soloGame(browser, name, w, h, o) {
  const ctx = await newCtx(browser, w, h, o.mouse ? {} : PHONE), errors = [], page = await open(ctx, name, errors, { store: { count: o.n, level: 2, len: o.len || 45 }, speed: o.speed || 12 });
  await shot(page, name + '-title'); await startSolo(page); await shot(page, name + '-tickets');
  const stats = freshStats(); let moves = await play(page, stats, 12, !o.mouse); await shot(page, name + '-play');
  if (o.moves !== 12) moves += await play(page, stats, o.moves || 5000, !o.mouse);
  const v = await page.evaluate(() => { const v = window.__ttr.view; return { phase: v.phase, len: v.len, rows: v.result && v.result.rows, trains: v.pl.map((q) => q.trains) }; });
  if (o.full) {
    check(v.phase === 'over', name + ': the game was played to the end through the interface (' + moves + ' actions)');
    check(v.rows && v.rows.every((r) => r.total === r.route + r.plus - r.minus + r.bonus), name + ': final scores add up');
    check(v.rows && v.rows.some((r) => r.bonus === 10), name + ': someone got the longest path bonus');
    check(Math.min(...v.trains) <= 2 && v.len === (o.len || 45), name + ': the game ended after someone ran down to 2 trains or fewer (' + v.len + ' each)');
    await page.waitForSelector('#fiTitle', { timeout: 60000 });
    const shown = await page.evaluate(() => [...document.querySelectorAll('#finale .fr')].map((e) => [Number(e.dataset.p), Number(e.querySelector('.tot').textContent)]));
    check(shown.length === o.n && shown.every(([p, t]) => v.rows[p].total === t) && shown.every(([p], i) => !i || v.rows[shown[i - 1][0]].rank <= v.rows[p].rank), name + ': the last count shows every total, best first');
    check(await page.evaluate(() => !localStorage.getItem('ttr.save') && JSON.parse(localStorage.getItem('ttr.rec')).games === 1), name + ': the finished game went into the records and is not offered again');
    await shot(page, name + '-result'); await tap(page, '#fiAgain'); await page.waitForFunction(() => window.__ttr.view && window.__ttr.view.phase === 'setup', null, { timeout: 20000 });
    check(await page.evaluate(() => window.__ttr.match.series.games === 1 && document.querySelector('#finale').hidden), name + ': もう一度 deals a new game with the same people');
  } else check(v.phase === 'play' && stats.claims + stats.cards > 0, name + ': moves made through the interface');
  check(stats.claims > 0 && stats.missTaps <= Math.max(1, stats.claims / 6), name + ': lines laid by tapping the board or the list (' + stats.claims + ', ' + stats.missTaps + ' taps needed help)');
  noErrors(name, errors); console.log('     ' + JSON.stringify(stats) + (v.rows ? ' totals ' + v.rows.map((r) => r.total).join('/') : ''));
  await ctx.close();
}

/* ---------------------------------------------------------------- saves */
async function resume(browser) {
  const ctx = await newCtx(browser, 412, 800), errors = [], page = await open(ctx, 'resume', errors, { store: { count: 3, level: 1 } });
  await startSolo(page); await play(page, freshStats(), 8, true); await page.waitForFunction(() => { const a = window.__ttr, v = a.view; return !a.presenting && v.turn === v.me; }, null, { timeout: 60000 });
  const before = await state(page); await page.reload(); await page.waitForFunction(() => window.__ttr && window.__ttr.scene && document.querySelector('#loader').hidden, null, { timeout: 90000 });
  check(await page.locator('#goResume').isVisible(), 'resume: the title offers 続きから'); await tap(page, '#goResume'); await idle(page);
  check(await state(page) === before, 'resume: the board, hands, scores and turn are the same after a reload'); const st = freshStats(); await play(page, st, 4, true); check(st.cards + st.claims + st.tickets > 0, 'resume: the game goes on');
  // a save written by the version before the redesign: no faces, styles or length, the log as plain strings
  await page.evaluate(() => { const E = window.TTR_ENG, AI = window.TTR_AI, s = E.newGame({ n: 4, seed: 9 }), rng = E.mulberry32(4); delete s.len; for (let p = 0; p < 4; p++) E.apply(s, Object.assign({ p }, AI.choose(E.viewFor(s, p), 2, rng))); for (let i = 0; i < 40; i++) E.apply(s, Object.assign({ p: s.turn }, AI.choose(E.viewFor(s, s.turn), 2, rng)));
    window.__ttr.quitToTitle(); localStorage.setItem('ttr.save', JSON.stringify({ v: 1, s, players: [{ nm: 'あなた', kind: 'me', cpu: 0, color: 2 }, { nm: 'アオイ', kind: 'cpu', cpu: 2, color: 0 }, { nm: 'レン', kind: 'cpu', cpu: 3, color: 1 }, { nm: 'ミナ', kind: 'cpu', cpu: 1, color: 3 }], level: 2, series: { games: 2, wins: [1, 1, 0, 0], first: 1 }, log: ['前の版の記録'], at: Date.now() })); });
  await page.reload(); await page.waitForFunction(() => window.__ttr && window.__ttr.scene && document.querySelector('#loader').hidden, null, { timeout: 90000 }); await tap(page, '#goResume'); await idle(page);
  const s2 = freshStats(); await play(page, s2, 6, true); check(s2.cards + s2.claims + s2.tickets > 0, 'resume: a save from the old version can be continued'); await shot(page, 'resume-old');
  noErrors('resume', errors); await ctx.close();
}

/* ---------------------------------------------------------------- online */
async function online(browser) {
  const ctx = await newCtx(browser, 390, 800), errors = [], q = '&net=local', store = { count: 3, level: 2 };
  const host = await open(ctx, 'host', errors, { q, store }), guest = await open(ctx, 'guest', errors, { q, store });
  await tap(host, '#goOnline'); await host.fill('#onName', 'ホスト'); await tap(host, '#onCreate');
  await host.waitForFunction(() => /^[A-Z0-9]{4}$/.test(document.querySelector('#lobCode').textContent), null, { timeout: 20000 }); const code = await host.textContent('#lobCode');
  await tap(guest, '#goOnline'); await guest.fill('#onName', 'ゲスト'); await guest.fill('#onCode', code); await tap(guest, '#onJoin');
  await host.waitForFunction(() => document.querySelectorAll('#lobSeats .seat').length === 2, null, { timeout: 20000 }); await tap(host, '#lobAddCpu');
  await guest.waitForFunction(() => document.querySelectorAll('#lobSeats .seat').length === 3, null, { timeout: 20000 }); check(true, 'online: the guest joined room ' + code + ' and sees the CPU seat'); await shot(host, 'online-lobby');
  await tap(host, '#lobStart'); await guest.waitForFunction(() => window.__ttr.view && window.__ttr.view.phase === 'setup', null, { timeout: 20000 });
  const stats = freshStats(); let G = guest;
  const both = async (moves) => {
    let n = 0;
    for (let i = 0; i < 4000 && n < moves; i++) {
      let acted = false;
      for (const page of [host, G]) {
        if (!await page.evaluate(() => { const a = window.__ttr; return !!(a.view && !a.presenting && !(a.match && a.match.waiting) && !a.scene.busy); })) continue;
        const k = await uiMove(page, stats); if (k !== 'wait' && k !== 'over') { n++; acted = true; }
      }
      if (await host.evaluate(() => window.__ttr.view.phase === 'over')) break; if (!acted) await sleep(80);
    }
    await idle(host); await idle(G); await sleep(300); return n;
  };
  const same = async (what) => { for (let i = 0; i < 40; i++) { await idle(host); await idle(G); if (await state(host) === await state(G)) { check(true, 'online: host and guest see the same board, scores, cards and row ' + what); return; } await sleep(200); } check(false, 'online: host and guest see the same board, scores, cards and row ' + what); };
  await both(24); await same('after 24 moves'); check(stats.claims > 0, 'online: lines were laid from both screens');
  const colors = async (p) => p.evaluate(() => window.__ttr.match.players.map((x) => x.color + x.face).join()); check(await colors(host) === await colors(G), 'online: both show the same colours and faces');
  await tap(G, '#btnStamp'); await tap(G, '#stampPad button[data-i="2"]'); await host.waitForSelector('.bub.stamp', { timeout: 8000 }).then(() => check(true, 'online: a stamp from the guest shows on the host'), () => check(false, 'online: a stamp from the guest shows on the host')); await shot(host, 'online-stamp');
  // the guest's page is closed and opened again: the title offers the way back to the same seat
  const seat = await G.evaluate(() => window.__ttr.view.me); await G.reload(); await G.waitForFunction(() => window.__ttr && window.__ttr.scene && document.querySelector('#loader').hidden, null, { timeout: 90000 });
  check(await G.locator('#goBack').isVisible(), 'online: after a reload the guest is offered さっきの部屋にもどる'); await tap(G, '#goBack'); await G.waitForFunction(() => window.__ttr.view, null, { timeout: 20000 });
  check(await G.evaluate(() => window.__ttr.view.me) === seat, 'online: the guest is back in the same seat'); await both(6); await same('after coming back');
  // the guest leaves for good: the CPU plays the seat and the game goes on
  await G.evaluate(() => window.__ttr.quitToTitle()); const ply = await host.evaluate(() => window.__ttr.view.ply);
  for (let i = 0; i < 400; i++) { await idle(host); const k = await uiMove(host, stats); if (k === 'wait') await sleep(80); if (await host.evaluate((p) => window.__ttr.view.ply > p + 14 || window.__ttr.view.phase === 'over', ply)) break; }
  check(await host.evaluate((p) => window.__ttr.view.ply > p + 9 && window.__ttr.match.players.some((x) => x.sub), ply), 'online: when a guest leaves, the CPU takes the seat over'); await shot(host, 'online-sub');
  // the host ends the room
  await tap(host, '#btnMenu'); await tap(host, '#mnQuit'); await tap(host, '#qOk'); await host.waitForSelector('#scrTitle:not([hidden])', { timeout: 8000 }); check(true, 'online: the host can close the room');
  noErrors('online', errors); await ctx.close();
}

/* ---------------------------------------------------------------- everything can be seen, without moving the map or scrolling the desk */
async function allInSight(browser) {
  for (const [w, h, n, mouse] of [[360, 640, 4], [412, 740, 3], [390, 664, 5], [740, 360, 3], [915, 412, 5], [1366, 768, 4, true]]) {
    const name = w + 'x' + h, ctx = await newCtx(browser, w, h, mouse ? {} : PHONE), errors = [], page = await open(ctx, name, errors, { store: { count: n, level: 2 }, speed: 20 });
    await startSolo(page); await page.waitForFunction(() => !window.__ttr.scene.busy, null, { timeout: 20000 }); await sleep(700);
    const cover = await page.evaluate(() => {
      const M = window.TTR_MAP, win = document.querySelector('#window').getBoundingClientRect(), s = document.querySelector('#layer .sheet').getBoundingClientRect(), out = [], b = [...document.querySelectorAll('.city')].map((d) => (d.hidden ? null : d.firstChild.getBoundingClientRect())), hits = (p, q, k) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > k && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > k;
      b.forEach((x, i) => { const n = M.cities[i].ja; if (!x) { out.push('no name for ' + n); return; } if (hits(x, s, 2)) out.push(n + ' lies under the tickets'); if (x.left < win.left - 2 || x.right > win.right + 2 || x.top < win.top - 2) out.push(n + ' is cut off'); b.slice(i + 1).forEach((y, j) => { if (y && hits(x, y, 2.5)) out.push(n + ' lies on ' + M.cities[i + 1 + j].ja); }); });
      return out;
    });
    check(!cover.length, 'sight ' + name + ': the whole map while the tickets are chosen' + (cover.length ? ' — ' + cover.slice(0, 6).join(' | ') : '')); await shot(page, 'sight-' + name + '-tickets');
    await uiMove(page, freshStats(), !mouse); await play(page, freshStats(), 6, !mouse);
    for (let i = 0; i < 600; i++) { await idle(page); if (await page.evaluate(() => { const v = window.__ttr.view; return v.turn === v.me && !v.step; })) break; if (await uiMove(page, freshStats(), !mouse) === 'wait') await sleep(60); }
    const bad = await page.evaluate(async () => {
      const a = window.__ttr, M = window.TTR_MAP, P = window.TTR_PLAN, out = [], $$ = (s) => [...document.querySelectorAll(s)], rest = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const tix of [a.view.tix, [0, 7, 13, 21, 27], [3, 11, 19]]) {
        a.view.tix = tix; a.renderAll(); await rest(450); const at = tix.length + ' tickets: ';
        const win = document.querySelector('#window').getBoundingClientRect(), names = $$('.city').map((d, i) => ({ i, t: M.cities[i].ja, hidden: d.hidden, b: d.firstChild.getBoundingClientRect(), p: a.scene.screenOfCity(i) })), over = (p, q, k) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > k && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > k;
        names.forEach((x) => { if (x.p[0] < 4 || x.p[0] > win.width - 4 || x.p[1] < 4 || x.p[1] > win.height - 4) out.push(at + x.t + ' is outside the window'); if (x.hidden) out.push(at + 'no name for ' + x.t); else if (x.b.left < win.left - 2 || x.b.right > win.right + 2 || x.b.top < win.top - 2 || x.b.bottom > win.bottom + 2) out.push(at + 'the name ' + x.t + ' is cut off'); });
        names.forEach((x, i) => names.slice(i + 1).forEach((y) => { if (!x.hidden && !y.hidden && over(x.b, y.b, 2.5)) out.push(at + x.t + ' lies on ' + y.t); }));
        $$('#window .mb').filter((b) => b.getBoundingClientRect().width).forEach((b) => names.forEach((x) => { if (!x.hidden && over(x.b, b.getBoundingClientRect(), 3)) out.push(at + x.t + ' lies under a button'); }));
        const box = document.querySelector('#tickets').getBoundingClientRect(); $$('#tickets .tk').forEach((e) => { const b = e.getBoundingClientRect(); if (b.right > box.right + 1 || b.bottom > box.bottom + 1 || b.width < 60) out.push(at + 'a ticket is out of sight: ' + e.textContent); }); if ($$('#tickets .tk').length !== tix.length) out.push(at + 'not all tickets are shown');
      }
      if ($$('#hand .hc').filter((e) => e.getBoundingClientRect().width >= 24).length !== 9) out.push('not all nine colours are in the hand');
      // the list: every free line once, by colour when asked
      const free = M.routes.map((R, r) => r).filter((r) => P.open(a.view, r)), once = free.filter((r) => { const R = M.routes[r]; return !(R.twin >= 0 && R.twin < r && M.routes[R.twin].col === R.col && free.includes(R.twin)); });
      a.openOptions(); await rest(60); const rows = () => $$('.op').map((e) => Number(e.dataset.r)), key = (r) => { const R = M.routes[r]; return Math.min(R.a, R.b) + '-' + Math.max(R.a, R.b) + ':' + R.col; }, want = once.map(key).sort().join();
      for (const k of ['good', 'col', 'pts']) { document.querySelector('#opSort [data-v="' + k + '"]').click(); await rest(30); if (rows().map(key).sort().join() !== want) out.push('the list (' + k + ') does not hold every free line'); }
      document.querySelector('#opSort [data-v="col"]').click(); await rest(30); const cols = rows().map((r) => M.routes[r].col); if (cols.some((c, i) => i && c < cols[i - 1])) out.push('the list is not in the order of the colours');
      for (const c of [2, 6, 9]) { const b = document.querySelector('#opCols [data-c="' + c + '"]'); if (!b) continue; b.click(); await rest(60); const s = document.querySelector('.sheet-b'), t = document.querySelector('.ol h4[data-c="' + c + '"]').getBoundingClientRect().top - s.getBoundingClientRect().top; if ((t < -2 || t > 30) && s.scrollTop + s.clientHeight < s.scrollHeight - 2) out.push('the colour ' + c + ' does not lead to its lines'); }
      document.querySelector('[data-close]').click(); await rest(60);
      // a colour one has no card of shows its lines too
      const none = a.view.hand.findIndex((x, c) => !x && c < 8); if (none >= 0) { a.tapHand(none); if (a.ui.color !== none) out.push('a colour without cards cannot be looked at'); a.tapHand(none); }
      return out;
    });
    check(!bad.length, 'sight ' + name + ': the whole map, all names, tickets, colours and lines' + (bad.length ? ' — ' + bad.slice(0, 6).join(' | ') + (bad.length > 6 ? ' … ' + bad.length : '') : '')); await shot(page, 'sight-' + name); if (errors.length) noErrors('sight ' + name, errors); await ctx.close();
  }
}

/* ---------------------------------------------------------------- nothing cut off, nothing on top of anything else */
async function layoutSizes(browser) {
  const only = process.env.TTR_SIZES ? process.env.TTR_SIZES.split(',') : null;
  for (const [w, h, n, mouse] of [[320, 568, 3], [360, 640, 5], [412, 800, 4], [390, 844, 2], [768, 1024, 5], [640, 330, 4], [740, 360, 5], [915, 412, 3], [1024, 768, 5, true], [1366, 768, 4, true], [1920, 1000, 5, true]]) {
    if (only && !only.includes(w + 'x' + h)) continue;
    const name = w + 'x' + h + ' ' + n + 'p', ctx = await newCtx(browser, w, h, mouse ? {} : PHONE), errors = [], page = await open(ctx, name, errors, { store: { count: n, level: 2 }, speed: 20 }), bad = [];
    const look = async (where) => {
      const r = await page.evaluate(() => {
        const out = [], W = innerWidth, H = innerHeight, vis = (e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.visibility !== 'hidden' && b.width > 0 && b.height > 0; }, B = (s) => { const e = document.querySelector(s); return e && vis(e) ? e.getBoundingClientRect() : null; };
        if (document.documentElement.scrollWidth > W + 1) out.push('page wider than the window');
        document.querySelectorAll('button,select,input,h2,h3,#flap,#sub,.pl-s,.pl-p,.tk-c').forEach((e) => { if (!vis(e) || e.closest('#tickets,.pays,.sheet-b,.card-b,#log,.fi-b')) return; const b = e.getBoundingClientRect(); if (b.left < -1 || b.right > W + 1 || b.top < -1 || b.bottom > H + 1) out.push((e.id || e.className || e.tagName) + ' outside the window ' + [b.left, b.top, b.right, b.bottom].map(Math.round)); });
        // a long ticket name is set narrower to fit: what counts is where it ends
        document.querySelectorAll('.tk-c').forEach((e) => { const i = e.firstElementChild; if (vis(e) && i.getBoundingClientRect().right > e.getBoundingClientRect().right + 1) out.push('ticket name cut "' + e.textContent + '"'); });
        document.querySelectorAll('.pl-s,.pl-p,.act,.btn,.seg button,.co b,.bt .c,.hc,.op .c,.cols button,#msg').forEach((e) => { const cs = getComputedStyle(e); if (vis(e) && e.scrollWidth > e.clientWidth + 2 && cs.display !== 'inline' && !(e.classList.contains('hc') && cs.overflowX === 'visible')) out.push('text cut in ' + (e.id || e.className) + ' "' + e.textContent.slice(0, 16) + '" ' + e.scrollWidth + '>' + e.clientWidth); });
        const area = ['#players', '#window', '#tickets', '#market', '#hand', '#bar'].map((s) => [s, B(s)]).filter((x) => x[1]);
        area.forEach(([a, p], i) => area.slice(i + 1).forEach(([b, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1.5) out.push(a + ' over ' + b); }));
        const hand = [...document.querySelectorAll('#hand .hc,#market .tc')].filter(vis); if (document.body.classList.contains('ingame') && !document.querySelector('#layer .sheet') && hand.some((e) => e.getBoundingClientRect().width < 24)) out.push('cards too small to press');
        const win = B('#window'); if (document.body.classList.contains('ingame') && win && (win.width < W * 0.42 || win.height < H * 0.3)) out.push('the map window is too small ' + Math.round(win.width) + 'x' + Math.round(win.height));
        return out;
      }); r.forEach((x) => bad.push(where + ': ' + x));
    };
    await look('title'); await tap(page, '#goSolo'); await look('setup'); await tap(page, '#soloStart'); await page.waitForSelector('.bt'); await sleep(350); await look('tickets'); await uiMove(page, freshStats(), !mouse); await play(page, freshStats(), 7, !mouse);
    await page.waitForFunction(() => { const a = window.__ttr, v = a.view; return !a.presenting && v.turn === v.me; }, null, { timeout: 60000 }); await look('turn'); await shot(page, 'size-' + w + 'x' + h);
    await page.evaluate(() => { const a = window.__ttr, s = a.match.s; s.pl[0].hand = s.pl[0].hand.map(() => 12); a.view.hand = s.pl[0].hand.slice(); a.view.step = null; a.view.pl.forEach((q, i) => { q.pts = 128 + i; q.cards = 24; q.tixN = 12; }); a.renderAll(); a.selectRoute(window.TTR_MAP.routes.findIndex((R, r) => R.len === 6 && R.col === 9 && a.view.owner[r] < 0)); }); await sleep(250); await look('line, large numbers'); await shot(page, 'size-' + w + 'x' + h + '-line');
    await page.evaluate(() => { document.querySelector('.pn-x').click(); window.__ttr.openOptions(); }); await sleep(150); await look('list'); await page.evaluate(() => { document.querySelector('[data-close]').click(); window.__ttr.openPlayer(1); }); await sleep(150); await look('player'); await page.evaluate(() => { document.querySelector('[data-close]').click(); window.__ttr.openSettings(); }); await sleep(150); await look('settings');
    check(!bad.length, 'layout ' + name + (bad.length ? ' — ' + [...new Set(bad)].slice(0, 6).join(' | ') : '')); if (errors.length) noErrors('layout ' + name, errors); await ctx.close();
  }
}

(async () => {
  await sleep(500);
  const launch = { args: (process.env.TTR_GL || '--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist').split(' ') };
  if (process.getuid && process.getuid() === 0) launch.args.push('--no-sandbox');
  if (process.env.TTR_CHROMIUM) launch.executablePath = process.env.TTR_CHROMIUM;
  const browser = await playwright.chromium.launch(launch);
  const run = async (k, f) => { if (!ONLY.includes(k)) return; try { await f(); } catch (e) { check(false, k + ' stopped: ' + (e && e.message ? e.message.split('\n').slice(0, 9).join(' ') : e)); for (const c of browser.contexts()) { if (SHOTS) for (const p of c.pages()) await p.screenshot({ path: path.join(SHOTS, k + '-stopped.png') }).catch(() => {}); await c.close().catch(() => {}); } } };
  await run('rules', () => rulesOfTaps(browser));
  await run('portrait', () => soloGame(browser, 'portrait', 412, 800, { n: 3, full: true }));
  await run('landscape', () => soloGame(browser, 'landscape', 860, 370, { n: 5, full: true, len: 30, speed: 16 }));
  await run('desktop', () => soloGame(browser, 'desktop', 1366, 768, { n: 4, moves: 12, mouse: true }));
  await run('resume', () => resume(browser));
  await run('online', () => online(browser));
  await run('sight', () => allInSight(browser));
  await run('layout', () => layoutSizes(browser));
  await browser.close();
  server.kill();
  console.log(failures.length ? failures.length + ' FAILED, ' + passed + ' passed' : 'all ' + passed + ' browser checks passed');
  process.exit(failures.length ? 1 : 0);
})();
