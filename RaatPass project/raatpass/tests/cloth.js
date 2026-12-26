/* node tests/cloth.js   Does a plain red cloth pass as a reflector or a lamp? 120 simulated scenes, no lamps, no tape. */
const S = require('../scene.js'), D = require('../detector.js');
let n = 0, ref = 0, lamp = 0, pass = 0;
for (const a of [700000, 710000]) for (let i = 0; i < 60; i++) {
  const r = S.rng(a + i), u = (x, y) => x + (y - x) * r(), lg = (x, y) => Math.exp(u(Math.log(x), Math.log(y)));
  const o = { seed: a + i, cloth: 1, lampL: 0, lampR: 0, tapeL: 0, tapeR: 0, tapeMid: 0, housing: 0, dist: u(3, 6), torch: u(10, 35), ambient: lg(0.3, 30), shake: u(0, 14) };
  let ev = 0, s, q; do { s = S.make({ ...o, ev }); q = D.check(s.off, s.on, s.box); ev += 2; } while (q.tooBright && ev <= 4);
  n++; ref += q.refL || q.refR ? 1 : 0; lamp += q.lampL || q.lampR ? 1 : 0; pass += q.pass ? 1 : 0;
}
console.log({ scenes: n, clothTakenForReflector: ref, clothTakenForLamp: lamp, passed: pass });
