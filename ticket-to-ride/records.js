/* チケット・トゥ・ライド — 旅の記録: what this device remembers between games (scores, a stamp for every city reached,
   medals). Kept in localStorage; nothing is sent anywhere. */
const M = window.TTR_MAP;
const KEY = 'ttr.rec';
const fresh = () => ({ v: 1, games: 0, wins: 0, best: 0, bestLen: 0, tix: 0, tixMax: 0, trains: 0, by: {}, cities: {}, medals: {}, hist: [], streak: 0, maxStreak: 0, online: 0 });
let R = null;
export function load() { if (R) return R; try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); R = d && d.v === 1 ? Object.assign(fresh(), d) : fresh(); } catch (e) { R = fresh(); } return R; }
function save() { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch (e) { /* private mode */ } }
export function reset() { R = fresh(); save(); }

const WEST = [0, 1, 2, 3, 4], EAST = [26, 27, 28, 30, 31, 34, 35], NORTH = [0, 12, 13, 24, 25, 26], GULF = [19, 20, 35];
function groups(routes) {      // the cities joined by one's own lines, group by group
  const id = {}; const find = (a) => (id[a] === a ? a : (id[a] = find(id[a])));
  routes.forEach((r) => { const { a, b } = M.routes[r]; if (id[a] == null) id[a] = a; if (id[b] == null) id[b] = b; id[find(a)] = find(b); });
  const g = {}; Object.keys(id).forEach((c) => { const f = find(+c); (g[f] = g[f] || []).push(+c); });
  return Object.values(g);
}
const joins = (gs, A, B) => gs.some((g) => g.some((c) => A.includes(c)) && g.some((c) => B.includes(c)));
/* t: name, d: what it takes. ok(result of this game, record after it) */
export const MEDALS = [
  { id: 'first', t: 'はじめての開通', d: '1ゲーム遊びきる', ok: () => true },
  { id: 'win1', t: '一番列車', d: 'はじめて勝つ', ok: (g) => g.win },
  { id: 'win3', t: 'つよい相手に勝利', d: '「つよい」のCPUに勝つ', ok: (g) => g.win && g.cpu && g.level >= 3 },
  { id: 'win4', t: '最強越え', d: '「最強」のCPUに勝つ', ok: (g) => g.win && g.cpu && g.level >= 4 },
  { id: 'win5p', t: '満員電車の王', d: '5人戦で勝つ', ok: (g) => g.win && g.n === 5 },
  { id: 'streak3', t: '3連勝', d: '3回続けて勝つ', ok: (g, r) => r.streak >= 3 },
  { id: 'p100', t: '100点の旅', d: '1ゲームで100点以上', ok: (g) => g.full && g.total >= 100 },
  { id: 'p130', t: '130点の旅', d: '1ゲームで130点以上', ok: (g) => g.full && g.total >= 130 },
  { id: 'p150', t: '150点の旅', d: '1ゲームで150点以上', ok: (g) => g.full && g.total >= 150 },
  { id: 'tix5', t: '改札の達人', d: '1ゲームでチケットを5枚達成', ok: (g) => g.done >= 5 },
  { id: 'clean', t: '全線踏破', d: 'チケット3枚以上を1枚も落とさず達成', ok: (g) => g.done >= 3 && g.done === g.tix },
  { id: 'len35', t: '長距離走者', d: '一筆書き35両以上', ok: (g) => g.len >= 35 },
  { id: 'six3', t: '大陸の鉄路', d: '6両の線路を1ゲームで3本', ok: (g) => g.routes.filter((r) => M.routes[r].len === 6).length >= 3 },
  { id: 'coast', t: '大陸横断', d: '太平洋岸と大西洋岸をつなぐ', ok: (g) => joins(g.groups, WEST, EAST) },
  { id: 'gulf', t: '大陸縦断', d: 'カナダと南の海岸をつなぐ', ok: (g) => joins(g.groups, NORTH, GULF) },
  { id: 'turn', t: '逆転の終着駅', d: '最後の計算で追いぬいて勝つ', ok: (g) => g.win && g.behind },
  { id: 'friend', t: '相席の旅', d: 'オンライン対戦を1回遊ぶ', ok: (g) => g.online },
  { id: 'st12', t: 'スタンプ12駅', d: '12の都市に線路を通す', ok: (g, r) => Object.keys(r.cities).length >= 12 },
  { id: 'st24', t: 'スタンプ24駅', d: '24の都市に線路を通す', ok: (g, r) => Object.keys(r.cities).length >= 24 },
  { id: 'st36', t: '全36駅制覇', d: 'すべての都市に線路を通す', ok: (g, r) => Object.keys(r.cities).length >= 36 }
];
/* a finished game → what is new: { best, bestLen, stamps: [city], medals: [medal] } */
export function addGame(v, o) {
  load();
  const me = v.me, row = v.result.rows[me], routes = v.pl[me].routes, others = v.result.rows.filter((r) => r.p !== me);
  const g = {
    total: row.total, len: row.longest, done: row.done, tix: row.tix.length, win: row.rank === 1 && v.result.winners.length < v.n, rank: row.rank, n: v.n, level: o.level || 0, cpu: !!o.cpu, online: !!o.online, full: !o.short,
    routes, groups: groups(routes), behind: others.some((r) => r.route > row.route)
  };
  const news = { best: g.full && g.total > R.best && R.games > 0, bestLen: g.len > R.bestLen && R.games > 0, stamps: [], medals: [] };
  R.games++; if (g.win) { R.wins++; R.streak++; R.maxStreak = Math.max(R.maxStreak, R.streak); } else R.streak = 0;
  if (g.full) R.best = Math.max(R.best, g.total); R.bestLen = Math.max(R.bestLen, g.len); R.tix += g.done; R.tixMax = Math.max(R.tixMax, g.done);
  routes.forEach((r) => { R.trains += M.routes[r].len; }); if (g.online) R.online++;
  if (g.cpu) { const b = R.by[g.level] = R.by[g.level] || { g: 0, w: 0 }; b.g++; if (g.win) b.w++; }
  const seen = new Set(); routes.forEach((r) => { seen.add(M.routes[r].a); seen.add(M.routes[r].b); });
  seen.forEach((c) => { if (!R.cities[c]) news.stamps.push(c); R.cities[c] = (R.cities[c] || 0) + 1; });
  MEDALS.forEach((m) => { if (!R.medals[m.id] && m.ok(g, R)) { R.medals[m.id] = Date.now(); news.medals.push(m); } });
  R.hist.unshift({ at: Date.now(), n: g.n, lv: g.level, on: g.online ? 1 : 0, sh: g.full ? 0 : 1, pts: g.total, rk: g.rank, len: g.len, d: g.done, t: g.tix }); R.hist.length = Math.min(R.hist.length, 20);
  save();
  return news;
}
