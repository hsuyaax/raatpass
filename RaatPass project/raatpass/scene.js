/* Simulated torch-off / torch-on photo pairs of a farm trolley's rear.
 * Works in real units: lamp and tape brightness in cd/m2, light on the scene in lux.
 * Used by the demo samples and by tests/run.js. These are NOT real photographs. */
(function (root) {
  'use strict';
  function rng(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const DEF = { seed: 1, W: 640, H: 480, dist: 4, ambient: 2, torch: 20, lampL: 1, lampR: 1, tapeL: 1, tapeR: 1, tapeMid: 1, ra: 1, housing: 1, paint: 0, cloth: 0, other: 0, shake: 2, body: [0.05, 0.12, 0.3], load: 1, lampCd: 1200, noise: 1, ev: 0 };

  function blur(a, w, h, r) { // two box passes
    for (let p = 0; p < 2; p++) {
      const t = new Float32Array(w * h), n = 2 * r + 1;
      for (let y = 0; y < h; y++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * w + Math.min(w - 1, Math.max(0, i))]; for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)]; } }
      for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[Math.min(h - 1, Math.max(0, i)) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; } }
    }
    return a;
  }

  function make(opt) {
    const o = Object.assign({}, DEF, opt), { W, H } = o, R = rng(o.seed), N = W * H, k = W / 640;
    const px = 500 / o.dist * k; // pixels per metre at this distance
    const vw = 2.0 * px, bx = W / 2 - vw / 2, bh = 0.62 * px, by = H * 0.60 - bh * 0.5;

    function shot(torchOn, ox, oy) {
      const alb = [0, 1, 2].map(() => new Float32Array(N)), emi = [0, 1, 2].map(() => new Float32Array(N)), ret = [0, 1, 2].map(() => new Float32Array(N));
      const T = rng(o.seed * 7 + 3);
      const set = (m, x0, y0, x1, y1, c) => { for (let y = Math.max(0, Math.round(y0 + oy)); y < Math.min(H, Math.round(y1 + oy)); y++) for (let x = Math.max(0, Math.round(x0 + ox)); x < Math.min(W, Math.round(x1 + ox)); x++) for (let i = 0; i < 3; i++) m[i][y * W + x] = c[i]; };
      const disc = (m, cx, cy, r, c) => { cx += ox; cy += oy; for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) for (let i = 0; i < 3; i++) m[i][y * W + x] = c[i]; };
      const gy = by + bh + 0.55 * px;
      set(alb, -99, -99, W + 99, H + 99, [0.004, 0.005, 0.007]);
      set(alb, -99, gy - 0.25 * px, W + 99, H + 99, [0.16, 0.13, 0.10]);
      for (let i = 0; i < 260; i++) { const x = T() * W, y = gy - 0.2 * px + T() * (H - gy + 0.2 * px), s = (1 + T() * 5) * k, a = 0.08 + T() * 0.16; set(alb, x, y, x + s * 3, y + s, [a, a * 0.85, a * 0.68]); }
      if (o.load) { // cane bundle, cut ends facing the camera
        for (let v = 0; v < 1; v += 0.01) { const wd = 1.12 - 0.35 * v; set(alb, W / 2 - vw / 2 * wd, by - (v + 0.012) * 1.05 * px, W / 2 + vw / 2 * wd, by - v * 1.05 * px, [0.045, 0.042, 0.018]); }
        const n = 520; for (let i = 0; i < n; i++) { const u = T() * 2 - 1, v = T(), wide = 1.14 - 0.35 * v; const x = W / 2 + u * vw / 2 * wide, y = by - v * 1.05 * px, r = (0.018 + T() * 0.016) * px, a = 0.10 + T() * 0.22; disc(alb, x, y, r, [a, a * 1.02, a * 0.42]); disc(alb, x + r * 0.2, y + r * 0.2, r * 0.55, [a * 1.4, a * 1.35, a * 0.8]); }
      }
      disc(alb, W / 2 - vw * 0.33, gy - 0.33 * px, 0.40 * px, [0.02, 0.02, 0.02]); disc(alb, W / 2 + vw * 0.33, gy - 0.33 * px, 0.40 * px, [0.02, 0.02, 0.02]);
      set(alb, bx, by, bx + vw, by + bh, o.body);
      for (let i = 0; i <= 6; i++) { const x = bx + vw * i / 6 - 0.02 * px; set(alb, x, by, x + 0.04 * px, by + bh, o.body.map(c => c * 0.55)); }
      set(alb, bx, by, bx + vw, by + 0.05 * px, o.body.map(c => c * 1.6)); set(alb, bx - 0.03 * px, by + bh, bx + vw + 0.03 * px, by + bh + 0.09 * px, [0.05, 0.05, 0.05]);
      for (let i = 0; i < 160; i++) { const x = bx + T() * vw, y = by + T() * bh, a = 0.04 + T() * 0.07; set(alb, x, y, x + (2 + T() * 9) * k, y + (1 + T() * 3) * k, [a, a * 0.85, a * 0.65]); }
      if (o.paint) { set(alb, bx + vw * 0.06, by + bh * 0.2, bx + vw * 0.30, by + bh * 0.2 + 0.09 * px, [0.82, 0.82, 0.78]); set(alb, bx + vw * 0.70, by + bh * 0.2, bx + vw * 0.94, by + bh * 0.2 + 0.09 * px, [0.82, 0.82, 0.78]); }
      // plain red cloth hung on the back: red by day, but it does not send light back
      if (o.cloth) set(alb, bx + vw * 0.12, by - 0.45 * px, bx + vw * 0.88, by + bh * 0.6, [0.42, 0.025, 0.02]);
      // 50 mm tape: red 120, white 450 cd/lux/m2 when new
      const ty = by + bh * 0.66, th = 0.05 * px, seg = 10;
      for (let i = 0; i < seg; i++) { const on = i < 3 ? o.tapeL : i > 6 ? o.tapeR : o.tapeMid; if (!on) continue; const red = i % 2 === 0, x0 = bx + vw * i / seg, wear = o.ra * (0.8 + 0.4 * T()); set(alb, x0, ty, x0 + vw / seg, ty + th, red ? [0.35, 0.03, 0.03] : [0.55, 0.55, 0.52]); set(ret, x0, ty, x0 + vw / seg, ty + th, (red ? [120, 9, 7] : [450, 440, 420]).map(v => v * wear)); }
      const ly = by + bh + 0.045 * px;
      [[-1, o.lampL], [1, o.lampR]].forEach(([s, lit]) => {
        const lx = W / 2 + s * vw * 0.43; if (!o.housing && !lit) return;
        disc(alb, lx, ly, 0.075 * px, [0.03, 0.03, 0.03]); disc(alb, lx, ly, 0.058 * px, [0.22, 0.015, 0.015]);
        if (o.housing === 1) disc(ret, lx, ly - 0.02 * px, 0.022 * px, [90 * o.ra, 5, 4]);
        if (lit) { const L = o.lampCd * lit; disc(emi, lx, ly, 0.055 * px, [L * 0.35, L * 0.02, L * 0.015]); disc(emi, lx, ly, 0.02 * px, [L, L * 0.10, L * 0.05]); }
      });
      if (o.other) { disc(emi, W * 0.045, H * 0.44, 5 * k, [900, 60, 30]); disc(emi, W * 0.075, H * 0.44, 5 * k, [900, 60, 30]); disc(emi, W * 0.93, H * 0.12, 6 * k, [2600, 1700, 700]); }

      const img = [0, 1, 2].map(() => new Float32Array(N)), E = o.torch / (o.dist * o.dist), warm = [1, 0.86, 0.68];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = y * W + x, r2 = ((x - W / 2) ** 2 + (y - H / 2) ** 2) / (W * W * 0.25), Et = torchOn ? E * Math.exp(-0.9 * r2) : 0; for (let i = 0; i < 3; i++) img[i][q] = alb[i][q] * (o.ambient * warm[i] + Et) / Math.PI + emi[i][q] + ret[i][q] * Et; }
      // auto exposure: phone meters the scene, limited by its longest night exposure
      let m = 0; for (let q = 0; q < N; q++) m += Math.min(img[1][q], 8); m /= N;
      const Lsat = Math.max(2.2, m / 0.10) * (1 + (R() - 0.5) * 0.3) * Math.pow(2, o.ev); // ev = stops darker, set by the operator
      const out = new Uint8ClampedArray(N * 4);
      for (let i = 0; i < 3; i++) {
        const c = img[i].map(v => Math.min(v, Lsat * 60)), core = blur(Float32Array.from(c), W, H, Math.max(1, Math.round(k))), veil = blur(Float32Array.from(c), W, H, Math.round(13 * k));
        for (let q = 0; q < N; q++) { let v = (core[q] * 0.985 + veil[q] * 0.012) / Lsat; const g = Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(6.283 * R()); v += g * o.noise * Math.sqrt(Math.max(v, 0) * 0.0011 + 0.00003); v = Math.min(1, Math.max(0, v)); out[q * 4 + i] = 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }
      }
      for (let q = 0; q < N; q++) out[q * 4 + 3] = 255;
      return { width: W, height: H, data: out };
    }
    const s = o.shake * k, a = R() * 6.283, off = shot(false, 0, 0), on = shot(true, Math.round(Math.cos(a) * s), Math.round(Math.sin(a) * s));
    const pad = 0.05 * vw, gyb = by + bh + 0.2 * px;
    const box = { x: Math.max(0, (bx - pad) / W), y: Math.max(0, (by - 0.12 * px) / H), w: 0, h: 0 };
    box.w = Math.min(1 - box.x, (vw + 2 * pad) / W); box.h = Math.min(1 - box.y, (gyb - by + 0.12 * px) / H);
    // A reflex reflector inside a LIT lamp is hidden by glare, so it does not count: tape is required.
    const t = { lampL: !!o.lampL, lampR: !!o.lampR, refL: !!(o.tapeL || (o.housing === 1 && !o.lampL)), refR: !!(o.tapeR || (o.housing === 1 && !o.lampR)) };
    t.pass = t.lampL && t.lampR && t.refL && t.refR;
    return { off, on, box, truth: t };
  }
  root.RaatScene = { make, rng };
  if (typeof module !== 'undefined') module.exports = root.RaatScene;
})(typeof globalThis !== 'undefined' ? globalThis : this);
