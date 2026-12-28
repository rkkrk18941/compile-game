/* チケット・トゥ・ライド — every drawing that is not the 3D board: colours, wagon cards, players' faces, icons and
   postmarks. All of it is drawn here as SVG (no image files), so it stays sharp at any size. No dependencies. */

/* train card / route colours: 0 pink, 1 white, 2 blue, 3 yellow, 4 orange, 5 black, 6 red, 7 green, 8 locomotive.
   bg = the card and the route space, deep = lines on it, on = text on it, wag = the wagon drawn on the card */
export const COLORS = [
  { name: 'ピンク', kanji: '桃', bg: '#e0559f', deep: '#7c1f52', on: '#ffffff', wag: '#fff1f7', mid: '#f6a9cf' },
  { name: '白', kanji: '白', bg: '#f4f6f7', deep: '#2d3b4b', on: '#26323f', wag: '#73869a', mid: '#b9c6d1' },
  { name: '青', kanji: '青', bg: '#2b6fdb', deep: '#0f3478', on: '#ffffff', wag: '#eef5ff', mid: '#8fb7f5' },
  { name: '黄', kanji: '黄', bg: '#f7c91b', deep: '#7a5a00', on: '#3a2c00', wag: '#fffbe6', mid: '#ffe58a' },
  { name: 'オレンジ', kanji: '橙', bg: '#f28423', deep: '#7c3a02', on: '#2f1600', wag: '#fff4e6', mid: '#ffc48a' },
  { name: '黒', kanji: '黒', bg: '#343a44', deep: '#0f1318', on: '#ffffff', wag: '#dfe5ea', mid: '#8b95a1' },
  { name: '赤', kanji: '赤', bg: '#d8352f', deep: '#6d1210', on: '#ffffff', wag: '#fff0ed', mid: '#f59a94' },
  { name: '緑', kanji: '緑', bg: '#2a9b4f', deep: '#0c4a22', on: '#ffffff', wag: '#effaf0', mid: '#97d9a8' },
  { name: 'SL', kanji: 'SL', bg: '#5b4a86', deep: '#1d1a33', on: '#ffffff', wag: '#fff8e4', mid: '#d9d2ee' }
];
export const GRAY_HEX = '#b3b9bc';
export const COLOR_NAME = COLORS.map((c) => c.name);
/* the five players' trains. hex: the pieces, ink: the same colour for text on the dark blue panels */
export const SEATS = [
  { id: 'blue', name: '青', hex: '#2f7bf0', dark: '#123f8f', ink: '#8fbcff', on: '#ffffff' },
  { id: 'red', name: '赤', hex: '#e63d34', dark: '#8a1712', ink: '#ff9a90', on: '#ffffff' },
  { id: 'green', name: '緑', hex: '#1fae5b', dark: '#0b5a2c', ink: '#6fe0a0', on: '#ffffff' },
  { id: 'yellow', name: '黄', hex: '#ffc91f', dark: '#8f6900', ink: '#ffdc6b', on: '#33260a' },
  { id: 'black', name: '黒', hex: '#3c424d', dark: '#14171d', ink: '#d5dbe2', on: '#ffffff' }
];

/* ------------------------------------------------------------------ wagons (96 x 60, wheels on y = 56) */
const wheels = (xs, r = 5.4) => xs.map((x) => `<circle cx="${x}" cy="${56 - r}" r="${r}" fill="var(--d)"/><circle cx="${x}" cy="${56 - r}" r="${(r * 0.36).toFixed(1)}" fill="var(--w)"/>`).join('');
const frame = '<rect x="5" y="43.5" width="86" height="4" rx="1" fill="var(--d)"/><rect x="0" y="44.6" width="6" height="2.4" rx="1" fill="var(--d)"/><rect x="90" y="44.6" width="6" height="2.4" rx="1" fill="var(--d)"/>';
const cars4 = frame + wheels([17, 30, 66, 79]);
const WAGONS = [
  // dining car: big windows with little table lamps
  `<path d="M4 20q3-10 13-10h62q10 0 13 10z" fill="var(--d)"/><rect x="5" y="18" width="86" height="26" rx="4" fill="var(--w)"/><rect x="5" y="38" width="86" height="3" fill="var(--m)"/>` +
  [11, 30, 49, 68].map((x) => `<rect x="${x}" y="22" width="16" height="13" rx="2" fill="var(--d)"/><path d="M${x + 8} 27l3.6 4.6h-7.2z" fill="var(--m)"/><rect x="${x + 7.4}" y="31" width="1.4" height="4" fill="var(--w)"/>`).join('') + cars4,
  // refrigerator car: boards, ice hatches, a snow crystal
  `<rect x="13" y="8" width="14" height="6" rx="1.5" fill="var(--d)"/><rect x="69" y="8" width="14" height="6" rx="1.5" fill="var(--d)"/><rect x="5" y="12" width="86" height="5" rx="1.5" fill="var(--d)"/><rect x="8" y="16" width="80" height="28" fill="var(--w)"/>` +
  [15, 22, 74, 81].map((x) => `<rect x="${x}" y="18" width="1.8" height="25" fill="var(--m)"/>`).join('') +
  `<circle cx="48" cy="30" r="11" fill="var(--m)"/><path d="M48 21.5v17M40.6 25.7l14.8 8.6M55.4 25.7l-14.8 8.6" stroke="var(--d)" stroke-width="2.4" stroke-linecap="round"/>` + cars4,
  // night sleeper: small curtained windows, two stripes, a moon
  `<path d="M3 21q4-11 14-11h62q10 0 14 11z" fill="var(--d)"/><rect x="3" y="17" width="90" height="27" rx="6" fill="var(--w)"/><rect x="3" y="34" width="90" height="2.4" fill="var(--m)"/><rect x="3" y="38" width="90" height="2.4" fill="var(--m)"/>` +
  [24, 35, 46, 57, 68, 79].map((x) => `<rect x="${x}" y="21" width="7" height="9.5" rx="1.6" fill="var(--d)"/>`).join('') +
  `<path d="M16.6 21a5.4 5.4 0 1 0 3.2 9.4 6.6 6.6 0 0 1-3.2-9.4z" fill="var(--d)"/>` + cars4,
  // hopper heaped with grain
  `<path d="M9 18q9-10 19-4 10-9 20-2 11-8 20 1 10-5 19 5z" fill="var(--m)"/><path d="M6 17h84l-9 19H66l-6 8H36l-6-8H15z" fill="var(--w)"/><path d="M26 17l5 19M48 17v27M70 17l-5 19" stroke="var(--d)" stroke-width="2"/><rect x="5" y="15.4" width="86" height="4" rx="1.4" fill="var(--d)"/>` + cars4,
  // container flat
  [7, 35, 63].map((x, i) => `<rect x="${x}" y="${16 + (i === 1 ? -3 : 0)}" width="26" height="${28 + (i === 1 ? 3 : 0)}" rx="1.6" fill="var(--w)"/><path d="M${x + 5} ${20 + (i === 1 ? -3 : 0)}v20M${x + 10.4} ${20 + (i === 1 ? -3 : 0)}v20M${x + 15.8} ${20 + (i === 1 ? -3 : 0)}v20M${x + 21} ${20 + (i === 1 ? -3 : 0)}v20" stroke="var(--m)" stroke-width="2.2"/><rect x="${x}" y="${16 + (i === 1 ? -3 : 0)}" width="26" height="3" fill="var(--d)"/>`).join('') + cars4,
  // tank car
  `<rect x="39" y="8" width="18" height="10" rx="3" fill="var(--w)"/><rect x="36" y="6.6" width="24" height="3.6" rx="1.8" fill="var(--d)"/><rect x="5" y="15" width="86" height="26" rx="13" fill="var(--w)"/><rect x="14" y="19" width="68" height="4" rx="2" fill="#fff" opacity=".7"/><path d="M27 15v26M69 15v26" stroke="var(--d)" stroke-width="2.6"/><path d="M44 18v22M52 18v22M44 24h8M44 30h8M44 36h8" stroke="var(--d)" stroke-width="1.5"/><rect x="18" y="40" width="60" height="4" fill="var(--d)"/>` + cars4,
  // box car with a sliding door
  `<path d="M4 17l9-8h70l9 8z" fill="var(--d)"/><rect x="7" y="16" width="82" height="28" fill="var(--w)"/><path d="M11 40l20-20M11 20l20 20M65 40l20-20M65 20l20 20" stroke="var(--m)" stroke-width="2.6"/><rect x="35" y="18" width="26" height="26" fill="var(--m)"/><path d="M35 18v26M61 18v26M48 20v24" stroke="var(--d)" stroke-width="2"/><rect x="51" y="29" width="5" height="2.4" rx="1" fill="var(--d)"/>` + cars4,
  // open wagon loaded with logs
  `<g fill="var(--m)" stroke="var(--d)" stroke-width="1.6"><rect x="25" y="7" width="46" height="8.4" rx="4.2"/><rect x="17" y="15" width="62" height="8.4" rx="4.2"/><rect x="11" y="23" width="74" height="8.4" rx="4.2"/></g><g fill="var(--w)"><circle cx="29.4" cy="11.2" r="2"/><circle cx="21.4" cy="19.2" r="2"/><circle cx="15.4" cy="27.2" r="2"/></g><rect x="7" y="30" width="82" height="14" rx="1.6" fill="var(--w)"/><path d="M20 12v32M48 6v38M76 12v32" stroke="var(--d)" stroke-width="2.6"/>` + cars4,
  // steam locomotive
  `<g fill="var(--m)"><circle cx="82" cy="4" r="4.4"/><circle cx="71" cy="1.6" r="5.6"/><circle cx="57" cy="2.4" r="4"/></g><path d="M74 22V13h-3V9h16v4h-3v9z" fill="var(--d)"/><rect x="33" y="18" width="50" height="19" rx="9" fill="var(--w)"/><rect x="76" y="17" width="11" height="22" rx="3" fill="var(--d)"/><path d="M47 18a6 6 0 0 1 12 0z" fill="var(--w)"/><path d="M50 18v19M64 18v19" stroke="var(--d)" stroke-width="2"/><rect x="9" y="12" width="27" height="33" rx="2" fill="var(--w)"/><rect x="5" y="8" width="35" height="5.4" rx="2.7" fill="var(--d)"/><rect x="15" y="18" width="14" height="10" rx="1.6" fill="var(--d)"/><rect x="8" y="38" width="78" height="6" fill="var(--d)"/><path d="M85 40l10 14H82z" fill="var(--d)"/>` +
  wheels([16], 5) + wheels([36, 54, 71], 8.4) + '<rect x="33" y="46.4" width="42" height="2.6" rx="1.3" fill="var(--w)" stroke="var(--d)" stroke-width="1"/>'
];
export function wagonSVG(k, cls = 'wag') { return `<svg class="${cls}" viewBox="0 0 96 58" aria-hidden="true">${WAGONS[k]}</svg>`; }

/* a mark per colour (for players who cannot tell some colours apart): on the cards and on the route spaces */
const MARKS = [
  'M8 1.6a3.1 3.1 0 0 1 2.9 4.1A3.1 3.1 0 1 1 9.7 11 3.1 3.1 0 0 1 6.3 11 3.1 3.1 0 1 1 5.1 5.7 3.1 3.1 0 0 1 8 1.6z',   // blossom
  'M8 2a6 6 0 1 1 0 12A6 6 0 0 1 8 2zm0 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',                                                  // ring
  'M8 1.4c3 4 4.6 6.2 4.6 8.4a4.6 4.6 0 0 1-9.2 0C3.4 7.600 5 5.400 8 1.400z',                                            // drop
  'M8 1.400l2 4.500 4.900.5-3.700 3.200 1.100 4.800L8 11.900l-4.300 2.500 1.100-4.800L1.100 6.400 6 5.900z',               // star
  'M8 2l6.400 11.600H1.600z',                                                                                              // triangle
  'M2.800 2.800h10.400v10.400H2.800z',                                                                                     // square
  'M8 1l5.600 7L8 15 2.400 8z',                                                                                            // diamond
  'M13.600 2.400C6 2 2.200 5.600 2.600 11.400L1.800 14l1.500.4.8-2.400C10 12.400 13.900 9 13.600 2.400z',                    // leaf
  ''
];
export function markPath(c) { return MARKS[c] || ''; }
export function markSVG(c) { return MARKS[c] ? `<svg class="mk" viewBox="0 0 16 16" aria-hidden="true"><path d="${MARKS[c]}" fill="currentColor"/></svg>` : ''; }

/* the face of a train card */
export function cardFace(c) {
  const C = COLORS[c];
  return `<span class="tc-in"${c === 8 ? '' : ` style="--bg:${C.bg}"`}><b class="tc-k">${C.kanji}</b>${markSVG(c)}${wagonSVG(c)}</span>`;
}
export function cardVars(c) { const C = COLORS[c]; return `--bg:${C.bg};--d:${C.deep};--w:${C.wag};--m:${C.mid};--on:${C.on}`; }

/* ------------------------------------------------------------------ faces: eight railway animals (64 x 64) */
const INK = '#1c2738';
const cap = (y = 0, main = '#22406f', band = '#f1c34a') => `<g transform="translate(0 ${y})"><path d="M14.500 21.500Q17 7.500 32 7.500t17.500 14l-3.500 5h-28z" fill="${main}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M17.500 21.500h29l-.8 5.600H18.300z" fill="${band}" stroke="${INK}" stroke-width="1.600"/><path d="M17 27q15 7 30 0l1.500 3.200q-16.500 7.300-33 0z" fill="${INK}"/><circle cx="32" cy="15.500" r="3.200" fill="${band}"/></g>`;
const dots = (x1, x2, y, r = 2.500) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${INK}"/>`;
const smile = (y, w = 4) => `<path d="M${32 - w} ${y}q${w / 2} 3 ${w} 0q${w / 2} 3 ${w} 0" fill="none" stroke="${INK}" stroke-width="1.800" stroke-linecap="round"/>`;
const S = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
const FACES = {
  neko: { nm: 'ねこ', bg: '#f7d9b0', svg: `<path d="M13 32L11.500 13l13 9z" fill="#f0a14c" ${S}/><path d="M51 32l1.500-19-13 9z" fill="#5a4a45" ${S}/><ellipse cx="32" cy="40" rx="20" ry="16.500" fill="#fff7ea" ${S}/><path d="M13 36q3-9 11-11 1 9-5 14z" fill="#f0a14c"/><path d="M51 36q-3-9-11-11-1 9 5 14z" fill="#5a4a45"/><path d="M20.500 39q3-3.400 6 0M37.500 39q3-3.400 6 0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><path d="M30.200 43h3.600L32 45.200z" fill="#e8798d"/>${smile(46)}<path d="M8 42l7 1M8 47l7-1.500M56 42l-7 1M56 47l-7-1.500" stroke="${INK}" stroke-width="1.400" stroke-linecap="round"/>${cap(3)}` },
  tsubame: { nm: 'つばめ', bg: '#cfe6f7', svg: `<path d="M12 58q-2-12 6-16h28q8 4 6 16z" fill="#fff" ${S}/><circle cx="32" cy="33" r="19" fill="#27457f" ${S}/><path d="M18.500 40q0-10 9-10 4.500 0 4.500 4 0-4 4.500-4 9 0 9 10-3 11-13.500 11T18.500 40z" fill="#fff"/><path d="M24 45q8 6.500 16 0-1.500 6.500-8 6.500T24 45z" fill="#e4643f"/>${dots(25, 39, 36, 2.700)}<path d="M28 39.500h8L32 45z" fill="#f2b632" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/><path d="M13.500 25q18.500-9 37 0" fill="none" stroke="#7a4b2a" stroke-width="4"/><circle cx="24.500" cy="20.500" r="6.500" fill="#bfe9f5" stroke="${INK}" stroke-width="2"/><circle cx="39.500" cy="20.500" r="6.500" fill="#bfe9f5" stroke="${INK}" stroke-width="2"/><path d="M21.500 19l3-2.500M36.500 19l3-2.500" stroke="#fff" stroke-width="1.800" stroke-linecap="round"/>` },
  usagi: { nm: 'うさぎ', bg: '#fbdbe6', svg: `<path d="M21 30Q12 6 20 4.500T28 28z" fill="#fff" ${S}/><path d="M43 30Q52 6 44 4.500T36 28z" fill="#fff" ${S}/><path d="M22 25Q17 10 20.500 9t4 15zM42 25Q47 10 43.500 9t-4 15z" fill="#f7a9c0"/><ellipse cx="32" cy="40" rx="19" ry="17" fill="#fff" ${S}/>${dots(24, 40, 38, 2.700)}<ellipse cx="19.500" cy="44" rx="3.600" ry="2.400" fill="#f9b8cb"/><ellipse cx="44.500" cy="44" rx="3.600" ry="2.400" fill="#f9b8cb"/><path d="M30.400 42h3.200L32 44z" fill="#e8798d"/>${smile(45, 3.600)}<g transform="translate(47 27)"><g fill="#f58fb0" stroke="${INK}" stroke-width="1.200"><circle cx="0" cy="-4.600" r="3.200"/><circle cx="4.400" cy="-1.400" r="3.200"/><circle cx="2.700" cy="3.700" r="3.200"/><circle cx="-2.700" cy="3.700" r="3.200"/><circle cx="-4.400" cy="-1.400" r="3.200"/></g><circle r="2" fill="#ffe58a"/></g>` },
  shiba: { nm: 'しば犬', bg: '#fde3b3', svg: `<path d="M13 34L12 16l13 8zM51 34l1-18-13 8z" fill="#d98a35" ${S}/><path d="M32 23q20 0 20 18 0 15.500-20 15.500T12 41q0-18 20-18z" fill="#eda04a" ${S}/><path d="M14.500 44q5-5 11-4.500Q32 30 38.500 39.500q6-.5 11 4.500-2 11.500-17.500 11.500T14.500 44z" fill="#fff6e6"/><circle cx="24" cy="33" r="1.900" fill="#fff6e6"/><circle cx="40" cy="33" r="1.900" fill="#fff6e6"/>${dots(24, 40, 38)}<ellipse cx="32" cy="42" rx="3" ry="2.200" fill="${INK}"/><path d="M26.500 45.500q5.500 2.500 11 0-1 7-5.500 7t-5.500-7z" fill="#8e2f2b" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/><path d="M29.500 49.500q2.500-1.500 5 0-.8 2.600-2.500 2.600t-2.500-2.600z" fill="#f58a8a"/><path d="M19 22.500V13q13-3.500 26 0v9.500z" fill="#f4e2a8" ${S}/><path d="M19 17.500q13-3.500 26 0v5H19z" fill="#d8443a"/><path d="M8.500 23.500q23.500-6 47 0 0 3.500-3 3.500-20.500-4.500-41 0-3 0-3-3.500z" fill="#f4e2a8" ${S}/>` },
  tanuki: { nm: 'たぬき', bg: '#dfe8c8', svg: `<circle cx="16" cy="21" r="7" fill="#8b6d52" ${S}/><circle cx="48" cy="21" r="7" fill="#8b6d52" ${S}/><circle cx="16" cy="21.500" r="3" fill="#4a382c"/><circle cx="48" cy="21.500" r="3" fill="#4a382c"/><path d="M32 18q21 0 21 21 0 17-21 17T11 39q0-21 21-21z" fill="#b2906e" ${S}/><path d="M14 40q2-9 11-8.500 5 .5 5 5.500-1 8-9 8-7 0-7-5zM50 40q-2-9-11-8.500-5 .5-5 5.500 1 8 9 8 7 0 7-5z" fill="#4a382c"/><ellipse cx="32" cy="46.500" rx="8.500" ry="6.500" fill="#efe0c9"/><path d="M20 38h7M37 38h7" stroke="#fff" stroke-width="2.200" stroke-linecap="round"/><path d="M21.500 40.500q2 1.500 4 0M38.500 40.500q2 1.500 4 0" stroke="#fff" stroke-width="1.500" fill="none"/><ellipse cx="32" cy="43" rx="3" ry="2.200" fill="${INK}"/>${smile(46.500, 3.600)}<path d="M32 18Q24 6 36 3.500q9 4.500 3 11.500-3 2.500-7 3z" fill="#6fb04a" ${S}/><path d="M33 16q1-6 4-9" fill="none" stroke="#2f6a24" stroke-width="1.600"/>` },
  kitsune: { nm: 'きつね', bg: '#ffe0c2', svg: `<path d="M11 33L9.500 9 27 22zM53 33l1.500-24L37 22z" fill="#e9762e" ${S}/><path d="M9.500 9l3 10.500 6-3zM54.500 9l-3 10.500-6-3z" fill="#4a2f28"/><path d="M32 22q22 0 22 14-6 14-22 20Q16 50 10 36q0-14 22-14z" fill="#f08a3c" ${S}/><path d="M10.500 37.500Q21 36 32 51q11-15 21.500-13.500Q47 50.500 32 56 17 50.500 10.500 37.500z" fill="#fff6ea"/>${dots(23.500, 40.500, 36.500, 2.600)}<ellipse cx="32" cy="50" rx="3" ry="2.300" fill="${INK}"/>${cap(3, '#1f6b5b')}` },
  pengin: { nm: 'ペンギン', bg: '#d8ecf2', svg: `<path d="M32 12q21 0 21 23 0 21-21 21T11 35q0-23 21-23z" fill="#37475c" ${S}/><path d="M17 37q0-12 8.500-12 6.500 0 6.500 6 0-6 6.500-6Q47 25 47 37q0 17-15 17T17 37z" fill="#fff"/>${dots(25, 39, 35, 2.700)}<path d="M26.500 39.500q5.500-3.500 11 0L32 45.500z" fill="#f6b22d" stroke="${INK}" stroke-width="1.500" stroke-linejoin="round"/><ellipse cx="20.500" cy="42" rx="3" ry="2" fill="#f9c3b0"/><ellipse cx="43.500" cy="42" rx="3" ry="2" fill="#f9c3b0"/>${cap(-3, '#b8322b')}` },
  kuma: { nm: 'くま', bg: '#ead9c6', svg: `<circle cx="15.500" cy="22" r="7.500" fill="#8a5a3a" ${S}/><circle cx="48.500" cy="22" r="7.500" fill="#8a5a3a" ${S}/><circle cx="15.500" cy="22" r="3.400" fill="#d9a77c"/><circle cx="48.500" cy="22" r="3.400" fill="#d9a77c"/><ellipse cx="32" cy="38" rx="21" ry="18.500" fill="#a06c45" ${S}/><ellipse cx="32" cy="45" rx="9.500" ry="7.500" fill="#efd8bb"/>${dots(23, 41, 38)}<ellipse cx="32" cy="42" rx="3.600" ry="2.600" fill="${INK}"/>${smile(46, 4)}${cap(1, '#3a4654')}` }
};
export const FACE_IDS = ['kitsune', 'pengin', 'kuma', 'neko', 'tsubame', 'usagi', 'shiba', 'tanuki'];
export function faceName(id) { return (FACES[id] || FACES.kitsune).nm; }
export function faceSVG(id, cls = 'face') { const f = FACES[id] || FACES.kitsune; return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true" style="border-radius:50%;background:${f.bg};overflow:hidden">${f.svg}</svg>`; }

/* ------------------------------------------------------------------ small icons (16 x 16, currentColor) */
const I = {
  train: '<path d="M2 3.500A1.500 1.500 0 0 1 3.500 2h9A1.500 1.500 0 0 1 14 3.500V11H2z"/><circle cx="4.700" cy="12.600" r="1.900"/><circle cx="11.300" cy="12.600" r="1.900"/><path d="M4 4.500h3V8H4zM9 4.500h3V8H9z" fill="var(--hole,#1d3557)"/>',
  card: '<path fill-rule="evenodd" d="M4.500 1h7A1.500 1.500 0 0 1 13 2.500v11a1.500 1.500 0 0 1-1.500 1.500h-7A1.500 1.500 0 0 1 3 13.500v-11A1.500 1.500 0 0 1 4.500 1zm.7 2.200v9.600h5.600V3.200z"/>',
  ticket: '<path fill-rule="evenodd" d="M1 3.500h14v3a1.500 1.500 0 0 0 0 3v3H1v-3a1.500 1.500 0 0 0 0-3zm8.600 1.300v1.400h1.200V4.800zm0 2.500v1.400h1.200V7.300zm0 2.500v1.400h1.200V9.800z"/>',
  way: '<path d="M3.200 9.800a2.200 2.200 0 1 0 1.700 3.600h4.400a3.500 3.500 0 0 0 0-7H6.700a1.400 1.400 0 0 1 0-2.800h4.400a2.200 2.200 0 1 0 0-1.900H6.700a3.300 3.300 0 0 0 0 6.600h2.600a1.600 1.600 0 0 1 0 3.200H5.200a2.200 2.200 0 0 0-2-1.700z"/>',
  crown: '<path d="M1.500 4.500l3.300 3L8 2.500l3.200 5 3.300-3L13 13H3z"/>',
  bulb: '<path d="M8 1a5 5 0 0 0-3 9c.6.500 1 1.200 1 2h4c0-.8.400-1.500 1-2a5 5 0 0 0-3-9zM6 13h4v1a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"/>',
  fit: '<path d="M2 6V2h4v1.800H3.800V6zM10 2h4v4h-1.800V3.800H10zM2 10h1.800v2.200H6V14H2zm10.200 0H14v4h-4v-1.800h2.200z"/>',
  zoom: '<path d="M7 1.500a5.500 5.500 0 0 1 4.400 8.800l3.400 3.300-1.300 1.300-3.300-3.400A5.500 5.500 0 1 1 7 1.500zm0 1.900a3.600 3.600 0 1 0 0 7.200 3.600 3.600 0 0 0 0-7.200zM6.200 5h1.600v1.200H9v1.600H7.800V9H6.200V7.800H5V6.200h1.200z"/>',
  menu: '<path d="M2 3.200h12V5H2zm0 3.900h12v1.800H2zM2 11h12v1.800H2z"/>',
  ff: '<path d="M1.500 3l6 5-6 5zM8 3l6 5-6 5z"/>',
  x: '<path d="M3.200 1.900L8 6.700l4.800-4.800 1.300 1.300L9.300 8l4.800 4.800-1.300 1.300L8 9.300l-4.800 4.800-1.300-1.300L6.700 8 1.900 3.200z"/>',
  check: '<path d="M6.300 12.900L1.800 8.400l1.500-1.500 3 3 6.400-6.400 1.500 1.500z"/>',
  chat: '<path d="M2.500 2h11A1.500 1.500 0 0 1 15 3.500v6A1.500 1.500 0 0 1 13.500 11H8l-3.500 3.500V11h-2A1.500 1.500 0 0 1 1 9.500v-6A1.500 1.500 0 0 1 2.500 2z"/>',
  sound: '<path d="M2 5.800h2.700L8.500 2.500v11L4.700 10.200H2zM10.300 5.200a4 4 0 0 1 0 5.600l1.100 1.100a5.600 5.600 0 0 0 0-7.800z"/>',
  mute: '<path d="M2 5.800h2.700L8.500 2.500v11L4.700 10.200H2zM10.200 6.200l1.100-1.100 1.500 1.500 1.500-1.500 1.100 1.100L13.900 7.700l1.500 1.500-1.100 1.100-1.500-1.500-1.500 1.500-1.100-1.100 1.500-1.500z"/>',
  back: '<path d="M9.800 2.200l1.500 1.500L7 8l4.300 4.300-1.500 1.500L4 8z"/>',
  flag: '<path d="M3 1.500h1.700v1H13l-2 3.200 2 3.300H4.700v5.500H3z"/>'
};
export function icon(k, cls = '') { return `<svg class="ic ${cls}" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">${I[k] || ''}</svg>`; }

/* ------------------------------------------------------------------ the postmark a city gives when it is first reached */
export function postmark(name, en, on, n) {
  const col = on ? 'var(--pm,#b5322c)' : 'currentColor';
  const size = name.length <= 4 ? 13.500 : name.length <= 6 ? 10.500 : 8.400;
  return `<svg class="pm${on ? ' on' : ''}" viewBox="0 0 84 84" aria-hidden="true"><g fill="none" stroke="${col}"${on ? '' : ' stroke-dasharray="3 4"'}><circle cx="42" cy="42" r="37" stroke-width="2.600"/><circle cx="42" cy="42" r="26.500" stroke-width="1.400"/></g>` +
    (on ? `<rect x="3" y="32" width="78" height="20" fill="var(--paper,#fbf6e6)"/><path d="M5 32h74M5 52h74" stroke="${col}" stroke-width="1.600"/>` : '') +
    `<text x="42" y="42.500" font-size="${size}" font-weight="900" text-anchor="middle" dominant-baseline="central" fill="${col}" textLength="${Math.min(70, name.length * size)}" lengthAdjust="spacingAndGlyphs">${name}</text>` +
    `<path id="pmT${en.replace(/\W/g, '')}" d="M12.500 42a29.500 29.500 0 0 1 59 0" fill="none"/><text font-size="7" font-weight="700" fill="${col}" letter-spacing=".6"><textPath href="#pmT${en.replace(/\W/g, '')}" startOffset="50%" text-anchor="middle">${en}</textPath></text>` +
    (on ? `<text x="42" y="66" font-size="9" font-weight="700" text-anchor="middle" fill="${col}">${n}回</text>` : '') + '</svg>';
}
