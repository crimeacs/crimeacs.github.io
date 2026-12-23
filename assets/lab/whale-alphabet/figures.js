// The t-SNE map in "whale alphabet": 9,000 clicks, 8 signed bytes each: 2D x,y, 3D x,y,z, region, letter, dense group (not shown).
(() => {
  const box = document.getElementById('click-map'); if (!box) return;
  const cv = box.querySelector('canvas'), g = cv.getContext('2d'), key = box.querySelector('.map-key'), tip = box.querySelector('.map-tip');
  const REG = [['Atlantic', '#257de0'], ['Pacific', '#f47230'], ['Caribbean', '#00b894']];
  const LET = [['A, low', '#b9d6f7'], ['O', '#8bbcf1'], ['U', '#5da0ea'], ['E', '#257de0'], ['I', '#1a5bab'], ['Y, high', '#103a70']];
  const SETS = { region: [REG, 5], letter: [LET, 6] };
  let P, N = 0, dim = 2, by = 'region', ry = .5, rx = .35, S = [], drag = null, W = 0, H = 0;
  function draw() {
    if (!P) return;
    const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; g.setTransform(r, 0, 0, r, 0, 0);
    const [names, col] = SETS[by], c = Math.cos(ry), s = Math.sin(ry), d = Math.cos(rx), e = Math.sin(rx), k = Math.min(W, H) / 2.15 / 127; S = [];
    for (let i = 0; i < N; i++) {
      const o = i * 8; let x = P[o], y = P[o + 1], z = 0;
      if (dim === 3) { const a = P[o + 2], b = P[o + 3], f = P[o + 4], u = a * c + f * s, v = -a * s + f * c; x = u; y = b * d - v * e; z = b * e + v * d; }
      S.push([W / 2 + x * k * (dim === 2 ? Math.min(1.35, W / H) : 1), H / 2 - y * k, z, i]);
    }
    if (dim === 3) S.sort((a, b) => a[2] - b[2]);
    for (const [x, y, z, i] of S) { g.globalAlpha = dim === 3 ? .45 + .5 * (z + 180) / 360 : .72; g.fillStyle = names[P[i * 8 + col]][1]; g.beginPath(); g.arc(x, y, dim === 3 ? 1.5 + (z + 180) / 260 : 1.9, 0, 7); g.fill(); }
    key.innerHTML = names.map(([n, h]) => `<span><i style="background:${h}"></i>${n}</span>`).join('');
  }
  box.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.dim) dim = +b.dataset.dim; else by = b.dataset.by;
    box.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q.dataset.dim ? +q.dataset.dim === dim : q.dataset.by === by));
    cv.style.touchAction = dim === 3 ? 'pan-y' : 'auto'; cv.style.cursor = dim === 3 ? 'grab' : 'default'; tip.hidden = true; draw();
  }));
  cv.addEventListener('pointerdown', e => { if (dim === 3) { drag = [e.clientX, e.clientY, ry, rx]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointerup', () => drag = null); cv.addEventListener('pointercancel', () => drag = null);
  cv.addEventListener('pointerleave', () => tip.hidden = true);
  cv.addEventListener('pointermove', e => {
    if (drag) { ry = drag[2] + (e.clientX - drag[0]) / 150; rx = Math.max(-1.5, Math.min(1.5, drag[3] + (e.clientY - drag[1]) / 150)); tip.hidden = true; requestAnimationFrame(draw); return; }
    const q = cv.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top; let m = 100, hit = null;
    for (const p of S) { const v = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (v < m) { m = v; hit = p; } }
    tip.hidden = !hit; if (hit) { const o = hit[3] * 8; tip.textContent = `${REG[P[o + 5]][0]}, letter ${'AOUEIY'[P[o + 6]]}`; tip.style.left = Math.min(W - 130, hit[0] + 10) + 'px'; tip.style.top = Math.max(0, hit[1] - 32) + 'px'; }
  });
  fetch('/assets/lab/whale-alphabet/points.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => { P = new Int8Array(b); N = P.length / 8; draw(); new ResizeObserver(draw).observe(cv); }).catch(() => { key.textContent = 'The map could not load.'; });
})();

// Playable call waveform + live playhead on #fig-find
(() => {
  const fig = document.getElementById('fig-find'); if (!fig) return;
  const svg = fig.querySelector('svg'); if (!svg) return;
  const NS = 'http://www.w3.org/2000/svg';
  const bar = document.createElement('div');
  bar.className = 'wf-playbar';
  const btn = document.createElement('button');
  btn.type = 'button'; btn.textContent = '▶ Listen to this call';
  const slow = document.createElement('button');
  slow.type = 'button'; slow.textContent = '0.5× speed'; slow.setAttribute('aria-pressed', 'false');
  bar.append(btn, slow);
  fig.insertBefore(bar, fig.firstChild);

  const head = document.createElementNS(NS, 'line');
  head.setAttribute('x1', '8'); head.setAttribute('x2', '8');
  head.setAttribute('y1', '26'); head.setAttribute('y2', '244');
  head.setAttribute('stroke', '#f47230'); head.setAttribute('stroke-width', '2');
  head.setAttribute('opacity', '0');
  svg.appendChild(head);

  const tris = [...svg.querySelectorAll('path[fill="#171b23"]')];
  const triX = tris.map(p => parseFloat((p.getAttribute('d') || '').slice(1)) || 0);
  const audio = new Audio('/assets/lab/whale-alphabet/call.wav');
  audio.preload = 'auto';
  let raf = 0, rate = 1;

  function reset() {
    cancelAnimationFrame(raf);
    btn.textContent = '▶ Listen to this call';
    btn.setAttribute('aria-pressed', 'false');
    head.setAttribute('opacity', '0');
    tris.forEach(p => p.setAttribute('fill', '#171b23'));
  }
  function tick() {
    const dur = audio.duration || 1.2;
    const f = Math.min(1, Math.max(0, audio.currentTime / dur));
    const x = 8 + f * 644;
    head.setAttribute('x1', x.toFixed(1)); head.setAttribute('x2', x.toFixed(1));
    head.setAttribute('opacity', '0.95');
    tris.forEach((p, i) => p.setAttribute('fill', Math.abs(x - triX[i]) < 22 ? '#f47230' : '#171b23'));
    if (!audio.paused && !audio.ended) raf = requestAnimationFrame(tick);
  }
  function startAt(t = 0) {
    audio.pause();
    audio.playbackRate = rate;
    audio.currentTime = t;
    audio.play().then(() => {
      btn.textContent = '■ Stop';
      btn.setAttribute('aria-pressed', 'true');
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
    }).catch(() => {});
  }
  btn.addEventListener('click', () => {
    if (!audio.paused && !audio.ended) { audio.pause(); audio.currentTime = 0; reset(); }
    else startAt(0);
  });
  slow.addEventListener('click', () => {
    rate = rate === 1 ? 0.5 : 1;
    slow.setAttribute('aria-pressed', String(rate !== 1));
    audio.playbackRate = rate;
  });
  audio.addEventListener('ended', reset);
  svg.style.cursor = 'pointer';
  svg.addEventListener('click', e => {
    const r = svg.getBoundingClientRect();
    const frac = Math.min(1, Math.max(0, ((e.clientX - r.left) / r.width * 660 - 8) / 644));
    startAt(frac * (audio.duration || 1.2));
  });
})();

// Playable A-O-U-E-I-Y sound strip with 36 overlaid real click curves per letter
(() => {
  const host = document.getElementById('letter-strip'); if (!host) return;
  const grid = host.querySelector('.ls-grid'); if (!grid) return;
  const COLS = ['#d95a2b', '#c78a14', '#1d9a54', '#128fa0', '#257de0', '#7b4fd4'];
  let curAudio = null, curBtn = null;
  fetch('/assets/lab/whale-alphabet/letters_strip.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(D => {
    D.letters.forEach((ch, idx) => {
      const col = COLS[idx], smps = D.samples[idx] || [], mean = D.curves[idx] || [];
      const btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'ls-card'; btn.setAttribute('aria-pressed', 'false');
      const W = 120, H = 74, pad = 6;
      const pts = arr => arr.map((v, j) => `${(pad + j / (arr.length - 1) * (W - 2 * pad)).toFixed(1)},${(H - pad - v * (H - 2 * pad)).toFixed(1)}`).join(' ');
      const traces = smps.map(s => `<polyline points="${pts(s)}" fill="none" stroke="${col}" stroke-width="1" opacity="0.16"/>`).join('');
      const avg = `<polyline points="${pts(mean)}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round"/>`;
      btn.innerHTML = `<span class="ls-head"><span style="color:${col}">${ch}</span><span class="ls-play">▶</span></span>`
        + `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" stroke="#d9dee7" stroke-width="1"/>${traces}${avg}</svg>`;
      btn.addEventListener('click', () => {
        if (curAudio) { curAudio.pause(); curAudio = null; }
        if (curBtn) { curBtn.setAttribute('aria-pressed', 'false'); curBtn.querySelector('.ls-play').textContent = '▶'; }
        const a = new Audio(`/assets/lab/whale-alphabet/letter_${ch}.wav`);
        curAudio = a; curBtn = btn;
        btn.setAttribute('aria-pressed', 'true'); btn.querySelector('.ls-play').textContent = '■';
        a.play().catch(() => {});
        a.addEventListener('ended', () => {
          btn.setAttribute('aria-pressed', 'false'); btn.querySelector('.ls-play').textContent = '▶';
          if (curBtn === btn) { curBtn = null; curAudio = null; }
        });
      });
      grid.appendChild(btn);
    });
  }).catch(() => {});
})();

// Interactive click fingerprint explainer (#fp-lab): drag slice or pick preset, live 23-band DFT from real 48 kHz wave
(() => {
  const host = document.getElementById('fp-lab'); if (!host) return;
  const cv = host.querySelector('canvas'), g = cv.getContext('2d'), meta = host.querySelector('.fp-meta');
  const PRESETS = { '3': [-1.0, 2.0], '2': [-0.7, 1.3], '5': [-1.0, 4.0], 'echo': [2.2, 4.4], '10': [-1.0, 9.0] };
  let D = null, aMs = -1.0, bMs = 2.0, refSpec = null, drag = null;

  function computeSpec(x, sr, t0, t1) {
    const i0 = Math.max(0, Math.round((t0 - D.t0_ms) / 1000 * sr));
    const i1 = Math.min(x.length, Math.round((t1 - D.t0_ms) / 1000 * sr));
    const n = Math.max(8, i1 - i0);
    const w = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const hann = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / Math.max(1, n - 1));
      w[i] = x[i0 + i] * hann;
    }
    const raw = D.freqs.map(f => {
      const omega = 2 * Math.PI * f / sr;
      let re = 0, im = 0;
      for (let i = 0; i < n; i++) { const ang = omega * i; re += w[i] * Math.cos(ang); im -= w[i] * Math.sin(ang); }
      return 20 * Math.log10(Math.hypot(re, im) / n + 1e-6);
    });
    const lo = Math.min(...raw), hi = Math.max(...raw);
    return raw.map(v => (v - lo) / Math.max(hi - lo, 1e-6));
  }

  function corr(u, v) {
    const mu = u.reduce((a, b) => a + b, 0) / u.length, mv = v.reduce((a, b) => a + b, 0) / v.length;
    let num = 0, du = 0, dv = 0;
    for (let i = 0; i < u.length; i++) { const a = u[i] - mu, b = v[i] - mv; num += a * b; du += a * a; dv += b * b; }
    return num / Math.max(Math.sqrt(du * dv), 1e-9);
  }

  function draw() {
    if (!D) return;
    const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const padL = 18, padR = 18, x0 = padL, x1 = W - padR;
    const msToX = m => x0 + (m - D.t0_ms) / (D.t1_ms - D.t0_ms) * (x1 - x0);
    const topY0 = 26, topY1 = H * 0.44, midY = (topY0 + topY1) / 2;
    const botY0 = H * 0.62, botY1 = H - 34;

    // 1. Top waveform panel
    const sx0 = msToX(aMs), sx1 = msToX(bMs);
    g.fillStyle = 'rgba(37,125,224,0.12)';
    g.fillRect(sx0, topY0, sx1 - sx0, topY1 - topY0);
    g.save(); g.strokeStyle = '#257de0'; g.lineWidth = 1.2; g.setLineDash([4, 3]);
    g.beginPath(); g.moveTo(sx0, topY0); g.lineTo(sx0, topY1); g.moveTo(sx1, topY0); g.lineTo(sx1, topY1); g.stroke(); g.restore();

    // Label above shaded slice
    g.fillStyle = '#257de0'; g.font = '600 12px -apple-system,BlinkMacSystemFont,sans-serif'; g.textAlign = 'center';
    g.fillText(`${(bMs - aMs).toFixed(1)} ms slice`, Math.min(x1 - 45, Math.max(x0 + 45, (sx0 + sx1) / 2)), topY0 - 8);

    // Waveform
    g.strokeStyle = '#171b23'; g.lineWidth = 1.4; g.lineJoin = 'round'; g.beginPath();
    for (let i = 0; i < D.x.length; i++) {
      const m = D.t0_ms + i / D.sr * 1000, px = msToX(m), py = midY - D.x[i] * (topY1 - topY0) * 0.44;
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.stroke();

    // Echo marker
    const ex = msToX(D.echo_ms);
    g.fillStyle = '#f47230'; g.beginPath(); g.arc(ex, midY - 24, 3.5, 0, 7); g.fill();
    g.fillStyle = '#535c6a'; g.font = '400 12px -apple-system,BlinkMacSystemFont,sans-serif'; g.textAlign = 'left';
    g.fillText(`echo (+${D.echo_ms.toFixed(1)} ms)`, ex + 7, topY0 + 14);

    // Time axis
    g.strokeStyle = '#d9dee7'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, topY1 + 4); g.lineTo(x1, topY1 + 4); g.stroke();
    g.fillStyle = '#535c6a'; g.textAlign = 'center'; g.font = '400 11.5px -apple-system,BlinkMacSystemFont,sans-serif';
    for (let m = -2; m <= 10; m += 2) {
      const px = msToX(m);
      g.beginPath(); g.moveTo(px, topY1 + 4); g.lineTo(px, topY1 + 9); g.stroke();
      g.fillText(m === 0 ? '0 ms' : (m < 0 ? `−${-m}` : `+${m}`), px, topY1 + 21);
    }

    // Funnel connecting slice -> fingerprint
    g.fillStyle = 'rgba(37,125,224,0.055)';
    g.beginPath(); g.moveTo(sx0, topY1); g.lineTo(sx1, topY1); g.lineTo(x1, botY0); g.lineTo(x0, botY0); g.closePath(); g.fill();

    // 2. Bottom live 23-band pitch fingerprint
    const spec = computeSpec(D.x, D.sr, aMs, bMs);
    const fx = i => x0 + 8 + i / (spec.length - 1) * (x1 - x0 - 16);
    const fy = v => botY1 - v * (botY1 - botY0);

    // Subtle title
    g.fillStyle = '#171b23'; g.font = '600 12.5px -apple-system,BlinkMacSystemFont,sans-serif'; g.textAlign = 'left';
    g.fillText('Live pitch fingerprint (loudness removed)', x0, botY0 - 8);

    // Horizontal grid
    g.save(); g.strokeStyle = '#e6ebf2'; g.setLineDash([2, 3]);
    for (const f of [0.33, 0.66, 1.0]) { g.beginPath(); g.moveTo(x0 + 8, fy(f)); g.lineTo(x1 - 8, fy(f)); g.stroke(); }
    g.restore();

    // Ghost reference (clean 3 ms fingerprint) when different
    const sameRef = Math.abs(aMs + 1.0) < 0.05 && Math.abs(bMs - 2.0) < 0.05;
    if (refSpec && !sameRef) {
      g.save(); g.strokeStyle = '#9aa5b4'; g.lineWidth = 1.6; g.setLineDash([4, 3]); g.beginPath();
      refSpec.forEach((v, i) => i ? g.lineTo(fx(i), fy(v)) : g.moveTo(fx(i), fy(v)));
      g.stroke(); g.restore();
    }

    // Shaded area + 23 stems + live curve
    const c = corr(spec, refSpec || spec);
    const mainCol = sameRef ? '#257de0' : (c > 0.85 ? '#257de0' : '#f47230');
    g.fillStyle = mainCol === '#257de0' ? 'rgba(37,125,224,0.14)' : 'rgba(244,114,48,0.14)';
    g.beginPath(); g.moveTo(fx(0), botY1);
    spec.forEach((v, i) => g.lineTo(fx(i), fy(v)));
    g.lineTo(fx(spec.length - 1), botY1); g.closePath(); g.fill();

    g.strokeStyle = mainCol; g.globalAlpha = 0.35; g.lineWidth = 1.2;
    spec.forEach((v, i) => { g.beginPath(); g.moveTo(fx(i), botY1); g.lineTo(fx(i), fy(v)); g.stroke(); });
    g.globalAlpha = 1;
    g.strokeStyle = mainCol; g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath();
    spec.forEach((v, i) => i ? g.lineTo(fx(i), fy(v)) : g.moveTo(fx(i), fy(v)));
    g.stroke();
    spec.forEach((v, i) => { g.fillStyle = mainCol; g.beginPath(); g.arc(fx(i), fy(v), 2.5, 0, 7); g.fill(); });

    // Log-frequency axis ticks
    g.strokeStyle = '#535c6a'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 8, botY1); g.lineTo(x1 - 8, botY1); g.stroke();
    const l0 = Math.log(D.freqs[0]), l1 = Math.log(D.freqs[D.freqs.length - 1]);
    g.fillStyle = '#535c6a'; g.textAlign = 'center'; g.font = '400 11.5px -apple-system,BlinkMacSystemFont,sans-serif';
    for (const [khz, lbl] of [[0.5, '0.5 kHz · low'], [1, '1 kHz'], [2, '2 kHz · mid'], [4, '4 kHz'], [7, '7 kHz · high']]) {
      const px = x0 + 8 + (Math.log(khz * 1000) - l0) / (l1 - l0) * (x1 - x0 - 16);
      g.beginPath(); g.moveTo(px, botY1); g.lineTo(px, botY1 + 4); g.stroke();
      g.fillText(lbl, Math.min(x1 - 36, Math.max(x0 + 36, px)), botY1 + 18);
    }

    const pkIdx = spec.indexOf(Math.max(...spec));
    const pkKhz = (D.freqs[pkIdx] / 1000).toFixed(1);
    const matchPct = Math.round(Math.max(0, c) * 100);
    meta.innerHTML = `<span>Slice: <strong>${aMs.toFixed(1)} to ${bMs.toFixed(1)} ms</strong></span>`
      + `<span>Strongest pitch: <strong>${pkKhz} kHz</strong></span>`
      + `<span>Similarity to clean 3 ms fingerprint: <strong>${matchPct}%</strong>${sameRef ? '' : ' (dashed = clean 3 ms)'}</span>`;
  }

  host.querySelectorAll('button[data-p]').forEach(b => b.addEventListener('click', () => {
    const [a, z] = PRESETS[b.dataset.p]; aMs = a; bMs = z;
    host.querySelectorAll('button[data-p]').forEach(q => q.setAttribute('aria-pressed', String(q === b)));
    draw();
  }));
  cv.addEventListener('pointerdown', e => {
    if (!D) return;
    const r = cv.getBoundingClientRect();
    const xToMs = px => D.t0_ms + (px - 18) / Math.max(1, r.width - 36) * (D.t1_ms - D.t0_ms);
    const m = xToMs(e.clientX - r.left), w = bMs - aMs;
    drag = { startM: m, a0: aMs, b0: bMs, w };
    if (m < aMs || m > bMs) { aMs = Math.max(D.t0_ms, Math.min(D.t1_ms - w, m - w / 2)); bMs = aMs + w; drag.a0 = aMs; drag.b0 = bMs; }
    host.querySelectorAll('button[data-p]').forEach(q => q.setAttribute('aria-pressed', 'false'));
    cv.setPointerCapture(e.pointerId); draw();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || !D) return;
    const r = cv.getBoundingClientRect();
    const m = D.t0_ms + (e.clientX - r.left - 18) / Math.max(1, r.width - 36) * (D.t1_ms - D.t0_ms);
    const dm = m - drag.startM;
    aMs = Math.max(D.t0_ms, Math.min(D.t1_ms - drag.w, drag.a0 + dm));
    bMs = aMs + drag.w; draw();
  });
  cv.addEventListener('pointerup', () => drag = null);
  cv.addEventListener('pointercancel', () => drag = null);

  fetch('/assets/lab/whale-alphabet/click_window.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => {
    D = j; refSpec = computeSpec(D.x, D.sr, -1.0, 2.0); draw(); new ResizeObserver(draw).observe(cv);
  }).catch(() => { meta.textContent = 'Interactive fingerprint could not load.'; });
})();

// "Add the rhythm" (#fig-rhythm): the real call plays while a counter runs through each gap and the mark settles
(() => {
  const fig = document.getElementById('fig-rhythm'), svg = fig && fig.querySelector('svg'); if (!svg || !window.AudioContext) return;
  const AT = [.1732, .4399, .7092, .8876, 1.0315], END = 1.2, SLOW = 8, HOT = '#f47230'; // click times in call.wav, seconds
  const GAP = [267, 269, 178, 144], MARKS = [[75, 'b'], [160, 's'], [290, 'm'], [Infinity, 'l']], markOf = ms => MARKS.find(m => ms <= m[0])[1];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (n, a, before) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); svg.insertBefore(e, before || null); return e; };
  const texts = [...svg.querySelectorAll('text')], dots = [...svg.querySelectorAll('circle')], lines = [...svg.querySelectorAll('line')];
  const words = texts.filter(t => (t.getAttribute('font-family') || '').includes('mono')), gaps = texts.filter(t => /^\d+ ms$/.test(t.textContent));
  if (dots.length !== 5 || words.length !== 5 || lines.length !== 4 || gaps.length !== 4) return;
  const FULL = words.map(w => w.textContent), num = (e, k) => +e.getAttribute(k);
  const rings = dots.map(d => el('circle', { cx: num(d, 'cx'), cy: 60, r: 20, fill: 'none', stroke: HOT, 'stroke-width': 3, opacity: 0 }, dots[0]));
  const runs = lines.map(l => el('line', { x1: num(l, 'x1'), x2: num(l, 'x1'), y1: 60, y2: 60, stroke: HOT, 'stroke-width': 4, 'stroke-linecap': 'round', opacity: 0 }));
  words.forEach((w, i) => { w.innerHTML = `<tspan>${FULL[i][0]}</tspan><tspan>${FULL[i][1]}</tspan>`; });

  const bar = document.createElement('div'), mk = t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-pressed', 'false'); bar.append(b); return b; };
  bar.className = 'wf-playbar'; const NAMES = ['▶ Play the call', '▶ Play it slowly'], btns = NAMES.map(mk); fig.prepend(bar);
  const cap = fig.querySelector('figcaption'), note = document.createElement('span');
  note.textContent = ' Press a circle to hear that click. Playing slowly stretches the gaps eight times; the clicks keep their sound.'; cap.append(note);

  let ctx = null, buf = null, load = null, raf = 0, live = [], run = 0;
  const ready = () => {
    ctx = ctx || new AudioContext(); if (ctx.state !== 'running') ctx.resume();
    return load = load || fetch('/assets/lab/whale-alphabet/call.wav').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).then(b => { buf = b; }).catch(e => { load = null; throw e; });
  };
  const sound = (when, from, len, fade) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; s.connect(g).connect(ctx.destination);
    if (fade) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(1, when + .003); g.gain.setValueAtTime(1, when + len - .03); g.gain.linearRampToValueAtTime(0, when + len); }
    s.start(when, from, len); live.push(s);
  };
  const click = (i, when) => sound(when - .012, AT[i] - .012, .13, true); // shorter than the shortest gap, so only one click

  // t: seconds of the original call. ago: real seconds since a click, so the pulse looks the same at both speeds
  function frame(t, speed) {
    dots.forEach((d, i) => {
      const on = t >= AT[i], ago = (t - AT[i]) * speed, p = on ? Math.min(1, ago / .5) : 1;
      d.setAttribute('opacity', on ? 1 : .25);
      d.setAttribute('r', on && !calm ? 20 + 5 * Math.max(0, 1 - ago / .22) : 20);
      rings[i].setAttribute('opacity', (1 - p) * .9); rings[i].setAttribute('r', calm ? 24 : 20 + 16 * p);
      const [a, b] = words[i].children, last = i === 4, ms = Math.max(0, (t - AT[i]) * 1000), set = last ? t >= END - .01 : t >= AT[i + 1];
      a.setAttribute('opacity', on ? 1 : 0); b.setAttribute('opacity', on && (set || !last) ? 1 : 0);
      if (!last) b.textContent = set ? FULL[i][1] : markOf(ms);
      b.setAttribute('fill', set ? '#171b23' : HOT);
      if (last) return;
      const f = Math.min(1, ms / GAP[i]), x1 = num(lines[i], 'x1'), x2 = num(lines[i], 'x2');
      runs[i].setAttribute('opacity', on ? (set ? .35 : 1) : 0); runs[i].setAttribute('x2', x1 + (x2 - x1) * (set ? 1 : f));
      gaps[i].textContent = `${set ? GAP[i] : Math.min(GAP[i], Math.round(ms))} ms`; gaps[i].setAttribute('opacity', on ? 1 : 0);
      gaps[i].setAttribute('fill', on && !set ? HOT : '#535c6a');
    });
  }
  function rest() {
    run++; cancelAnimationFrame(raf); live.forEach(s => { try { s.stop(); } catch {} }); live = [];
    frame(99, 1); runs.forEach(r => r.setAttribute('opacity', 0));
    btns.forEach((b, i) => { b.textContent = NAMES[i]; b.setAttribute('aria-pressed', 'false'); });
  }
  async function play(k) {
    const was = btns[k].getAttribute('aria-pressed') === 'true'; rest(); if (was) return;
    const id = run, speed = k ? SLOW : 1, lead = k ? AT[0] - .06 : 0; // slow mode skips most of the silence before the first click
    btns[k].setAttribute('aria-pressed', 'true'); btns[k].textContent = '■ Stop';
    try { await ready(); } catch { if (id === run) { rest(); btns[k].textContent = 'The sound could not load. Try again'; } return; }
    if (id !== run) return;
    const t0 = ctx.currentTime + .08, lag = ctx.outputLatency || ctx.baseLatency || 0;
    if (k) AT.forEach((a, i) => click(i, t0 + (a - lead) * speed)); else sound(t0, 0, buf.duration);
    const tick = () => {
      if (id !== run) return;
      const t = lead + Math.max(0, ctx.currentTime - lag - t0) / speed; fig.dataset.t = t.toFixed(3); frame(t, speed);
      if (t < END + .5 / speed) raf = requestAnimationFrame(tick); else rest();
    };
    frame(0, speed); tick();
  }
  btns.forEach((b, k) => b.addEventListener('click', () => play(k)));
  dots.forEach((d, i) => [d, texts.find(t => t.getAttribute('x') === d.getAttribute('cx') && num(t, 'y') < 80)].forEach(e => {
    e.style.cursor = 'pointer';
    e.addEventListener('click', async () => {
      rest(); const id = run; try { await ready(); } catch { return; } if (id !== run) return;
      const t0 = ctx.currentTime + .03; click(i, t0);
      const tick = () => { if (id !== run) return; const p = Math.min(1, Math.max(0, ctx.currentTime - t0) / .5); rings[i].setAttribute('opacity', (1 - p) * .9); rings[i].setAttribute('r', calm ? 24 : 20 + 16 * p); if (p < 1) raf = requestAnimationFrame(tick); };
      tick();
    });
  }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) rest(); });
  rest();
})();
