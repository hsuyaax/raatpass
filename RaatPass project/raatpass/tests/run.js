/* node tests/run.js [first seed] [count]   -> tests/out-<seed>.json
 * Scores the detector on simulated photo pairs. Tuning used seeds below 5000 only. */
const S = require('../scene.js'), D = require('../detector.js'), fs = require('fs'), path = require('path');
const first = +process.argv[2] || 10000, count = +process.argv[3] || 100, sweep = process.argv[4] === 'sweep';
const levels = [1, 10, 30, 100, 300, 1000, 3000, 10000], rows = [];
for (let i = 0; i < count; i++) {
  const seed = first + i, r = S.rng(seed), u = (a, b) => a + (b - a) * r(), lg = (a, b) => Math.exp(u(Math.log(a), Math.log(b))), p = q => (r() < q ? 1 : 0);
  const tl = p(0.6), tr = p(0.6), o = {
    seed, dist: u(3, 6), torch: u(10, 35), ambient: sweep ? levels[i % levels.length] : lg(0.3, 30), lampL: p(0.55), lampR: p(0.55), lampCd: lg(150, 3000),
    tapeL: tl, tapeR: tr, tapeMid: tl && tr ? p(0.8) : 0, ra: lg(0.05, 1), housing: r() < 0.4 ? 1 : r() < 0.6 ? 2 : 0,
    paint: p(0.4), other: p(0.4), shake: u(0, 14), body: [[0.05, 0.12, 0.3], [0.28, 0.05, 0.04], [0.05, 0.18, 0.08], [0.35, 0.22, 0.04], [0.2, 0.2, 0.2]][Math.floor(r() * 5)]
  };
  const j = () => (r() - 0.5) * 0.10, J = [j(), j()];
  const shoot = ev => { const s = S.make({ ...o, ev }), b = { x: s.box.x + J[0] * s.box.w, y: s.box.y + J[1] * s.box.h, w: s.box.w, h: s.box.h }; b.x = Math.min(1 - b.w, Math.max(0, b.x)); b.y = Math.min(1 - b.h, Math.max(0, b.y)); return [s, b, D.check(s.off, s.on, b)]; };
  let ev = 0, [s, b, q] = shoot(0); while (q.tooBright && ev < 4) { ev += 2; [s, b, q] = shoot(ev); } // as the app asks: darker, up to two retakes
  const pick = q => ({ lampL: q.lampL, lampR: q.lampR, refL: q.refL, refR: q.refR, pass: q.pass });
  rows.push({ seed, o, ev, refused: q.tooBright, truth: s.truth, pair: pick(q), single: pick(D.check(s.on, s.on, b)) });
}
fs.writeFileSync(path.join(__dirname, `out-${first}.json`), JSON.stringify(rows));
