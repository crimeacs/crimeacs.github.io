(() => {
  const $ = (id) => document.getElementById(id), P = '/assets/journal/harvard-shorthand/';
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;

  // 1. The vote, sign by sign: [word, left, right] in pixels of the scan; u = least certain
  const L1 = [['but',507,552],['it',589,649],['was',681,721],['voted',768,865],['that',900,955],['though',968,1013],['we',1050,1129],['had',1142,1180],['thus',1206,1268,1],['given',1317,1412],['our',1454,1491],['word:',1512,1657],['yet',1711,1825],['that',1847,1897],['there',1921,1974,1],['should',2019,2144],['be',2188,2272],['no',2308,2382],['record',2410,2485]];
  const L2 = [['made',45,82],['in',114,132],['the',150,192],['book',220,318],['of',369,401],['that',441,493],['affair,',529,671],['lest',724,825],['it',873,941],['be',966,1042],['[a] bad',1048,1139],['precedent',1160,1255],['for',1311,1371],['the',1391,1419],['future.',1465,1549]];
  const R = $('fig-read');
  if (R) {
    const words = [...L1.map(w => ({ t: w[0], a: w[1] - 480, b: w[2] - 480, u: w[3], i: 0 })), ...L2.map(w => ({ t: w[0], a: w[1], b: w[2], i: 1 }))];
    const src = [['vote1.jpg', 132], ['vote2.jpg', 119]], img = R.querySelector('img'), tr = R.querySelector('.tr'), hl = R.querySelector('i'), win = R.querySelector('.win'), now = R.querySelector('.now'), sen = R.querySelector('.sen'), rg = R.querySelector('input'), go = R.querySelector('.go');
    src.forEach(s => { new Image().src = P + s[0]; });
    rg.max = words.length - 1;
    const sp = words.map(w => { const s = document.createElement('span'); s.textContent = w.t; if (w.u) s.className = 'un'; sen.append(s, ' '); return s; });
    let line = -1, timer = 0;
    const show = (k) => {
      const w = words[k], z = win.clientHeight / src[w.i][1];
      if (line !== w.i) { line = w.i; tr.style.transition = 'none'; img.src = P + src[w.i][0]; } else tr.style.transition = '';
      tr.style.transform = `translateX(${win.clientWidth / 2 - (w.a + w.b) / 2 * z}px)`;
      hl.style.left = (w.a - 9) * z + 'px'; hl.style.width = (w.b - w.a + 18) * z + 'px';
      now.textContent = w.t.replace(/[:.,]/g, '');
      sp.forEach((s, j) => { s.classList.toggle('on', j <= k); s.setAttribute('aria-hidden', j > k); s.classList.toggle('hot', j === k); });
      rg.value = k; rg.setAttribute('aria-valuetext', w.t);
    };
    const stop = () => { clearTimeout(timer); timer = 0; go.textContent = +rg.value >= words.length - 1 ? 'Read it again' : 'Read it to me'; };
    const step = () => { const k = +rg.value; if (k >= words.length - 1) return stop(); show(k + 1); timer = setTimeout(step, k + 1 === 18 ? 1300 : 420); };
    go.addEventListener('click', () => { if (timer) return stop(); if (+rg.value >= words.length - 1) show(0); go.textContent = 'Pause'; timer = setTimeout(step, 420); });
    rg.addEventListener('input', () => { if (timer) stop(); show(+rg.value); });
    addEventListener('resize', () => show(+rg.value));
    show(0);
  }

  // 2. Dinner by rank, then seven places down
  const C = $('fig-class');
  if (C) {
    const ol = C.querySelector('ol'), go = C.querySelector('button'), out = C.querySelector('output'), names = ['Ben Marston', 'Sever', 'Cotton', 'Tufts', 'Paine', 'Green', 'Brooks', 'Tidmarsh', 'Richardson'];
    const li = names.map((n, i) => { const e = document.createElement('li'); e.innerHTML = '<em></em><span></span><u aria-hidden="true">🥧</u>'; e.children[1].textContent = n; if (!i) e.className = 'ben'; ol.append(e); return e; });
    const wait = (ms) => new Promise(r => setTimeout(r, still ? 0 : ms));
    let pos = 0, busy = 0, stage = 0;
    const at = (i) => i ? (i <= pos ? i - 1 : i) : pos;
    const draw = () => li.forEach((e, i) => { e.style.top = at(i) * 2.8 + 'rem'; e.children[0].textContent = at(i) + 5; e.children[2].style.fontSize = 2.1 - at(i) * .17 + 'rem'; });
    const serve = async () => { for (let k = 0; k < li.length; k++) { li[li.findIndex((e, i) => at(i) === k)].classList.add('fed'); await wait(260); } };
    const clear = () => li.forEach(e => e.classList.remove('fed'));
    draw();
    go.addEventListener('click', async () => {
      if (busy) return; busy = 1; out.textContent = '';
      if (stage === 0) { await serve(); out.textContent = 'Only four classmates eat before Ben.'; go.textContent = 'Now punish Ben'; stage = 1; }
      else if (stage === 1) { clear(); await wait(300); while (pos < 7) { pos++; draw(); await wait(300); } await wait(500); await serve(); out.textContent = 'Now Ben waits for eleven. And everyone can see why.'; go.textContent = 'Give it back'; stage = 2; }
      else { clear(); pos = 0; draw(); go.textContent = 'Serve dinner'; stage = 0; }
      busy = 0;
    });
  }

  // 3. Read two words
  const T = $('fig-two');
  if (T) {
    const q = T.querySelector('.q'), bt = T.querySelector('.bt'), out = T.querySelector('output');
    const S = [
      ['A flat line is N. The dot sits low on the right, which means O. The first word is …', ['In', 'No', 'Us'], 'No', 'Look at the dot again: N first, then O.'],
      ['Next come R and C. The C sits high on the right, which means E. So R, E, C is …', ['Rock', 'Rice', 'Record'], 'Record', 'That needs another vowel. High on the right is E.'],
    ];
    const ask = (k) => {
      bt.textContent = '';
      if (k === S.length) { q.textContent = '“No record”'; out.textContent = 'You’ve just read a president’s shorthand. But he wrote only R, E, C. The rest is a guess, and that is why we want a human expert.'; return; }
      q.textContent = S[k][0];
      S[k][1].forEach(w => { const b = document.createElement('button'); b.type = 'button'; b.className = 'alt'; b.textContent = w; b.addEventListener('click', () => { if (w === S[k][2]) { out.textContent = ''; ask(k + 1); } else out.textContent = S[k][3]; }); bt.append(b); });
    };
    ask(0);
  }

  // 4. Your name in Metcalfe's alphabet (Short-Writing, page 8). Each sign is drawn in a 100 x 100 box.
  const G = {
    a: 'M22 96 L46 18 L74 96', b: 'M82 22 L20 60 L84 92', c: 'M76 32 C42 14 22 40 26 66 C30 94 60 96 78 80', d: 'M30 26 C62 8 82 36 72 62 C66 82 46 92 28 92',
    e: 'M50 14 C20 14 18 92 48 94 C80 94 80 14 50 14 M26 54 L74 50', f: 'M34 12 L24 86 L86 88', g: 'M30 20 L26 58 L72 56 M76 20 L64 104', h: 'M32 6 L26 94 M28 60 C44 38 72 40 70 60 L66 94',
    i: 'M40 32 L54 16 L50 94', k: 'M16 86 C22 18 62 26 60 60 C60 86 74 88 86 78', l: 'M18 30 C12 96 84 100 82 30', m: 'M24 18 L78 94', n: 'M12 56 L88 54', o: 'M28 58 L74 46 C74 8 28 14 26 56 C26 96 62 98 78 78',
    p: 'M30 108 L48 18 C82 2 88 50 42 56', q: 'M18 24 L78 22 L70 98', r: 'M34 26 L42 94 C44 60 56 34 80 32', s: 'M52 12 L48 96', t: 'M74 14 L28 96', u: 'M18 18 L48 92 L82 18', v: 'M18 18 L48 92 L82 18',
    w: 'M24 20 L80 44 L30 98', x: 'M88 20 C60 40 48 84 26 80 C6 74 14 36 36 38 C54 42 66 76 90 86', y: 'M20 16 C36 20 46 44 50 62 C58 90 28 100 34 74 C40 56 66 40 78 14', z: 'M20 22 L78 20 L26 90 L86 90', sh: 'M32 6 L26 94 M28 60 C44 38 72 40 70 60 L66 94',
  };
  const N = $('fig-name');
  if (N) {
    const inp = N.querySelector('input'), cv = N.querySelector('canvas'), x = cv.getContext('2d'), go = N.querySelector('button'), out = N.querySelector('output');
    const OFF = { a: [0, -1], e: [.8, -.75], i: [.95, 0], o: [.8, .75], u: [0, 1] }, V = 'aeiou';
    const plain = (s) => s.normalize('NFD').replace(/[^A-Za-z ]/g, '').toLowerCase();
    // one word -> signs with places; a vowel is only the place of the next sign, or a dot at the end
    const lay = (w) => {
      const u = []; w = w.replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/([a-z])\1/g, '$1');
      for (let i = 0; i < w.length; i++) { if (w[i] === 's' && w[i + 1] === 'h') { u.push('sh'); i++; } else if (w[i] === 'y' && i === w.length - 1 && i && !V.includes(w[i - 1])) u.push('i'); else u.push(w[i]); }
      const r = []; let X = 0, Y = 0, right = 0, pend = null;
      u.forEach((c, i) => {
        if (V.includes(c) && i && !pend) { pend = c; if (i === u.length - 1) { const o = OFF[c]; r.push({ dot: 1, x: X + 50 + o[0] * 78, y: Y + 55 + o[1] * 72 }); right = Math.max(right, X + 60 + o[0] * 78); } return; }
        if (r.length) {
          if (pend) { const o = OFF[pend]; X += o[0] * 112; Y += o[1] * 104; if (Math.abs(Y) > 110) { Y = 0; X = right + 24; } }
          else { X = right + 14; Y = 0; }
        }
        r.push({ c, x: X, y: Y }); right = Math.max(right, X + 92); pend = null;
      });
      return { r, w: right };
    };
    const draw = () => {
      const W = cv.width, H = cv.height, name = inp.value.trim() || 'Harvard';
      x.fillStyle = '#efdfb9'; x.fillRect(0, 0, W, H);
      const gr = x.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 640); gr.addColorStop(0, '#fff6dc00'); gr.addColorStop(1, '#9a6a3355'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
      const ws = plain(name).split(/\s+/).filter(Boolean).map(lay);
      if (ws.length) {
        let tot = -60; ws.forEach(w => { tot += w.w + 60; });
        let top = 0, bot = 100; ws.forEach(w => w.r.forEach(s => { top = Math.min(top, s.y); bot = Math.max(bot, s.dot ? s.y : s.y + 100); }));
        const z = Math.min((W - 150) / tot, 350 / (bot - top), 2.6);
        x.save(); x.translate((W - tot * z) / 2, 265 - (top + bot) / 2 * z); x.scale(z, z);
        x.strokeStyle = x.fillStyle = '#3a2112'; x.lineCap = x.lineJoin = 'round';
        let ox = 0;
        ws.forEach(w => { w.r.forEach(s => { x.save(); x.translate(ox + s.x, s.y); if (s.dot) { x.beginPath(); x.arc(0, 0, 7.5, 0, 7); x.fill(); } else { const p = new Path2D(G[s.c]); x.lineWidth = 9; x.stroke(p); x.translate(1.5, 1.5); x.lineWidth = 7; x.stroke(p); } x.restore(); }); ox += w.w + 60; });
        x.restore();
      }
      x.textAlign = 'center'; x.fillStyle = '#1e3f8f'; x.font = '800 50px system-ui,sans-serif'; x.fillText(name, W / 2, 520);
      x.fillStyle = '#5d4630'; x.font = '600 36px system-ui,sans-serif'; x.fillText('in the shorthand of a Harvard president', W / 2, 578);
      cv.setAttribute('aria-label', name + ' in shorthand');
    };
    inp.addEventListener('input', draw); draw();
    go.addEventListener('click', () => cv.toBlob(async (b) => {
      const f = new File([b], 'my-name-in-shorthand.png', { type: 'image/png' });
      try {
        if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia('(pointer:coarse)').matches) await navigator.share({ files: [f] });
        else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
        out.textContent = '';
      } catch (e) { if (e.name !== 'AbortError') out.textContent = 'That didn’t work here. A screenshot will do.'; }
    }));
  }

  // 5. Cards
  document.querySelectorAll('.hs .cd').forEach(c => c.addEventListener('click', () => { c.classList.add('on'); c.querySelector('b').textContent = c.dataset.t; }));
})();
