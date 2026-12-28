/* チケット・トゥ・ライド — the 3D board (three.js r160 from a CDN). Every texture is drawn here; no image files.
   The canvas covers only the map window of the page; cards, tickets and names are HTML on top (app.js, labels.js).
   Board units: one route space ≈ 1, x east, z south, y up. The camera looks almost straight down when the whole map
   is in view, so the map is as large and as readable as it can be, and leans over as the player zooms in.

   Free route spaces are flat and printed; claimed ones get a coloured track bed with 3D trains on it. That is the
   whole visual language of the board: flat = still free, standing up = taken, and the colour under it says by whom. */
import { COLORS, SEATS, GRAY_HEX, markPath } from './art.js?v=20261229';

const THREE_URLS = [
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js',
  'https://unpkg.com/three@0.160.0/build/three.module.min.js'
];
let T = null;
export async function loadThree() {
  if (T) return T;
  let err = null;
  for (const u of (window.TTR_THREE_URLS || THREE_URLS)) {
    try { T = await import(u); return T; } catch (e) { err = e; }
  }
  throw err || new Error('three.js');
}

const M = window.TTR_MAP, LAND = window.TTR_LAND;
const GRAY = 9;
const INK = '#1b2636';
export const GEO = M.geometry({ lane: 0.232, gap: 0.075, rc: 0.35 });
const SLOT_W = 0.38;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function rand32(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ================================================================== the printed map */
const SEA = '#abc6d3', SEA_LINE = '#8fb0c0', LAND_IN = '#efe8d6', LAND_OUT = '#e6dcc4', COAST = '#6f7f86';
function paintBoard(W) {
  const B = M.BOX, bw = B.x1 - B.x0, bh = B.y1 - B.y0, H = Math.round(W * bh / bw);
  const c = canvas(W, H), x = c.getContext('2d'), S = W / bw;
  const X = (u) => (u - B.x0) * S, Y = (v) => (v - B.y0) * S;
  const rnd = rand32(11);
  const trace = (flat, close) => {
    for (let i = 0; i < flat.length; i += 2) { const px = X(flat[i] / 100), py = Y(flat[i + 1] / 100); if (i) x.lineTo(px, py); else x.moveTo(px, py); }
    if (close) x.closePath();
  };
  const path = (flat, close) => { x.beginPath(); trace(flat, close); };
  x.fillStyle = SEA; x.fillRect(0, 0, W, H);
  x.lineJoin = 'round'; x.lineCap = 'round';
  // two quiet water lines along the coast
  [[1.05, 'rgba(255,255,255,.16)'], [0.62, 'rgba(255,255,255,.2)'], [0.26, 'rgba(255,255,255,.34)']].forEach(([w, col]) => {
    x.strokeStyle = col; x.lineWidth = w * S; LAND.land.forEach((r) => { path(r, true); x.stroke(); });
  });
  const land = x.createRadialGradient(W * 0.46, H * 0.46, W * 0.06, W * 0.5, H * 0.5, W * 0.66);
  land.addColorStop(0, LAND_IN); land.addColorStop(1, LAND_OUT);
  x.fillStyle = land; LAND.land.forEach((r) => { path(r, true); x.fill(); });
  // little printed hills and woods, very light, so the land is not empty where no line runs
  x.save(); x.beginPath(); LAND.land.forEach((r) => trace(r, true)); x.clip();
  const near = (u, v) => { let d = 9; GEO.forEach((g) => { for (let i = 0; i < g.path.length; i += 4) d = Math.min(d, Math.hypot(g.path[i][0] - u, g.path[i][1] - v)); }); M.cities.forEach((ct) => { d = Math.min(d, Math.hypot(ct.x - u, ct.y - v) - 0.25); }); return d; };
  const hills = [[-8.6, -4.2, 2.6], [-6.2, -1, 2.2], [-9.8, -6.6, 1.8], [-3.4, 0.6, 1.6], [7.2, 0.2, 1.8], [8.6, -5.4, 1.8], [-6.4, 5.8, 1.8]];
  const woods = [[2.2, -8.6, 3.2], [-2.6, -9.6, 2.6], [8, -8.4, 2.6], [3.4, 4.2, 2], [6.6, 5.2, 1.6], [-11.6, -8, 1.6]];
  x.strokeStyle = 'rgba(96,86,60,.34)'; x.fillStyle = 'rgba(120,132,92,.2)'; x.lineWidth = 0.035 * S;
  const spots = [];
  const scatter = (list, n, fn) => list.forEach(([cu, cv, r0]) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * r0, u = cu + Math.cos(a) * q * 1.5, v = cv + Math.sin(a) * q; if (near(u, v) < 0.62 || spots.some((s) => Math.hypot(s[0] - u, s[1] - v) < 0.62)) continue; spots.push([u, v]); fn(X(u), Y(v), (0.8 + rnd() * 0.45) * S); } });
  scatter(hills, 26, (px, py, k) => { x.beginPath(); x.moveTo(px - 0.3 * k, py + 0.16 * k); x.lineTo(px - 0.03 * k, py - 0.2 * k); x.lineTo(px + 0.26 * k, py + 0.16 * k); x.stroke(); x.beginPath(); x.moveTo(px - 0.03 * k, py - 0.2 * k); x.lineTo(px + 0.05 * k, py + 0.14 * k); x.stroke(); });
  scatter(woods, 22, (px, py, k) => { x.beginPath(); x.moveTo(px, py - 0.24 * k); x.lineTo(px + 0.14 * k, py + 0.12 * k); x.lineTo(px - 0.14 * k, py + 0.12 * k); x.closePath(); x.fill(); x.stroke(); });
  x.restore();
  x.strokeStyle = COAST; x.lineWidth = Math.max(1.4, 0.042 * S); LAND.land.forEach((r) => { path(r, true); x.stroke(); });
  x.fillStyle = SEA; LAND.lakes.forEach((r) => { path(r, true); x.fill(); });
  x.strokeStyle = COAST; x.lineWidth = Math.max(1, 0.03 * S); LAND.lakes.forEach((r) => { path(r, true); x.stroke(); });
  x.strokeStyle = SEA_LINE; x.lineWidth = Math.max(1, 0.032 * S); LAND.rivers.forEach((r) => { path(r, false); x.stroke(); });
  x.setLineDash([0.05 * S, 0.13 * S]); x.strokeStyle = 'rgba(94,88,72,.3)'; x.lineWidth = Math.max(1, 0.026 * S);
  LAND.states.forEach((r) => { path(r, false); x.stroke(); });
  x.setLineDash([0.34 * S, 0.14 * S, 0.05 * S, 0.14 * S]); x.strokeStyle = 'rgba(94,72,58,.62)'; x.lineWidth = Math.max(1.4, 0.05 * S);
  LAND.borders.forEach((r) => { path(r, false); x.stroke(); });
  x.setLineDash([]);
  legend(x, X(-14.45), Y(6.05), S);
  compass(x, X(12.5), Y(7.3), 0.95 * S);
  // frame
  x.strokeStyle = '#1d3557'; x.lineWidth = 0.5 * S; x.strokeRect(0, 0, W, H);
  x.strokeStyle = '#f3e6c4'; x.lineWidth = 0.07 * S; x.strokeRect(0.36 * S, 0.36 * S, W - 0.72 * S, H - 0.72 * S);
  return c;
}
const JP_FONT = '"Zen Maru Gothic", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", sans-serif';
const NUM_FONT = '"Barlow Condensed", "Zen Maru Gothic", "Arial Narrow", sans-serif';
/* how many points a line of each length is worth, printed in the Pacific */
function legend(x, X0, Y0, S) {
  const w = 4.5 * S, rowH = 0.46 * S;
  x.save();
  x.fillStyle = 'rgba(251,246,230,.94)'; rr(x, X0, Y0, w, rowH * 6 + 0.72 * S, 0.12 * S); x.fill();
  x.strokeStyle = INK; x.lineWidth = 0.035 * S; x.stroke();
  x.fillStyle = INK; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = '900 ' + Math.round(0.3 * S) + 'px ' + JP_FONT;
  x.fillText('線路の長さと得点', X0 + 0.22 * S, Y0 + 0.34 * S);
  for (let n = 1; n <= 6; n++) {
    const y = Y0 + 0.62 * S + rowH * (n - 0.5);
    for (let i = 0; i < n; i++) { rr(x, X0 + (0.22 + i * 0.5) * S, y - 0.12 * S, 0.42 * S, 0.24 * S, 0.05 * S); x.fillStyle = '#8b98a5'; x.fill(); }
    x.fillStyle = '#b5322c'; x.textAlign = 'right'; x.font = '700 ' + Math.round(0.44 * S) + 'px ' + NUM_FONT; x.fillText(String(M.SCORE[n]), X0 + w - 0.5 * S, y + 0.02 * S);
    x.fillStyle = INK; x.font = '700 ' + Math.round(0.22 * S) + 'px ' + JP_FONT; x.fillText('点', X0 + w - 0.2 * S, y + 0.04 * S);
  }
  x.restore();
}
function compass(x, cx, cy, r) {
  x.save(); x.translate(cx, cy);
  x.strokeStyle = 'rgba(27,38,54,.6)'; x.lineWidth = r * 0.035;
  x.beginPath(); x.arc(0, 0, r * 0.8, 0, Math.PI * 2); x.stroke();
  for (let k = 0; k < 4; k++) {
    x.save(); x.rotate(k * Math.PI / 2);
    x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.17, 0); x.lineTo(0, 0); x.closePath(); x.fillStyle = k ? '#3c4d63' : '#b5322c'; x.fill();
    x.beginPath(); x.moveTo(0, -r); x.lineTo(-r * 0.17, 0); x.lineTo(0, 0); x.closePath(); x.fillStyle = '#fbf6e6'; x.fill(); x.stroke();
    x.restore();
  }
  x.fillStyle = INK; x.font = '700 ' + Math.round(r * 0.42) + 'px ' + NUM_FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', 0, -r * 1.24);
  x.restore();
}
function paintTable() {
  const c = canvas(512, 512), x = c.getContext('2d'), rnd = rand32(5);
  x.fillStyle = '#152a47'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5200; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.022)' : 'rgba(0,0,0,.06)'; const px = rnd() * 512, py = rnd() * 512; x.fillRect(px, py, 1 + rnd() * 2, 1 + rnd() * 2); }
  return c;
}
/* a printed route space: flat colour, dark edge, the colour's mark in the middle */
function paintSlot(col) {
  const W = 256, H = 104, c = canvas(W, H), x = c.getContext('2d');
  const base = col === GRAY ? GRAY_HEX : COLORS[col].bg;
  rr(x, 4, 4, W - 8, H - 8, 20); x.fillStyle = INK; x.fill();
  rr(x, 14, 14, W - 28, H - 28, 12); x.fillStyle = base; x.fill();
  x.save(); x.clip();
  x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(0, 14, W, 12);
  x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(0, H - 26, W, 12);
  x.restore();
  if (col !== GRAY && markPath(col)) {
    const light = col === 1 || col === 3 || col === 4;
    x.save(); x.translate(W / 2 - 21, H / 2 - 21); x.scale(42 / 16, 42 / 16);
    x.fillStyle = light ? 'rgba(27,38,54,.62)' : 'rgba(255,255,255,.82)'; x.fill(new Path2D(markPath(col))); x.restore();
  }
  return c;
}
function paintClosed() {
  const W = 256, H = 104, c = canvas(W, H), x = c.getContext('2d');
  rr(x, 10, 10, W - 20, H - 20, 16); x.fillStyle = 'rgba(120,120,112,.2)'; x.fill();
  x.strokeStyle = 'rgba(70,72,72,.42)'; x.lineWidth = 6; x.setLineDash([16, 12]); x.stroke();
  return c;
}

/* ================================================================== geometry helpers */
function roundRectShape(w, h, r) {
  const s = new T.Shape(), x0 = -w / 2, y0 = -h / 2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + h - r);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h); s.lineTo(x0 + r, y0 + h); s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
/* several simple solids in one geometry, each with its own colour */
function merge(parts) {
  let n = 0;
  const list = parts.map((p) => { const g = p.g.index ? p.g.toNonIndexed() : p.g; if (p.at || p.rot || p.sc) { const e = new T.Euler(...(p.rot || [0, 0, 0])), m = new T.Matrix4().compose(new T.Vector3(...(p.at || [0, 0, 0])), new T.Quaternion().setFromEuler(e), new T.Vector3(...(p.sc || [1, 1, 1]))); g.applyMatrix4(m); } n += g.attributes.position.count; return { g, c: new T.Color(p.c) }; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  list.forEach(({ g, c }) => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < g.attributes.position.count; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; } o += g.attributes.position.count; });
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
  return out;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, n = 14) => new T.CylinderGeometry(r0, r1, h, n);
function mixHex(a, b, k) { const c = new T.Color(a).lerp(new T.Color(b), k); return '#' + c.getHexString(); }
/* the engine at the head of every line */
function locoGeometry(seat) {
  const body = seat.hex, dark = seat.dark, pale = mixHex(seat.hex, '#ffffff', 0.34), gold = '#f6cf5a', ink = '#1b222d';
  const P = [
    { g: box(0.8, 0.05, 0.26), at: [0, 0.075, 0], c: ink },
    { g: cyl(0.115, 0.115, 0.5, 16), rot: [0, 0, Math.PI / 2], at: [0.1, 0.225, 0], c: body },
    { g: cyl(0.121, 0.121, 0.045, 16), rot: [0, 0, Math.PI / 2], at: [0.02, 0.225, 0], c: gold },
    { g: cyl(0.121, 0.121, 0.045, 16), rot: [0, 0, Math.PI / 2], at: [0.2, 0.225, 0], c: gold },
    { g: cyl(0.125, 0.125, 0.09, 16), rot: [0, 0, Math.PI / 2], at: [0.375, 0.225, 0], c: ink },
    { g: cyl(0.075, 0.05, 0.13, 12), at: [0.36, 0.375, 0], c: ink },
    { g: new T.SphereGeometry(0.062, 12, 8), at: [0.11, 0.335, 0], c: gold },
    { g: box(0.25, 0.24, 0.29), at: [-0.27, 0.22, 0], c: dark },
    { g: box(0.17, 0.09, 0.3), at: [-0.27, 0.27, 0], c: '#fff3d0' },
    { g: box(0.32, 0.04, 0.35), at: [-0.27, 0.36, 0], c: pale },
    { g: box(0.07, 0.07, 0.24), at: [0.44, 0.06, 0], rot: [0, 0, 0.5], c: gold }
  ];
  [-0.27, -0.06, 0.13, 0.32].forEach((wx) => [-1, 1].forEach((z) => P.push({ g: cyl(0.075, 0.075, 0.035, 12), rot: [Math.PI / 2, 0, 0], at: [wx, 0.075, z * 0.145], c: ink })));
  return merge(P);
}
function coachGeometry(seat) {
  const body = seat.dark, roof = seat.hex, pale = mixHex(seat.hex, '#ffffff', 0.42), ink = '#1b222d';
  const vault = new T.CylinderGeometry(0.175, 0.175, 0.82, 16, 1, false, 0, Math.PI);
  const P = [
    { g: box(0.8, 0.05, 0.25), at: [0, 0.07, 0], c: ink },
    { g: box(0.79, 0.17, 0.31), at: [0, 0.175, 0], c: body },
    { g: box(0.66, 0.075, 0.32), at: [0, 0.2, 0], c: '#fff3d0' },
    { g: vault, rot: [0, 0, Math.PI / 2], at: [0, 0.255, 0], sc: [0.52, 1, 1], c: roof },
    { g: box(0.7, 0.02, 0.05), at: [0, 0.352, 0], c: pale }
  ];
  [-0.29, -0.17, 0.17, 0.29].forEach((wx) => [-1, 1].forEach((z) => P.push({ g: cyl(0.055, 0.055, 0.03, 10), rot: [Math.PI / 2, 0, 0], at: [wx, 0.055, z * 0.135], c: ink })));
  return merge(P);
}

/* ================================================================== the scene */
export function createScene(host, opts = {}) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keepFrame });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x152a47, 1);
  host.appendChild(renderer.domElement);
  const el = renderer.domElement;
  el.style.touchAction = 'none'; el.style.display = 'block';
  const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  let quality = opts.quality || 'high', speed = opts.speed || 1;
  const ms = (d) => d / speed;

  /* ------------------------------------------------ tweens */
  const tweens = new Set();
  function tween(dur, fn, ease = easeIO) {
    return new Promise((res) => {
      if (dur <= 0) { fn(1); res(); kick(); return; }
      tweens.add({ t0: performance.now(), dur, fn, ease, res }); kick();
    });
  }
  const wait = (d) => tween(d, () => {});

  /* ------------------------------------------------ the world */
  const world = new T.Scene();
  const cam = new T.PerspectiveCamera(26, 1, 1, 700);
  world.add(new T.HemisphereLight(0xffffff, 0x8f9bb0, 1.55));
  const key = new T.DirectionalLight(0xfff4e0, 1.95);
  key.position.set(-13, 30, -9); key.target.position.set(0, 0, 0);
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, near: 5, far: 70 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  world.add(key, key.target);

  const tex = (cv) => { const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = ANISO; return t; };
  const tableTex = tex(paintTable()); tableTex.wrapS = tableTex.wrapT = T.RepeatWrapping; tableTex.repeat.set(26, 26);
  const table = new T.Mesh(new T.PlaneGeometry(260, 260), new T.MeshLambertMaterial({ map: tableTex }));
  table.rotation.x = -Math.PI / 2; table.position.y = -0.5; table.receiveShadow = true;
  world.add(table);

  const BX = M.BOX, BW = BX.x1 - BX.x0, BH = BX.y1 - BX.y0, BCX = (BX.x0 + BX.x1) / 2, BCZ = (BX.y0 + BX.y1) / 2;
  const boardMat = new T.MeshLambertMaterial({}), sideMat = new T.MeshLambertMaterial({ color: 0x0f2039 });
  const board = new T.Mesh(new T.BoxGeometry(BW, 0.45, BH), [sideMat, sideMat, boardMat, sideMat, sideMat, sideMat]);
  board.position.set(BCX, -0.225, BCZ); board.receiveShadow = true; board.castShadow = true;
  world.add(board);
  function paintBoardTexture() {
    const W = Math.min(quality === 'high' ? 4096 : 2048, renderer.capabilities.maxTextureSize || 4096);
    const t = tex(paintBoard(W));
    if (boardMat.map) boardMat.map.dispose();
    boardMat.map = t; boardMat.needsUpdate = true;
  }
  paintBoardTexture();

  /* flat things lie in thin layers, drawn in order after the solid ones */
  const flat = (m, order) => { m.renderOrder = order; m.frustumCulled = false; world.add(m); return m; };
  const flatMat = (o) => Object.assign({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), v3 = new T.Vector3(), s3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0), color = new T.Color();

  /* ribbons that follow a route (track beds, glows, planned lines): one mesh per layer, rebuilt when its list changes */
  const SAMPLES = GEO.map((g) => { const P = g.path, S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, S, L: S[S.length - 1] }; });
  function along(r, s) {
    const { P, S, L } = SAMPLES[r];
    s = clamp(s, 0, L);
    let i = 1; while (i < S.length - 1 && S[i] < s) i++;
    const k = (s - S[i - 1]) / Math.max(1e-6, S[i] - S[i - 1]), a = P[i - 1], b = P[i];
    return { x: lerp(a[0], b[0], k), z: lerp(a[1], b[1], k), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  }
  function ribbonLayer(order, y, lit) {
    const geo = new T.BufferGeometry();
    const mat = lit ? new T.MeshLambertMaterial(flatMat({ vertexColors: true })) : new T.MeshBasicMaterial(flatMat({ vertexColors: true }));
    const mesh = flat(new T.Mesh(geo, mat), order);
    mesh.receiveShadow = !!lit; mesh.visible = false;
    function set(items) {      // [{ r, hw, c, pad, dash }]
      const pos = [], col = [];
      const quad = (a, b, c0, d) => { pos.push(a[0], y, a[1], b[0], y, b[1], c0[0], y, c0[1], c0[0], y, c0[1], b[0], y, b[1], d[0], y, d[1]); for (let i = 0; i < 6; i++) col.push(color.r, color.g, color.b); };
      items.forEach((it) => {
        const { L } = SAMPLES[it.r], pad = it.pad == null ? 0.24 : it.pad, hw = it.hw;
        color.set(it.c);
        const strip = (s0, s1, round) => {
          const n = Math.max(2, Math.ceil((s1 - s0) / 0.4)), rows = [];
          const at = (s, w) => { const p = along(it.r, s), nx = -Math.sin(p.ang), nz = Math.cos(p.ang); return [[p.x + nx * w, p.z + nz * w], [p.x - nx * w, p.z - nz * w]]; };
          if (round) { const rad = Math.min(hw, 0.16); [0, 0.3, 0.6, 1].forEach((k) => rows.push(at(s0 + rad * (1 - Math.cos(k * Math.PI / 2)) , hw - rad + rad * Math.sin(k * Math.PI / 2)))); }
          for (let i = 0; i <= n; i++) rows.push(at(lerp(s0 + (round ? 0.16 : 0), s1 - (round ? 0.16 : 0), i / n), hw));
          if (round) { const rad = Math.min(hw, 0.16); [1, 0.6, 0.3, 0].forEach((k) => rows.push(at(s1 - rad * (1 - Math.cos(k * Math.PI / 2)), hw - rad + rad * Math.sin(k * Math.PI / 2)))); }
          for (let i = 1; i < rows.length; i++) quad(rows[i - 1][0], rows[i][0], rows[i - 1][1], rows[i][1]);
        };
        if (it.dash) { const n = Math.max(1, Math.round((L - pad * 2) / 0.5)), st = (L - pad * 2) / n; for (let i = 0; i < n; i++) strip(pad + st * (i + 0.18), pad + st * (i + 0.82), false); }
        else strip(pad, L - pad, true);
      });
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      if (lit) { const nor = new Float32Array(pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1; geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); }
      mesh.visible = items.length > 0;
    }
    return { set, mat, mesh };
  }
  const L_HI = ribbonLayer(1, 0.004), L_PLAN = ribbonLayer(2, 0.006), L_SEL = ribbonLayer(3, 0.008), L_BED = ribbonLayer(5, 0.012, true), L_GLOW = ribbonLayer(6, 0.014);

  /* printed spaces: one instanced mesh per colour, one for the closed lanes of double routes */
  const SPACES = [], spacesOf = M.routes.map(() => []);
  GEO.forEach((g, r) => g.spaces.forEach((s, k) => { spacesOf[r].push(SPACES.length); SPACES.push({ r, k, x: s.x, z: s.y, ang: s.ang, len: s.len }); }));
  const slotGeo = new T.PlaneGeometry(1, 1); slotGeo.rotateX(-Math.PI / 2);
  const slotMesh = [];
  for (let c = 0; c <= 10; c++) {
    if (c === 8) { slotMesh.push(null); continue; }
    const n = c === 10 ? SPACES.length : SPACES.filter((s) => M.routes[s.r].col === c).length;
    const mesh = flat(new T.InstancedMesh(slotGeo, new T.MeshLambertMaterial(flatMat({ map: tex(c === 10 ? paintClosed() : paintSlot(c)) })), n), 4);
    mesh.receiveShadow = true; mesh.count = 0; mesh.name = 'spaces-' + c;
    slotMesh.push(mesh);
  }
  let slotKey = '';
  function refreshSlots(v) {
    const key = v ? v.n + ':' + v.owner.join(',') : 'none';
    if (key === slotKey) return;
    slotKey = key;
    const count = new Array(11).fill(0);
    SPACES.forEach((s) => {
      const R = M.routes[s.r], own = v ? v.owner[s.r] : -1;
      if (own >= 0) return;
      const closed = v && R.twin >= 0 && v.owner[R.twin] >= 0 && v.n <= 3;
      const c = closed ? 10 : R.col, mesh = slotMesh[c];
      q.setFromAxisAngle(UP, -s.ang);
      m4.compose(v3.set(s.x, 0.01, s.z), q, s3.set(s.len + 0.03, 1, SLOT_W));
      mesh.setMatrixAt(count[c]++, m4);
    });
    slotMesh.forEach((m, c) => { if (m) { m.count = count[c]; m.instanceMatrix.needsUpdate = true; } });
    kick();
  }

  /* cities */
  const pinTex = (() => {
    const c = canvas(128, 128), x = c.getContext('2d');
    x.fillStyle = INK; x.beginPath(); x.arc(64, 64, 63, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(64, 64, 45, 0, Math.PI * 2); x.fill();
    return tex(c);
  })();
  const pinTopMat = new T.MeshLambertMaterial({ map: pinTex }), pinSideMat = new T.MeshLambertMaterial({ color: 0x1b2636 });
  const pins = new T.InstancedMesh(new T.CylinderGeometry(0.29, 0.31, 0.09, 26), [pinSideMat, pinTopMat, pinSideMat], M.cities.length);
  M.cities.forEach((c, i) => { m4.makeTranslation(c.x, 0.045, c.y); pins.setMatrixAt(i, m4); pins.setColorAt(i, color.set('#ffffff')); });
  pins.castShadow = true; pins.receiveShadow = true; pins.frustumCulled = false; world.add(pins);
  const ringGeo = new T.RingGeometry(0.36, 0.52, 40); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new T.MeshBasicMaterial(flatMat({ color: 0xffffff, side: T.DoubleSide }));
  const rings = flat(new T.InstancedMesh(ringGeo, ringMat, M.cities.length), 8); rings.count = 0;
  const ringInk = new T.RingGeometry(0.32, 0.57, 40); ringInk.rotateX(-Math.PI / 2);
  const rings0 = flat(new T.InstancedMesh(ringInk, new T.MeshBasicMaterial(flatMat({ color: 0x1b2636 })), M.cities.length), 7); rings0.count = 0;

  /* train pieces: an engine and coaches per seat, with a dark outline so they stand out from the printed spaces */
  let seats = SEATS.slice();
  const trainMat = new T.MeshLambertMaterial({ vertexColors: true });
  const hullGeo = new T.ExtrudeGeometry(roundRectShape(0.9, 0.41, 0.07), { depth: 0.36, bevelEnabled: false, curveSegments: 3 }); hullGeo.rotateX(-Math.PI / 2);
  const hullMat = new T.MeshBasicMaterial({ color: 0x141b27, side: T.BackSide });
  const mk = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; world.add(m); return m; };
  const fleet = SEATS.map((s) => {
    const loco = mk(locoGeometry(s), trainMat, 48), coach = mk(coachGeometry(s), trainMat, 48);
    loco.castShadow = coach.castShadow = true;
    return { loco, coach };
  });
  const hulls = mk(hullGeo, hullMat, 240);
  const cars = [];             // every piece on the board: { seat, r, k, head, x, z, ang, sc, y, vis }
  let carsDirty = true;
  function restCar(seat, r, k) { const s = SPACES[spacesOf[r][k]]; return { seat, r, k, head: k === spacesOf[r].length - 1, x: s.x, z: s.z, ang: s.ang, sc: Math.min(1.1, (s.len + 0.035) / 0.86), y: 0.012, vis: 1 }; }
  function writeCars() {
    carsDirty = false;
    const nl = [0, 0, 0, 0, 0], nc = [0, 0, 0, 0, 0]; let nh = 0;
    cars.forEach((c) => {
      if (c.vis <= 0.01) return;
      q.setFromAxisAngle(UP, -c.ang);
      m4.compose(v3.set(c.x, c.y, c.z), q, s3.set(c.sc * c.vis, c.vis, c.vis));
      const F = fleet[c.seat];
      if (c.head) F.loco.setMatrixAt(nl[c.seat]++, m4); else F.coach.setMatrixAt(nc[c.seat]++, m4);
      hulls.setMatrixAt(nh++, m4);
    });
    fleet.forEach((F, i) => { F.loco.count = nl[i]; F.coach.count = nc[i]; F.loco.instanceMatrix.needsUpdate = true; F.coach.instanceMatrix.needsUpdate = true; });
    hulls.count = nh; hulls.instanceMatrix.needsUpdate = true;
    renderer.shadowMap.needsUpdate = true;
  }
  function setSeatColors(idx) {       // idx[p] = which of the five colours player p has
    seats = idx.map((i) => SEATS[i]);
    fleet.forEach((F, p) => { const s = seats[p]; if (!s || F.id === s.id) return; F.id = s.id; F.loco.geometry.dispose(); F.coach.geometry.dispose(); F.loco.geometry = locoGeometry(s); F.coach.geometry = coachGeometry(s); });
    bedKey = ''; if (view) refreshBeds(view);
    kick();
  }
  let bedKey = '';
  const bedSkip = new Set();
  function refreshBeds(v) {
    const key = v.owner.join(',') + '|' + [...bedSkip].join(',') + '|' + seats.map((s) => s.id).join(',');
    if (key === bedKey) return;
    bedKey = key;
    const list = [];
    v.owner.forEach((p, r) => { if (p >= 0 && seats[p] && !bedSkip.has(r)) list.push({ r, hw: 0.225, c: INK, pad: 0.16 }); });
    v.owner.forEach((p, r) => { if (p >= 0 && seats[p] && !bedSkip.has(r)) list.push({ r, hw: 0.178, c: seats[p].hex, pad: 0.18 }); });
    L_BED.set(list);
  }

  /* the engine that rides a finished connection */
  const rider = new T.Group(); rider.visible = false; world.add(rider);
  let riderMesh = null;
  const smokeTex = (() => { const c = canvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const puffs = Array.from({ length: 26 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; s.renderOrder = 20; world.add(s); return s; });
  let puffAt = 0;
  function puff(x, y, z, size = 1) {
    const s = puffs[puffAt++ % puffs.length], dx = (Math.random() - 0.5) * 0.3, dz = -0.25 - Math.random() * 0.25;
    s.visible = true;
    tween(ms(760), (k) => { s.position.set(x + dx * k, y + k * 0.7, z + dz * k); const w = (0.16 + k * 0.52) * size; s.scale.set(w, w, 1); s.material.opacity = 0.9 * (1 - k); }, (t) => t).then(() => { s.visible = false; });
  }

  /* ------------------------------------------------ the camera */
  const V = { w: 1, h: 1 };
  const C = { tx: BCX, tz: BCZ, zoom: 1, fit: 60, min: 0.45, max: 5, base: 1, orbit: 0, lean: 0 };
  function tiltFor(z) { return clamp(0.1 + (z - 1) * 0.13, 0.1, 0.62) + C.lean; }
  function placeCamera() {
    const d = C.fit / C.zoom, t = tiltFor(C.zoom);
    cam.position.set(C.tx + Math.sin(C.orbit) * Math.sin(t) * d, Math.cos(t) * d, C.tz + Math.cos(C.orbit) * Math.sin(t) * d);
    cam.up.set(0, 1, 0); cam.lookAt(C.tx, 0, C.tz); cam.updateMatrixWorld();
    kick();
  }
  const pv = new T.Vector3();
  function project(x, y, z) { pv.set(x, y, z).project(cam); return [(pv.x + 1) / 2 * V.w, (1 - pv.y) / 2 * V.h, pv.z]; }
  function computeFit() {
    const save = Object.assign({}, C); C.lean = 0; C.orbit = 0;
    const solve = (test) => { let lo = 5, hi = 500; for (let i = 0; i < 34; i++) { C.fit = (lo + hi) / 2; C.zoom = 1; C.tx = BCX; C.tz = BCZ; placeCamera(); if (test()) hi = C.fit; else lo = C.fit; } return hi; };
    const ext = () => { const a = [[BX.x0, BX.y0], [BX.x1, BX.y0], [BX.x0, BX.y1], [BX.x1, BX.y1]].map(([x, z]) => project(x, 0, z)); return { w: Math.max(...a.map((p) => p[0])) - Math.min(...a.map((p) => p[0])), h: Math.max(...a.map((p) => p[1])) - Math.min(...a.map((p) => p[1])) }; };
    const contain = solve(() => { const e = ext(); return e.w <= V.w - 4 && e.h <= V.h - 4; });
    const tall = solve(() => ext().h <= V.h - 2), wide = solve(() => ext().w <= V.w - 2);
    Object.assign(C, save);
    return { contain, cover: Math.min(tall, wide) };
  }
  let reach = { x: 0, z: 0 };
  function clampCam() {
    C.zoom = clamp(C.zoom, C.min, C.max);
    // any edge of the map can be brought well inside the window; closer up, every point can be centred
    const hw = BW / 2, hh = BH / 2, k = 0.55, seenX = hw * (C.zoomX || 1) / C.zoom, seenZ = hh * (C.zoomZ || 1) / C.zoom;
    reach = { x: Math.max(0.5, hw - Math.min(hw, seenX) * k), z: Math.max(0.5, hh - Math.min(hh, seenZ) * k) };
    if (C.zoom <= 1.02 && !C.free) reach = { x: Math.max(0.2, hw - seenX), z: Math.max(hh * 0.45, hh * (C.zoomZ || 1) / C.zoom) };
    C.tx = clamp(C.tx, BCX - reach.x, BCX + reach.x); C.tz = clamp(C.tz, BCZ - reach.z, BCZ + reach.z);
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2(), ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  function groundAt(sx, sy) { ndc.set(sx / V.w * 2 - 1, -(sy / V.h) * 2 + 1); ray.setFromCamera(ndc, cam); const out = new T.Vector3(); return ray.ray.intersectPlane(ground, out) ? out : null; }
  function zoomAround(sx, sy, factor) {
    const a = groundAt(sx, sy);
    C.zoom = clamp(C.zoom * factor, Math.min(C.zoom, 0.9), C.max); placeCamera();
    const b = groundAt(sx, sy);
    if (a && b) { C.tx += a.x - b.x; C.tz += a.z - b.z; }
    clampCam(); placeCamera();
  }
  let glideSerial = 0;
  let aim = null;      // where the camera is on its way to
  function glide(to, dur = 520, ease = easeIO) {
    const serial = ++glideSerial, a = { tx: C.tx, tz: C.tz, zoom: C.zoom }; aim = { to, serial };
    return tween(ms(dur), (k) => { if (serial !== glideSerial) return; C.zoom = a.zoom * Math.pow(to.zoom / a.zoom, k); C.tx = lerp(a.tx, to.tx, k); C.tz = lerp(a.tz, to.tz, k); clampCam(); placeCamera(); }, ease).then((x) => { if (aim && aim.serial === serial) aim = null; return x; });
  }
  function home(animate) { const to = { zoom: C.base, tx: BCX, tz: BCZ }; if (animate) return glide(to); Object.assign(C, to); clampCam(); placeCamera(); return Promise.resolve(); }
  /* the whole map in the part of the window that is not covered from below */
  function overview(inset = {}) {
    const s = V.h / (2 * C.fit * Math.tan(cam.fov * Math.PI / 360)), room = V.h - (inset.bottom || 0) - 6, k = clamp(room / (BH * s + 6), 0.45, 1);
    return glide({ zoom: k, tx: BCX, tz: BCZ + (inset.bottom || 0) / 2 / (s * k) });
  }
  const isOverview = () => C.zoom < 1.04;
  /* bring some points into the part of the window that nothing covers */
  function frameFor(pts, inset = {}, maxZoom = 2.6) {
    const safe = { x: (inset.left || 0) + 34, y: (inset.top || 0) + 34, w: 0, h: 0 };
    safe.w = Math.max(60, V.w - safe.x - (inset.right || 0) - 34); safe.h = Math.max(60, V.h - safe.y - (inset.bottom || 0) - 30);
    const save = { zoom: C.zoom, tx: C.tx, tz: C.tz };
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, mz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const tryZoom = (z) => {
      C.zoom = z; C.tx = mx; C.tz = mz; placeCamera();
      for (let j = 0; j < 3; j++) { const g = groundAt(safe.x + safe.w / 2, safe.y + safe.h / 2); if (g) { C.tx += mx - g.x; C.tz += mz - g.z; placeCamera(); } }
      return pts.every((p) => { const s = project(p[0], 0.1, p[1]); return s[0] >= safe.x - 1 && s[0] <= safe.x + safe.w + 1 && s[1] >= safe.y - 1 && s[1] <= safe.y + safe.h + 1; });
    };
    let lo = 0.6, hi = Math.min(maxZoom * C.base, C.max);
    if (!tryZoom(hi)) { for (let i = 0; i < 18; i++) { const mid = (lo + hi) / 2; if (tryZoom(mid)) lo = mid; else hi = mid; } tryZoom(lo); }
    const to = { zoom: Math.max(0.7, C.zoom), tx: C.tx, tz: C.tz };
    Object.assign(C, save); placeCamera();
    return tidy(to, inset);
  }
  /* when the camera moves by itself it does not show bare table beside a map that could fill the window */
  function tidy(to, inset = {}) {
    const s = V.h / (2 * (C.fit / to.zoom) * Math.tan(cam.fov * Math.PI / 360)), hx = V.w / 2 / s, hz = V.h / 2 / s / Math.cos(tiltFor(to.zoom)), m = 0.3;
    const fitIn = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
    return { zoom: to.zoom, tx: fitIn(to.tx, BX.x0 + hx - m - (inset.left || 0) / s, BX.x1 - hx + m + (inset.right || 0) / s), tz: fitIn(to.tz, BX.y0 + hz - m - (inset.top || 0) / s, BX.y1 - hz + m + (inset.bottom || 0) / s) };
  }
  function focusPoints(pts, inset, maxZoom, dur) { return glide(frameFor(pts, inset, maxZoom), dur || 520); }
  function routePoints(r) { return GEO[r].path.filter((p, i) => i % 6 === 0).concat([GEO[r].path[GEO[r].path.length - 1]]); }
  /* only moves when the route is not comfortably in view */
  function showRoute(r, inset = {}, dur) {
    const pts = routePoints(r);
    const seen = pts.every((p) => { const s = project(p[0], 0.1, p[1]); return s[0] > 14 + (inset.left || 0) && s[0] < V.w - 14 - (inset.right || 0) && s[1] > 16 + (inset.top || 0) && s[1] < V.h - 16 - (inset.bottom || 0); });
    if (seen) return Promise.resolve(false);
    // keep the zoom the player chose when the route fits at it
    const to = frameFor(pts, inset, clamp(C.zoom / C.base, 1, 1.5));
    return glide(to, dur || 480).then(() => true);
  }

  /* ------------------------------------------------ pointers on the board */
  const ptrs = new Map(), handlers = {};
  let gesture = null, lastTap = 0, lastTapAt = [0, 0], fling = null, tapTimer = 0;
  const local = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  el.addEventListener('pointerdown', (e) => {
    if (opts.locked && opts.locked()) return;
    const [x, y] = local(e); fling = null; glideSerial++;
    ptrs.set(e.pointerId, { x, y, x0: x, y0: y, t0: performance.now(), vx: 0, vy: 0, t: performance.now() });
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (ptrs.size === 1) gesture = { kind: 'maybe' };
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; gesture = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; }
  });
  el.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const [x, y] = local(e), px = p.x, py = p.y, now = performance.now(), dt = Math.max(1, now - p.t);
    p.vx = lerp(p.vx, (x - px) / dt, 0.4); p.vy = lerp(p.vy, (y - py) / dt, 0.4); p.t = now; p.x = x; p.y = y;
    if (!gesture) return;
    if (gesture.kind === 'pinch' && ptrs.size >= 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      zoomAround(mx, my, d / Math.max(10, gesture.d));
      const g0 = groundAt(gesture.mx, gesture.my), g1 = groundAt(mx, my);
      if (g0 && g1) { C.tx += g0.x - g1.x; C.tz += g0.z - g1.z; clampCam(); placeCamera(); }
      gesture.d = d; gesture.mx = mx; gesture.my = my; emit('gesture'); return;
    }
    if (gesture.kind === 'maybe' && Math.hypot(x - p.x0, y - p.y0) > 8) gesture.kind = 'pan';
    if (gesture.kind === 'pan') { const g0 = groundAt(px, py), g1 = groundAt(x, y); if (g0 && g1) { C.tx += g0.x - g1.x; C.tz += g0.z - g1.z; clampCam(); placeCamera(); } emit('gesture'); }
  });
  function endPtr(e) {
    const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId);
    if (!p || !gesture) return;
    if (ptrs.size) { if (gesture.kind === 'pinch') gesture = { kind: 'pan' }; return; }
    const g = gesture; gesture = null;
    if (e.type === 'pointercancel') return;
    const now = performance.now();
    if (g.kind === 'pan') { if (now - p.t < 60 && Math.hypot(p.vx, p.vy) > 0.25) { fling = { vx: p.vx, vy: p.vy, t: now }; kick(); } return; }
    if (g.kind !== 'maybe' || now - p.t0 > 700) return;
    if (now - lastTap < 300 && Math.hypot(p.x - lastTapAt[0], p.y - lastTapAt[1]) < 28) {
      lastTap = 0; clearTimeout(tapTimer);
      if (C.zoom > C.base * 1.25) home(true); else { const a = groundAt(p.x, p.y); if (a) glide({ zoom: C.base * 2, tx: a.x, tz: a.z }, 380); }
      emit('gesture'); return;
    }
    lastTap = now; lastTapAt = [p.x, p.y];
    emit('tap', pickBoard(p.x, p.y), p.x, p.y);
  }
  el.addEventListener('pointerup', endPtr); el.addEventListener('pointercancel', endPtr);
  el.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = local(e); glideSerial++; zoomAround(x, y, Math.exp(-e.deltaY * 0.0015)); emit('gesture'); }, { passive: false });
  function emit(name, ...a) { const f = handlers[name]; if (f) f(...a); }

  /* ------------------------------------------------ picking: fingers are wide, so routes that can be taken win ties */
  function scale() { const a = project(BCX, 0, C.tz), b = project(BCX + 1, 0, C.tz); return Math.abs(b[0] - a[0]); }
  let prefer = new Set();
  function pickBoard(x, y) {
    const unit = scale(), near = [];
    GEO.forEach((g, r) => {
      let d = 1e9;
      for (let i = 2; i < g.path.length - 2; i += 2) { const p = project(g.path[i][0], 0.03, g.path[i][1]); d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); }
      near.push({ r, d });
    });
    near.sort((a, b) => a.d - b.d);
    let city = null;
    M.cities.forEach((c, i) => { const p = project(c.x, 0.08, c.y), d = Math.hypot(p[0] - x, p[1] - y); if (!city || d < city.d) city = { d, i }; });
    const best = near[0], lim = Math.max(20, unit * 0.55);
    if (city.d < Math.max(11, unit * 0.32)) return { kind: 'city', i: city.i };
    if (best.d < lim) {
      const good = near.find((n) => prefer.has(n.r) && n.d < Math.min(lim, best.d + Math.max(9, unit * 0.25)));
      return { kind: 'route', r: (good || best).r };
    }
    if (city.d < Math.max(20, unit * 0.6)) return { kind: 'city', i: city.i };
    return null;
  }

  /* ------------------------------------------------ marks: what may be taken, what is planned, what is chosen */
  const COL = { can: '#ffffff', plan: '#12c4dc', planInk: '#0b6b7c', sel: '#ffffff', gold: '#ffd23e' };
  let pulse = 0;
  function setMarks(m) {
    const can = m.can || [], plan = m.plan || [], sel = m.sel == null ? -1 : m.sel, glow = m.glow || [];
    prefer = new Set(can);
    const planSet = new Set(plan), hi = [];
    can.forEach((r) => { if (r !== sel) hi.push({ r, hw: planSet.has(r) ? 0.32 : 0.285, c: INK, pad: 0.1 }); });
    can.forEach((r) => { if (r !== sel) hi.push({ r, hw: planSet.has(r) ? 0.28 : 0.25, c: planSet.has(r) ? COL.plan : COL.can, pad: 0.14 }); });
    L_HI.set(hi);
    const pl = [];
    plan.forEach((r) => { if (r === sel || prefer.has(r)) return; pl.push({ r, hw: 0.27, c: COL.planInk, pad: 0.12 }); });
    plan.forEach((r) => { if (r === sel || prefer.has(r)) return; pl.push({ r, hw: 0.238, c: COL.plan, pad: 0.15 }); });
    L_PLAN.set(pl);
    L_SEL.set(sel >= 0 ? [{ r: sel, hw: 0.4, c: INK, pad: 0.02 }, { r: sel, hw: 0.345, c: COL.gold, pad: 0.07 }] : []);
    L_GLOW.set(glow.map((r) => ({ r, hw: 0.27, c: m.glowColor || COL.gold, pad: 0.12 })));
    const list = m.rings || [];
    list.forEach((o, i) => { const c = M.cities[o.i]; m4.makeTranslation(c.x, 0.1, c.y); rings.setMatrixAt(i, m4); rings0.setMatrixAt(i, m4); rings.setColorAt(i, color.set(o.c || COL.plan)); });
    rings.count = rings0.count = list.length; rings.instanceMatrix.needsUpdate = rings0.instanceMatrix.needsUpdate = true; if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    pulse = performance.now() + (m.still ? 0 : 5200);
    kick();
  }
  function setHomeCities(set, hex) { M.cities.forEach((c, i) => pins.setColorAt(i, color.set(set.has(i) ? hex : '#ffffff'))); pins.instanceColor.needsUpdate = true; kick(); }

  /* ------------------------------------------------ state → board */
  let view = null;
  function setView(v, o = {}) {
    view = v; if (!v) return;
    refreshSlots(v); refreshBeds(v);
    const want = new Map(); v.owner.forEach((p, r) => { if (p >= 0) want.set(r, p); });
    let changed = !!o.force;
    if (o.force) cars.length = 0;
    for (let i = cars.length - 1; i >= 0; i--) if (!cars[i].anim && want.get(cars[i].r) !== cars[i].seat) { cars.splice(i, 1); changed = true; }
    const have = new Set(cars.map((c) => c.r));
    want.forEach((p, r) => { if (!have.has(r)) { spacesOf[r].forEach((s, k) => cars.push(restCar(p, r, k))); changed = true; } });
    if (changed) { carsDirty = true; kick(); }
  }

  /* ------------------------------------------------ animations */
  /* a train pulls out of one city and stops with a car on every space; the track is laid under it as it goes */
  async function runTrain(r, seat, onCar) {
    const n = spacesOf[r].length, L = SAMPLES[r].L, list = [];
    const rest = spacesOf[r].map((si, k) => { const s = SPACES[si]; let best = 0, bd = 9; for (let i = 0; i <= 60; i++) { const a = along(r, L * i / 60), d = Math.hypot(a.x - s.x, a.z - s.z); if (d < bd) { bd = d; best = L * i / 60; } } return best; });
    for (let k = 0; k < n; k++) { const c = restCar(seat, r, k); c.anim = true; c.vis = 0; c.s = rest[k]; cars.push(c); list.push(c); }
    bedSkip.add(r);
    const travel = rest[n - 1] + 0.3, dur = ms(520 + n * 150), done = new Array(n).fill(false);
    let lastPuff = 0;
    await tween(dur, (k) => {
      const back = travel * (1 - k);
      list.forEach((c, i) => {
        const s = c.s - back;
        const a = along(r, Math.max(0, s));
        c.vis = clamp((s + 0.12) / 0.4, 0, 1);
        if (s >= c.s - 1e-3) { const z = restCar(seat, r, i); c.x = z.x; c.z = z.z; c.ang = z.ang; } else { c.x = a.x; c.z = a.z; c.ang = a.ang; }
        c.y = 0.012 + (c.vis > 0.5 ? Math.abs(Math.sin(s * 9)) * 0.012 * (1 - k) : 0);
      });
      const head = list[n - 1], now = performance.now();
      if (head.vis > 0.9 && now - lastPuff > ms(80) && k < 0.94) { lastPuff = now; puff(head.x + Math.cos(head.ang) * 0.34, 0.5, head.z + Math.sin(head.ang) * 0.34, 0.95); if (onCar) onCar(k); }
      carsDirty = true;
    }, (t) => 1 - Math.pow(1 - t, 2.2));
    list.forEach((c, k) => { Object.assign(c, restCar(seat, r, k)); c.anim = false; });
    bedSkip.delete(r); carsDirty = true; kick();
    if (onCar) onCar(1);
  }
  /* an engine rides a connection from end to end: hops = [{ r, rev }] */
  let rideSerial = 0;
  function halt() { rideSerial++; if (rider.visible) { rider.visible = false; renderer.shadowMap.needsUpdate = true; kick(); } }
  async function ride(hops, seat, o = {}) {
    if (!hops.length) return;
    const s = seats[seat] || SEATS[0], serial = ++rideSerial;
    if (!riderMesh || riderMesh.userData.id !== s.id) {
      if (riderMesh) { rider.remove(riderMesh); riderMesh.geometry.dispose(); }
      riderMesh = new T.Mesh(locoGeometry(s), trainMat); riderMesh.castShadow = true; riderMesh.userData.id = s.id; rider.add(riderMesh);
      const hull = new T.Mesh(hullGeo, hullMat); riderMesh.add(hull);
    }
    const legs = hops.map((h) => ({ h, L: SAMPLES[h.r].L })), total = legs.reduce((a, b) => a + b.L, 0);
    rider.visible = true; const size = o.size || 1.9; let last = 0, lit = 0;
    const dur = o.dur || clamp(total * 95, 900, 2600);
    await tween(ms(dur), (k) => {
      if (serial !== rideSerial) return;
      let s0 = total * k, i = 0; while (i < legs.length - 1 && s0 > legs[i].L) { s0 -= legs[i].L; i++; }
      const { h, L } = legs[i], a = along(h.r, h.rev ? L - s0 : s0), ang = h.rev ? a.ang + Math.PI : a.ang;
      rider.position.set(a.x, 0.3, a.z); rider.rotation.set(0, -ang, 0); rider.scale.setScalar(size * Math.min(1, k * 9 + 0.3, (1 - k) * 9 + 0.3));
      const now = performance.now(); if (now - last > ms(75)) { last = now; puff(a.x + Math.cos(ang) * 0.6, 1.1, a.z + Math.sin(ang) * 0.6, 1.5); }
      if (o.onLeg && i + 1 > lit) { lit = i + 1; o.onLeg(i); }
      renderer.shadowMap.needsUpdate = true;
    }, (t) => t * t * (3 - 2 * t) * 0.4 + t * 0.6);
    if (serial === rideSerial) { rider.visible = false; renderer.shadowMap.needsUpdate = true; kick(); }
  }

  /* ------------------------------------------------ frame loop: draws only when something changed */
  let raf = 0, dirty = true, slow = 0, lastFrame = 0;
  function kick() { dirty = true; if (!raf) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    const real = performance.now();
    if (fling) {
      const dt = Math.min(48, real - fling.t); fling.t = real;
      const g0 = groundAt(V.w / 2, V.h / 2), g1 = groundAt(V.w / 2 + fling.vx * dt, V.h / 2 + fling.vy * dt);
      if (g0 && g1) { C.tx += g0.x - g1.x; C.tz += g0.z - g1.z; clampCam(); placeCamera(); }
      const f = Math.exp(-dt / 190); fling.vx *= f; fling.vy *= f;
      if (Math.hypot(fling.vx, fling.vy) < 0.02) fling = null; else dirty = true;
    }
    for (const t of tweens) { const k = clamp((real - t.t0) / t.dur, 0, 1); try { t.fn(t.ease(k)); } catch (e) { console.error(e); } if (k >= 1) { tweens.delete(t); t.res(); } dirty = true; }
    const pulsing = !opts.still && real < pulse;
    if (pulsing || L_HI.mat.opacity !== 1) {
      const s = pulsing ? 0.5 + 0.5 * Math.cos((pulse - real) / 210) : 1;
      L_HI.mat.opacity = pulsing ? 0.62 + 0.38 * s : 1; L_GLOW.mat.opacity = pulsing ? 0.7 + 0.3 * s : 1; ringMat.opacity = pulsing ? 0.7 + 0.3 * s : 1;
      dirty = true;
    }
    if (dirty) {
      dirty = false;
      if (carsDirty) writeCars();
      renderer.render(world, cam);
      emit('frame');
      if (tweens.size && lastFrame) watchPace(real - lastFrame);
      lastFrame = real;
    }
    if (tweens.size || pulsing || fling || opts.live) { if (!raf) raf = requestAnimationFrame(frame); } else lastFrame = 0;
  }
  /* a phone that cannot keep up gets a lighter picture by itself */
  function watchPace(dt) { if (opts.still || quality !== 'high' || opts.fixedQuality) return; slow = dt > 46 ? slow + 1 : Math.max(0, slow - 0.6); if (slow > 45) { slow = 0; emit('slow'); } }

  function resize(o) {
    V.w = Math.max(1, o.w); V.h = Math.max(1, o.h);
    renderer.setPixelRatio(quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : Math.min(window.devicePixelRatio || 1, 1.3));
    renderer.setSize(V.w, V.h, false); el.style.width = V.w + 'px'; el.style.height = V.h + 'px';
    cam.aspect = V.w / V.h; cam.updateProjectionMatrix();
    const wasBase = Math.abs(C.zoom - C.base) < 0.02, f = computeFit();
    // the usual view: the whole map where it is readable, otherwise close enough that its lines are
    const whole = V.h / (2 * f.contain * Math.tan(cam.fov * Math.PI / 360)), ratio = f.contain / f.cover;
    C.fit = f.contain; C.base = whole >= 16 && ratio < 1.35 ? 1 : clamp(Math.max(ratio, 17 / whole), 1, 2.2);
    C.zoomX = f.contain / f.cover > 1 && V.w / V.h < BW / BH ? 1 : V.w / V.h / (BW / BH); C.zoomZ = V.w / V.h < BW / BH ? BW / BH / (V.w / V.h) : 1;
    if (!o.keep || wasBase) { C.zoom = C.base; if (!o.keep) { C.tx = BCX; C.tz = BCZ; } }
    clampCam(); placeCamera();
    renderer.shadowMap.needsUpdate = true; kick();
  }
  function setQuality(qv) {
    if (qv === quality) return; quality = qv;
    renderer.shadowMap.enabled = qv === 'high'; key.castShadow = qv === 'high';
    world.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
    paintBoardTexture(); resize({ w: V.w, h: V.h, keep: true });
  }
  key.castShadow = quality === 'high'; renderer.shadowMap.enabled = quality === 'high'; renderer.shadowMap.needsUpdate = true;
  el.addEventListener('webglcontextlost', (e) => e.preventDefault());
  el.addEventListener('webglcontextrestored', () => { renderer.shadowMap.needsUpdate = true; carsDirty = true; kick(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderer.shadowMap.needsUpdate = true; kick(); } });

  return {
    canvas: el, renderer, world, cam,
    resize, setView, setMarks, setSeatColors, setHomeCities, setQuality, setSpeed(s) { speed = s || 1; },
    refreshFonts() { paintBoardTexture(); kick(); },
    runTrain, ride, puff, tween, wait, glide, tidy, home, overview, isOverview, focusPoints, showRoute, routePoints, frameFor,
    project, scale, pickBoard, screenOfRoute(r) { const m = GEO[r].mid; return project(m.x, 0.25, m.y); }, screenOfCity(i) { const c = M.cities[i]; return project(c.x, 0.08, c.y); },
    halt,
    get aim() { return aim && aim.serial === glideSerial ? { ...aim.to } : { tx: C.tx, tz: C.tz, zoom: C.zoom }; },
    get cam2() { return { tx: C.tx, tz: C.tz, zoom: C.zoom }; }, set cam2(c) { Object.assign(C, c); clampCam(); placeCamera(); },
    get base() { return C.base; }, get zoom() { return C.zoom; }, get busy() { return tweens.size > 0; }, get size() { return { w: V.w, h: V.h }; },
    pose(o) { C.free = !!o.free; Object.assign(C, o); placeCamera(); },
    setLive(on) { opts.live = on; kick(); },
    on(name, fn) { handlers[name] = fn; }, kick,
    spacesOf: (r) => spacesOf[r].map((i) => SPACES[i]),
    snapshot(type = 'image/jpeg', qv = 0.92) { if (carsDirty) writeCars(); renderer.shadowMap.needsUpdate = true; renderer.render(world, cam); return el.toDataURL(type, qv); }
  };
}
