/* チケット・トゥ・ライド — sound effects (synthesized, no files), vibration and the switch for the site's background
   music (../assets/game-bgm.mjs plays the recorded track, ../assets/music.js the original synthesized ones). */
export function createSound(prefs, test) {
  let ac = null, master = null;
  function unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 1.6; const lim = ac.createWaveShaper(), cv = new Float32Array(1025); for (let i = 0; i < 1025; i++) cv[i] = Math.tanh((i / 512 - 1) * 1.15) / 1.15; lim.curve = cv; master.connect(lim); lim.connect(ac.destination); } catch (e) { ac = null; }
  }
  const on = () => ac && prefs.sound;
  function tone(f, d, type, vol, when = 0, slide = 0, attack = 0.008) {
    if (!on()) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  let noiseBuf = null;
  function noise(d, freq, vol, when = 0, q = 1, type = 'bandpass') {
    if (!on()) return;
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1; }
    const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5, d + 0.02);
  }
  function whistle(when = 0, k = 1) {
    if (!on()) return;
    [523, 659, 784, 988].forEach((f) => {
      const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.12); lfo.frequency.value = 5.5; lg.gain.value = f * 0.008; lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * k, t + 0.09); g.gain.setValueAtTime(0.05 * k, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      o.connect(g); g.connect(master); o.start(t); lfo.start(t); o.stop(t + 1); lfo.stop(t + 1);
    });
    noise(0.9, 2600, 0.05 * k, when, 0.5);
  }
  const bell = (f, when, vol = 0.09) => { tone(f, 0.9, 'sine', vol, when); tone(f * 2.01, 0.5, 'sine', vol * 0.4, when); tone(f * 3.02, 0.25, 'sine', vol * 0.2, when); };
  const S = {
    tap: () => tone(980, 0.05, 'triangle', 0.07),
    lift: () => { noise(0.05, 3200, 0.16, 0, 0.8); tone(740, 0.05, 'triangle', 0.04, 0.01, 1.3); },
    draw: () => { noise(0.09, 2600, 0.3, 0, 0.7); tone(620, 0.06, 'triangle', 0.05, 0.02, 1.4); },
    flip: () => noise(0.055, 3600, 0.2, 0, 0.9),
    flap: () => { for (let i = 0; i < 5; i++) noise(0.022, 2200 + i * 160, 0.17, i * 0.045, 1.6); },
    chug: () => { noise(0.085, 420, 0.42, 0, 0.7); noise(0.05, 1500, 0.1, 0.01, 0.8); },
    clack: () => { noise(0.03, 1700, 0.5, 0, 2); noise(0.03, 1400, 0.42, 0.07, 2); },
    score: () => { tone(784, 0.12, 'triangle', 0.1); tone(1175, 0.2, 'triangle', 0.09, 0.08); },
    big: () => { [523, 784, 1047].forEach((f, i) => tone(f, 0.26, 'triangle', 0.1, i * 0.07)); noise(0.3, 700, 0.12, 0, 0.6); },
    ticket: () => { noise(0.13, 1900, 0.22, 0, 0.5); tone(520, 0.08, 'sine', 0.05, 0.05); },
    punch: () => { noise(0.02, 3800, 0.55, 0, 2.4); tone(210, 0.05, 'square', 0.09); noise(0.03, 5200, 0.3, 0.055, 3); },
    stamp: () => { tone(120, 0.12, 'sine', 0.3, 0, 0.6); noise(0.06, 500, 0.4, 0, 0.8); },
    done: () => { bell(880, 0); bell(1109, 0.11); bell(1319, 0.22); bell(1760, 0.36, 0.08); },
    fail: () => { tone(233, 0.18, 'triangle', 0.1); tone(185, 0.28, 'triangle', 0.1, 0.14); },
    deny: () => { tone(196, 0.09, 'square', 0.07); tone(165, 0.12, 'square', 0.07, 0.09); },
    turn: () => { bell(1047, 0, 0.07); bell(1319, 0.16, 0.07); },
    say: () => tone(660 + Math.random() * 160, 0.05, 'sine', 0.05),
    count: (i = 0) => tone(520 + Math.min(40, i) * 22, 0.05, 'triangle', 0.06),
    whistle: () => whistle(), toot: () => whistle(0, 0.6),
    win: () => { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i > 5 ? 0.9 : 0.24, 'triangle', 0.13, [0, 0.13, 0.26, 0.39, 0.56, 0.66, 0.8][i])); [523, 659, 784].forEach((f) => tone(f / 2, 1.2, 'sine', 0.07, 0.8)); whistle(1.2, 0.8); },
    lose: () => { [440, 392, 349, 330].forEach((f, i) => tone(f, 0.34, 'triangle', 0.09, i * 0.18)); }
  };
  const play = (k, a) => { try { S[k] && S[k](a); } catch (e) { /* audio is optional */ } };
  const buzz = (p) => { if (prefs.buzz && !test && navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* ignore */ } };

  /* ---------------------------------------------------------------- background music */
  let loading = null, bus = null, mood = 'title', started = false;
  const TRACK = { title: 'lounge', game: 'boot' };
  function load() {
    if (globalThis.COMPILE_MUSIC) return Promise.resolve();
    if (!loading) loading = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = '../assets/music.js'; sc.onload = res; sc.onerror = () => { loading = null; rej(); }; document.head.appendChild(sc); });
    return loading;
  }
  async function music() {
    const rec = globalThis.GEMINI_BGM;
    if (rec) { rec.setEnabled(prefs.sound && prefs.bgm && !test); if (rec.isRecorded()) { if (globalThis.COMPILE_MUSIC) globalThis.COMPILE_MUSIC.stop(); return; } }
    if (!ac) return;
    if (!prefs.sound || !prefs.bgm || test) { if (globalThis.COMPILE_MUSIC) globalThis.COMPILE_MUSIC.stop(); return; }
    try { await load(); } catch (e) { return; }
    const MM = globalThis.COMPILE_MUSIC; if (!MM) return;
    if (!bus) { bus = ac.createGain(); bus.gain.value = 0.135; bus.connect(master); }
    MM.attach(ac, bus); MM.setChoice(TRACK[mood]); MM.start();
  }
  function setMood(m) { if (m === mood) return; mood = m; if (globalThis.COMPILE_MUSIC && prefs.sound && prefs.bgm) globalThis.COMPILE_MUSIC.setChoice(TRACK[m]); }
  document.addEventListener('gemini-bgm-change', music);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); });
  document.addEventListener('pointerdown', () => { unlock(); if (!started && ac) { started = true; music(); } }, { capture: true, passive: true });
  /* the shared music panel (which tune, how loud): opened from this game's own settings */
  function openMusicPanel() { const h = document.getElementById('gemini-bgm-controls'), d = h && h.shadowRoot && h.shadowRoot.querySelector('dialog'); if (d && d.showModal && !d.open) { d.showModal(); return true; } return false; }
  return { unlock, play, buzz, music, setMood, openMusicPanel };
}
