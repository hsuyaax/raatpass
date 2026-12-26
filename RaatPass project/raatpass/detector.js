/* RaatPass detector.
 * Input: two photos of the rear of a vehicle, same position: torch OFF and torch ON.
 *   A working lamp is bright in BOTH photos.
 *   A retro-reflector is bright ONLY with the torch on, because it sends light straight back to the phone.
 *   Ordinary paint barely changes.
 * No training data, no network. Every threshold is in CFG. */
(function (root) {
  'use strict';
  const CFG = {
    W: 320,            // working width of the vehicle box, px
    maxShift: 26,      // hand shake searched between the two photos, px at W
    lampMin: 0.50,     // lamp: minimum linear brightness, torch off
    lampOverMed: 6,    // ... and this many times the median of the box
    lampRed: 0.35,     // ... and redness of the lamp and its halo (0..1)
    lampMaxArea: 0.05, // ... and no larger than this share of the box
    refMin: 0.28,      // reflector: minimum gain from the torch (linear)
    refOverMed: 8,     // ... or this many times the median gain from the torch
    refCap: 0.60,      // ... but never ask for more than this
    tooBright: 0.16,   // median brightness above which the photo is refused: retake darker
    glare: 22,         // a glint this close to a lit lamp is treated as lamp glare, px
    minPx: 5,          // smallest blob kept
    side: 0.36         // left / right zone = outer 36% of the box
  };
  const LIN = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const s = i / 255; LIN[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); }

  // Area-average crop of an RGBA image to W px wide, in linear light.
  function crop(img, box, W, H) {
    const out = { r: new Float32Array(W * H), g: new Float32Array(W * H), b: new Float32Array(W * H), v: new Float32Array(W * H) };
    const sx = box.w * img.width / W, sy = box.h * img.height / H, x0 = box.x * img.width, y0 = box.y * img.height, d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const xa = Math.max(0, Math.floor(x0 + x * sx)), xb = Math.min(img.width, Math.max(xa + 1, Math.floor(x0 + (x + 1) * sx)));
      const ya = Math.max(0, Math.floor(y0 + y * sy)), yb = Math.min(img.height, Math.max(ya + 1, Math.floor(y0 + (y + 1) * sy)));
      let r = 0, g = 0, b = 0, n = 0;
      for (let j = ya; j < yb; j++) for (let i = xa; i < xb; i++) { const k = (j * img.width + i) * 4; r += LIN[d[k]]; g += LIN[d[k + 1]]; b += LIN[d[k + 2]]; n++; }
      const o = y * W + x; n = n || 1;
      out.r[o] = r / n; out.g[o] = g / n; out.b[o] = b / n; out.v[o] = Math.max(r, g, b) / n;
    }
    return out;
  }
  function median(a) { const s = Float32Array.from(a).sort(); return s[s.length >> 1]; }

  function half(a, w, h) {
    const W = w >> 1, H = h >> 1, o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = 2 * y * w + 2 * x; o[y * W + x] = (a[k] + a[k + 1] + a[k + w] + a[k + w + 1]) / 4; }
    return [o, W, H];
  }
  // Edge map on clipped log brightness, so lamps and glowing tape cannot dominate the match.
  function edges(v, w, h, med) {
    const l = v.map(x => Math.log(Math.min(x, med * 4) + med * 0.3 + 1e-4)), o = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const k = y * w + x; o[k] = Math.abs(l[k + 1] - l[k - 1]) + Math.abs(l[k + w] - l[k - w]); }
    return o;
  }
  function ncc(a, b, w, h, dx, dy) {
    let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0, n = 0;
    for (let y = Math.max(0, -dy); y < Math.min(h, h - dy); y++) for (let x = Math.max(0, -dx); x < Math.min(w, w - dx); x++) {
      const p = a[y * w + x], q = b[(y + dy) * w + x + dx]; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; n++;
    }
    const va = aa - sa * sa / n, vb = bb - sb * sb / n; return va > 0 && vb > 0 ? (ab - sa * sb / n) / Math.sqrt(va * vb) : 0;
  }
  function align(off, on, w, h, max) {
    const lv = [[off, on, w, h]];
    for (let i = 0; i < 2; i++) { const [a, b, W, H] = lv[i]; const p = half(a, W, H), q = half(b, W, H); lv.push([p[0], q[0], p[1], p[2]]); }
    let dx = 0, dy = 0, best = 0;
    for (let L = 2; L >= 0; L--) {
      const [a, b, W, H] = lv[L], ea = edges(a, W, H, median(a)), eb = edges(b, W, H, median(b));
      const R = L === 2 ? Math.ceil(max / 4) : 1; if (L < 2) { dx *= 2; dy *= 2; }
      let bs = -2, bx = dx, by = dy;
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const s = ncc(ea, eb, W, H, dx + i, dy + j); if (s > bs) { bs = s; bx = dx + i; by = dy + j; } }
      dx = bx; dy = by; best = bs;
    }
    return best > 0.15 ? { dx, dy, score: best } : { dx: 0, dy: 0, score: best };
  }
  function dilate(a, w, h, r) {
    const t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let i = Math.max(0, x - r); i <= Math.min(w - 1, x + r); i++) m = Math.max(m, a[y * w + i]); t[y * w + x] = m; }
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { let m = 0; for (let j = Math.max(0, y - r); j <= Math.min(h - 1, y + r); j++) m = Math.max(m, t[j * w + x]); o[y * w + x] = m; }
    return o;
  }
  function blobs(mask, w, h, min) {
    const id = new Int32Array(w * h), out = [], st = [];
    for (let s = 0; s < w * h; s++) {
      if (!mask[s] || id[s]) continue;
      const px = []; id[s] = 1; st.push(s);
      while (st.length) { const k = st.pop(); px.push(k); const x = k % w; if (x && mask[k - 1] && !id[k - 1]) { id[k - 1] = 1; st.push(k - 1); } if (x < w - 1 && mask[k + 1] && !id[k + 1]) { id[k + 1] = 1; st.push(k + 1); } if (k >= w && mask[k - w] && !id[k - w]) { id[k - w] = 1; st.push(k - w); } if (k + w < w * h && mask[k + w] && !id[k + w]) { id[k + w] = 1; st.push(k + w); } }
      if (px.length < min) continue;
      let x0 = w, x1 = 0, y0 = h, y1 = 0, sx = 0; for (const k of px) { const x = k % w, y = (k / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x; }
      out.push({ px, x0, x1, y0, y1, cx: sx / px.length / w, area: px.length });
    }
    return out;
  }

  /* off, on: {width,height,data RGBA}. box: vehicle rear as fractions {x,y,w,h} of the image. */
  function check(off, on, box, cfg) {
    const C = Object.assign({}, CFG, cfg), W = C.W, H = Math.max(60, Math.round(W * (box.h * off.height) / (box.w * off.width))), N = W * H;
    const A = crop(off, box, W, H), B0 = crop(on, box, W, H), sh = align(A.v, B0.v, W, H, C.maxShift);
    const Bv = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = x + sh.dx, Y = y + sh.dy; Bv[y * W + x] = X >= 0 && X < W && Y >= 0 && Y < H ? B0.v[Y * W + X] : 0; }
    const mA = median(A.v), mB = median(Bv);

    // 1. Lamps: bright, red, small, and still there with the torch on.
    const tl = Math.max(C.lampMin, Math.min(0.95, C.lampOverMed * mA)), lm = new Uint8Array(N);
    for (let k = 0; k < N; k++) lm[k] = A.v[k] > tl ? 1 : 0;
    const lamps = blobs(lm, W, H, C.minPx).filter(b => {
      if (b.area > C.lampMaxArea * N) return false;
      // Redness inside the blob, and of its halo above and below. White tape between red
      // tape has red neighbours left and right only; a lamp glows red all round.
      const red = (x0, x1, y0, y1) => { let t = 0, n = 0; for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { const k = y * W + x, v = A.v[k]; if (v < 0.03 || Math.min(A.g[k], A.b[k]) > 0.9) continue; t += (A.r[k] - (A.g[k] + A.b[k]) / 2) / v; n++; } return n > 2 ? t / n : 0; };
      const up = red(b.x0, b.x1, b.y0 - 3, b.y0 - 1), dn = red(b.x0, b.x1, b.y1 + 1, b.y1 + 3), own = red(b.x0, b.x1, b.y0, b.y1);
      let lit = 0; for (const k of b.px) lit = Math.max(lit, Bv[k]);
      b.red = Math.max(own, (up + dn) / 2);
      // Under floodlights the halo is washed out; then accept a compact, clearly red blob (tape is a long strip).
      const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, compact = Math.max(bw, bh) < 2 * Math.min(bw, bh) && b.area > 0.55 * bw * bh;
      return b.red > C.lampRed && lit > 0.3 && (Math.min(up, dn) > 0.2 || (compact && own > 0.3));
    });

    // 2. Reflectors: bright only because of the torch.
    const g = Math.min(1, Math.max(0.2, mA > 1e-4 ? mB / mA : 1)), Ad = dilate(A.v, W, H, 3), rm = new Uint8Array(N);
    const gain = new Float32Array(N); for (let k = 0; k < N; k++) gain[k] = Math.max(0, Bv[k] - A.v[k]);
    const tr = Math.min(C.refCap, Math.max(C.refMin, C.refOverMed * median(gain)));
    for (let k = 0; k < N; k++) rm[k] = Bv[k] - Ad[k] * g > tr ? 1 : 0;
    const G = C.glare, inGlare = f => lamps.some(l => f.x0 >= l.x0 - G && f.x1 <= l.x1 + G && f.y0 >= l.y0 - G && f.y1 <= l.y1 + G);
    const refs = blobs(rm, W, H, C.minPx).filter(f => !inGlare(f)), cols = new Uint8Array(W);
    for (const b of refs) for (const k of b.px) cols[k % W] = 1;
    const at = (l, side) => l.some(b => side < 0 ? b.cx < C.side : b.cx > 1 - C.side);
    const colAt = (a, b) => { let n = 0; for (let x = Math.floor(a * W); x < b * W; x++) n += cols[x]; return n; };
    const r = {
      lampL: at(lamps, -1), lampR: at(lamps, 1), refL: colAt(0, C.side) >= 3, refR: colAt(1 - C.side, 1) >= 3,
      coverage: cols.reduce((a, b) => a + b, 0) / W, shift: sh, light: mA,
      lamps: lamps.map(rect), refs: refs.map(rect)
    };
    function rect(b) { return { x: box.x + b.x0 / W * box.w, y: box.y + b.y0 / H * box.h, w: (b.x1 - b.x0 + 1) / W * box.w, h: (b.y1 - b.y0 + 1) / H * box.h }; }
    r.fixes = []; if (!r.lampL) r.fixes.push('lampL'); if (!r.lampR) r.fixes.push('lampR'); if (!r.refL) r.fixes.push('refL'); if (!r.refR) r.fixes.push('refR');
    r.tooBright = mA > C.tooBright;   // cannot judge: the operator lowers the exposure and retakes
    r.pass = r.fixes.length === 0 && !r.tooBright;
    return r;
  }
  root.RaatPass = { check, CFG };
  if (typeof module !== 'undefined') module.exports = root.RaatPass;
})(typeof globalThis !== 'undefined' ? globalThis : this);
