{
  const $ = id => document.getElementById(id);
  const TXT = {
    lampL: ['Left tail lamp is not working. Change the bulb or fit a battery lamp.', 'बाईं पिछली लाइट बंद है। बल्ब बदलें या बैटरी लाइट लगाएँ।'],
    lampR: ['Right tail lamp is not working. Change the bulb or fit a battery lamp.', 'दाईं पिछली लाइट बंद है। बल्ब बदलें या बैटरी लाइट लगाएँ।'],
    refL: ['No reflector seen on the left. Clean it, or stick red reflective tape.', 'बाईं तरफ़ रिफ्लेक्टर नहीं दिखा। साफ़ करें या लाल रिफ्लेक्टिव टेप लगाएँ।'],
    refR: ['No reflector seen on the right. Clean it, or stick red reflective tape.', 'दाईं तरफ़ रिफ्लेक्टर नहीं दिखा। साफ़ करें या लाल रिफ्लेक्टिव टेप लगाएँ।']
  };
  const SAMPLES = [
    ['One dead lamp', { lampR: 0, seed: 12 }],
    ['No lamps, no reflectors, white paint only', { lampL: 0, lampR: 0, tapeL: 0, tapeR: 0, tapeMid: 0, housing: 0, paint: 1, seed: 14, body: [0.28, 0.05, 0.04] }],
    ['Red cloth only, no lamps or tape', { lampL: 0, lampR: 0, tapeL: 0, tapeR: 0, tapeMid: 0, housing: 0, cloth: 1, seed: 16 }],
    ['Same trolley after the fix', { lampCd: 300, seed: 14, housing: 0, paint: 1, body: [0.28, 0.05, 0.04] }],
    ['Lamps work, tape missing on the right', { tapeR: 0, tapeMid: 0, housing: 0, seed: 21, body: [0.05, 0.18, 0.08] }],
    ['Dirty tape under gate lighting', { ra: 0.12, ambient: 6, ev: 2, seed: 31, body: [0.35, 0.22, 0.04] }],
    ['Too much light to judge', { ambient: 900, seed: 41 }]
  ];
  let off = null, on = null, box = { x: 0.2, y: 0.35, w: 0.6, h: 0.4 }, res = null, mode = 'demo', stream = null, log = [];
  try { log = JSON.parse(localStorage.getItem('raatpass-log') || '[]'); } catch (e) { log = []; }
  const keep = () => { try { localStorage.setItem('raatpass-log', JSON.stringify(log)); } catch (e) { /* private mode */ } };

  function paint(c, img, marks) {
    c.width = img ? img.width : 640; c.height = img ? img.height : 480; const g = c.getContext('2d'); if (!img) { g.fillStyle = '#05060a'; g.fillRect(0, 0, c.width, c.height); return; }
    g.putImageData(img, 0, 0); const W = c.width, H = c.height, u = W / 640;
    g.lineWidth = 2 * u; g.strokeStyle = '#ffffff'; g.setLineDash([8 * u, 6 * u]); g.strokeRect(box.x * W, box.y * H, box.w * W, box.h * H); g.setLineDash([]);
    if (!marks || !res) return; g.lineWidth = 3 * u;
    const ring = (l, col) => { g.strokeStyle = col; l.forEach(b => { const p = 5 * u; g.strokeRect(b.x * W - p, b.y * H - p, b.w * W + 2 * p, b.h * H + 2 * p); }); };
    if (marks === 'lamps') ring(res.lamps, '#7fe0a8'); else ring(res.refs, '#ffd23f');
  }
  function show() {
    res = off && on ? RaatPass.check(off, on, box) : null;
    paint($('c-off'), off, 'lamps'); paint($('c-on'), on, 'refs');
    const a = $('ans'); a.className = 'ans' + (!res ? '' : res.tooBright ? '' : res.pass ? ' pass' : ' fix');
    $('big').innerHTML = !res ? (off || on ? 'Add the other photo' : 'Add two photos') : res.tooBright ? 'Too bright to judge<small lang="hi">रोशनी ज़्यादा है</small>' : res.pass ? 'Good to go<small lang="hi">जा सकते हैं</small>' : 'Fix first<small lang="hi">पहले ठीक करें</small>';
    const cell = v => `<span class="${v ? 'good' : 'bad'}">${v ? 'Yes' : 'No'}</span>`;
    $('parts').innerHTML = res && !res.tooBright ? `<span></span><b>Left</b><b>Right</b><span>Lamp works</span>${cell(res.lampL)}${cell(res.lampR)}<span>Reflector seen</span>${cell(res.refL)}${cell(res.refR)}` : '';
    $('fix').innerHTML = res && !res.tooBright ? res.fixes.map(f => `<li>${TXT[f][0]}<br><span class="dim" lang="hi">${TXT[f][1]}</span></li>`).join('') : '';
    $('note').textContent = res && res.tooBright ? 'Lower the camera brightness or shade the vehicle, then take both photos again.' : res && mode !== 'demo' && new Date().getHours() > 6 && new Date().getHours() < 18 ? 'It is daytime. In daylight a dead lamp can be misread as working. Check after sunset or inside a dark shed.' : '';
    $('say').hidden = !res || !('speechSynthesis' in window); $('save').hidden = !res || res.tooBright;
  }
  function demo() { const s = RaatScene.make(Object.assign({ W: 640, H: 480, dist: 3.3 }, SAMPLES[+$('pick').value][1])); off = new ImageData(s.off.data, s.off.width, s.off.height); on = new ImageData(s.on.data, s.on.width, s.on.height); box = s.box; show(); }
  function setMode(m) {
    mode = m; for (const k of ['demo', 'photo', 'live']) { $('s-' + k).hidden = k !== m; $('t-' + k).setAttribute('aria-pressed', k === m); }
    if (m !== 'live' && stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    if (m === 'demo') demo(); else { off = on = null; box = { x: 0.2, y: 0.35, w: 0.6, h: 0.4 }; show(); if (m === 'live') openCam(); }
  }

  // Two photos from the phone's own camera app or gallery
  async function load(file) { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const g = c.getContext('2d'); g.drawImage(b, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); }
  const file = which => async e => { const f = e.target.files[0]; if (!f) return; try { const i = await load(f); if (which === 'off') off = i; else on = i; show(); } catch (x) { $('note').textContent = 'That file could not be read as a photo.'; } };
  $('f-off').onchange = file('off'); $('f-on').onchange = file('on');

  // Live camera: the app switches the torch itself and darkens the exposure if the gate is floodlit
  async function openCam() {
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } } }); $('vid').srcObject = stream; await $('vid').play(); const c = track().getCapabilities ? track().getCapabilities() : {}; $('livemsg').textContent = c.torch ? 'Stand 3 to 6 m behind and hold still for one second.' : 'This browser cannot switch the torch. Use "Use two photos" instead.'; $('snap').disabled = !c.torch; }
    catch (e) { $('livemsg').textContent = 'The camera did not open. Use "Use two photos" instead.'; $('snap').disabled = true; }
  }
  const track = () => stream.getVideoTracks()[0], wait = ms => new Promise(r => setTimeout(r, ms));
  const set = o => track().applyConstraints({ advanced: [o] }).catch(() => {});
  function grab() { const v = $('vid'), c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const g = c.getContext('2d'); g.drawImage(v, 0, 0); return g.getImageData(0, 0, c.width, c.height); }
  $('snap').onclick = async () => {
    $('snap').disabled = true; const cap = track().getCapabilities(), ec = cap.exposureCompensation;
    for (const ev of ec ? [0, -2, -4] : [0]) {
      if (ec) await set({ exposureCompensation: Math.max(ec.min, ev) });
      await set({ torch: false }); await wait(500); off = grab(); await set({ torch: true }); await wait(450); on = grab(); await set({ torch: false }); show(); if (res && !res.tooBright) break;
    }
    $('snap').disabled = false; $('work').scrollIntoView({ block: 'start' });
  };

  // Drag a new box on either photo
  for (const id of ['c-off', 'c-on']) {
    const c = $(id); let s = null; const at = e => { const r = c.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]; };
    c.onpointerdown = e => { s = at(e); c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { if (!s) return; const p = at(e), w = Math.abs(p[0] - s[0]), h = Math.abs(p[1] - s[1]); if (w > 0.08 && h > 0.05) { box = { x: Math.min(p[0], s[0]), y: Math.min(p[1], s[1]), w, h }; const k = res; res = null; paint($('c-off'), off); paint($('c-on'), on); res = k; } };
    c.onpointerup = c.onpointercancel = () => { if (s) { s = null; show(); } };
  }

  $('say').onclick = () => { const t = res.tooBright ? 'रोशनी ज़्यादा है। दोबारा फ़ोटो लें।' : res.pass ? 'सब ठीक है। जा सकते हैं।' : 'पहले ठीक करें। ' + res.fixes.map(f => TXT[f][1]).join(' '); const u = new SpeechSynthesisUtterance(t); u.lang = 'hi-IN'; speechSynthesis.cancel(); speechSynthesis.speak(u); };

  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), NAME = { lampL: 'left lamp', lampR: 'right lamp', refL: 'left reflector', refR: 'right reflector' };
  function drawLog() {
    const n = log.length, held = log.filter(l => !l.pass).length, marked = log.filter(l => l.right !== undefined), ok = marked.filter(l => l.right).length;
    $('kpi').innerHTML = `<p><b>${n}</b>checks</p><p><b>${held}</b>held for a fix</p><p><b>${marked.length ? ok + ' of ' + marked.length : '0'}</b>confirmed right by a person</p>`;
    $('rows').innerHTML = log.map((l, i) => `<tr><td>${esc(l.t)}</td><td><input aria-label="Vehicle or token ${i + 1}" data-i="${i}" value="${esc(l.id)}" placeholder="Token" style="width:120px;min-height:44px;background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:4px 8px"></td><td>${l.demo ? 'Sample: ' : ''}${l.pass ? 'Good to go' : 'Fix first'}</td><td>${l.fixes.map(f => NAME[f]).join(', ') || 'Nothing'}</td><td>${l.right === undefined ? `<button data-r="1" data-i="${i}">Yes</button> <button data-r="0" data-i="${i}">No</button>` : l.right ? 'Yes' : 'No'}</td></tr>`).reverse().join('') || '<tr><td colspan="5" class="dim">Nothing saved yet. Save a check to start the log.</td></tr>';
  }
  $('save').onclick = () => { const d = new Date(), p = v => String(v).padStart(2, '0'); log.push({ t: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`, id: '', demo: mode === 'demo', pass: res.pass, fixes: res.fixes }); keep(); drawLog(); $('logmsg').textContent = 'Saved.'; };
  $('rows').onclick = e => { const b = e.target.closest('button'); if (!b) return; log[+b.dataset.i].right = b.dataset.r === '1'; keep(); drawLog(); };
  $('rows').onchange = e => { if (e.target.dataset.i) { log[+e.target.dataset.i].id = e.target.value; keep(); } };
  $('undo').onclick = () => { log.pop(); keep(); drawLog(); };
  $('copy').onclick = async () => { const q = s => '"' + String(s).replace(/"/g, '""') + '"', t = ['time,vehicle,sample,result,to_fix,confirmed_right'].concat(log.map(l => [l.t, l.id, l.demo ? 'yes' : 'no', l.pass ? 'good' : 'fix', l.fixes.join(' '), l.right === undefined ? '' : l.right ? 'yes' : 'no'].map(q).join(','))).join('\n'); try { await navigator.clipboard.writeText(t); $('logmsg').textContent = 'Copied. Paste it into a sheet.'; } catch (e) { $('logmsg').textContent = 'Copying was blocked by the browser.'; } };

  function why() {
    const v = +$('spd').value, m = v / 3.6, stop = m * 2.5 + m * m / (2 * 9.81 * 0.35), see = 50, max = 193;
    $('spdo').textContent = v + ' km/h'; $('whyt').textContent = stop > see ? `At ${v} km/h a rider needs ${Math.round(stop)} m to stop, and sees a dark trolley at about 50 m` : `At ${v} km/h a rider can just stop for a dark trolley seen at about 50 m`;
    $('bars').innerHTML = `<div class="bar"><span>Sees a dark trolley</span><i style="width:${see / max * 100}%">50 m</i></div><div class="bar"><span>Needs to stop</span><i class="s" style="width:${stop / max * 100}%">${Math.round(stop)} m</i></div>`;
  }
  $('spd').oninput = why;
  $('pick').innerHTML = SAMPLES.map((s, i) => `<option value="${i}">${s[0]}</option>`).join(''); $('pick').onchange = demo;
  for (const k of ['demo', 'photo', 'live']) $('t-' + k).onclick = () => setMode(k);
  let framed = true; try { framed = window.self !== window.top; } catch (e) { framed = true; }
  if (framed || !navigator.mediaDevices) $('t-live').hidden = true; // needs its own https page
  why(); drawLog(); demo();
}
