/* チケット・トゥ・ライド — paper over the table: confetti, the little bits a ticket punch leaves, sparks. A 2D canvas over
   the page that exists only while something is falling. */
export function createFx(el) {
  const x = el.getContext('2d'); let W = 0, H = 0, bits = [], raf = 0, last = 0;
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function size() { const d = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; el.width = W * d; el.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }
  function run() { if (!raf) { size(); el.hidden = false; last = performance.now(); raf = requestAnimationFrame(step); } }
  function step(now) {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    x.clearRect(0, 0, W, H);
    bits = bits.filter((b) => {
      b.t += dt; if (b.t < 0) return true;
      b.vy += b.g * dt; b.vx *= Math.exp(-b.drag * dt); b.vy *= Math.exp(-b.drag * dt); b.x += (b.vx + Math.sin(b.t * b.w + b.p) * b.sway) * dt; b.y += b.vy * dt; b.a += b.va * dt;
      const left = b.life - b.t; if (left <= 0 || b.y > H + 30) return false;
      x.save(); x.globalAlpha = Math.min(1, left * 2.5); x.translate(b.x, b.y); x.rotate(b.a); x.fillStyle = b.c;
      if (b.round) { x.beginPath(); x.arc(0, 0, b.s / 2, 0, 7); x.fill(); } else { const f = Math.abs(Math.cos(b.t * b.w)) * 0.85 + 0.15; x.fillRect(-b.s / 2, -b.s * 0.32 * f, b.s, b.s * 0.64 * f); }
      x.restore(); return true;
    });
    if (bits.length) raf = requestAnimationFrame(step); else { el.hidden = true; }
  }
  const R = (a, b) => a + Math.random() * (b - a);
  return {
    confetti(colors, n = 130) {
      if (still) return; size();
      for (let i = 0; i < n; i++) bits.push({ x: R(-0.05, 1.05) * W, y: R(-70, -10), vx: R(-50, 50), vy: R(60, 190), g: 60, drag: 0.35, sway: R(12, 46), w: R(3, 8), p: R(0, 6), a: R(0, 6), va: R(-5, 5), s: R(7, 13), c: colors[i % colors.length], t: -R(0, 1.5), life: R(3.2, 5.2) });
      run();
    },
    burst(px, py, colors, n = 26, o = {}) {
      if (still) return;
      for (let i = 0; i < n; i++) { const a = R(0, 6.283), v = R(0.3, 1) * (o.v || 300); bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 90), g: o.g == null ? 620 : o.g, drag: 1.6, sway: 0, w: R(6, 14), p: 0, a: R(0, 6), va: R(-9, 9), s: R(4, 9) * (o.s || 1), c: colors[i % colors.length], round: o.round || Math.random() < 0.3, t: 0, life: R(0.5, 1.1) }); }
      run();
    },
    clear() { bits = []; }
  };
}
