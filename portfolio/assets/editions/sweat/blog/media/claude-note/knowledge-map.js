// The knowledge map, in the reader's browser. Every dot is one of our agents' notes, placed by
// meaning (notes about the same thing sit together) and coloured by subject. Only the ringed notes
// can be read: engineering lessons about public tools, screened by keyword and by an independent
// review before publishing. The other dots ship as a position and a subject, nothing else.
(function () {
  const fig = document.getElementById('cn-map');
  if (!fig || !window.fetch || !window.HTMLCanvasElement) return;
  const SUB = ['#ff5a00', '#9c4a4a', '#c27a9a', '#4f9a8f', '#b08a5a', '#8c9a3a', '#296f4e', '#7a4f9a', '#6c7fa3', '#3d4450', '#d39b16', '#2c5d8f', '#cfc9be'];
  const NAMES = ['How we build', 'Research profiles', 'Sales research', 'Running the company', 'Meetings', 'Industry research', 'Market', 'Customer projects', 'Product research', 'Films and design', 'Agent servers', 'Strategy'];
  const KINDS = { gotcha: 'Gotcha', pattern: 'Pattern', decision: 'Decision', reference: 'Reference' };
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => fig.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = (n) => n.toLocaleString('en-US');
  const track = (event, props) => {
    try { window.SweatAnalytics?.track?.(event, {
      article: 'claude-note-recall', interaction_measurement_version: 'explicit_actions_v1', ...props
    }); } catch { /* analytics never interrupts the map */ }
  };
  const noteProps = (n) => ({ note_type: KINDS[n.k] ? n.k : 'other', note_access: n.b ? 'full' : 'summary' });

  let data, dots, notes, canvas, ctx, W = 0, H = 0, dpr = 1;
  let cam = { x: 0.5, y: 0.5, z: 1 }, anim = null;
  let selected = -1, hover = -1, subject = -1, kind = 'all', query = '';

  const solid = (n) => (data.local ? n.pub : !!n.b);
  function visible(i) {
    const n = notes[i];
    if (kind !== 'all' && n.k !== kind) return false;
    if (subject >= 0 && n.s !== subject) return false;
    if (!query) return true;
    const hay = (n.t + ' ' + n.g + ' ' + KINDS[n.k]).toLowerCase();
    return query.split(/\s+/).every((w) => hay.includes(w));
  }

  // map space is 0..1 on both axes (square); the view fits it to the canvas, then applies the camera
  function view() {
    const s = Math.min(W, H / data.aspect) * 0.92 * cam.z;
    return { s, ox: W / 2 - cam.x * s, oy: H / 2 - cam.y * s };
  }
  const toScreen = (v, x, y) => [v.ox + x * v.s, v.oy + y * v.s];

  function draw() {
    const v = view();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    const r = Math.max(1.1, Math.min(3, 1.2 * Math.sqrt(cam.z)));
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < dots.n; i++) {
        const s = dots.s[i], on = subject < 0 || s === subject;
        if ((pass === 1) !== on) continue;
        const [x, y] = toScreen(v, dots.x[i], dots.y[i]);
        if (x < -4 || y < -4 || x > W + 4 || y > H + 4) continue;
        ctx.globalAlpha = on ? 0.62 : 0.1;
        ctx.fillStyle = SUB[s] || SUB[12];
        ctx.fillRect(x - r / 2, y - r / 2, r, r);
      }
    }
    ctx.globalAlpha = 1;
    if (selected >= 0) {
      const [sx, sy] = toScreen(v, notes[selected].x, notes[selected].y);
      ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 1.5;
      for (const j of notes[selected].n) {
        const [x, y] = toScreen(v, notes[j].x, notes[j].y);
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x, y); ctx.stroke();
      }
    }
    for (let i = 0; i < notes.length; i++) {
      const vis = visible(i) || (selected >= 0 && notes[selected].n.includes(i));
      const [x, y] = toScreen(v, notes[i].x, notes[i].y);
      const big = i === selected || i === hover;
      const ink = i === selected ? '#ff5a1f' : vis ? '#121212' : 'rgba(18,18,18,.18)';
      ctx.beginPath(); ctx.arc(x, y, big ? 7 : 4.2, 0, Math.PI * 2);
      if (solid(notes[i]) || i === selected) { ctx.fillStyle = ink; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke(); }
      else { ctx.fillStyle = '#fff'; ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.fill(); ctx.stroke(); }
    }
  }

  function resize() {
    const box = canvas.parentElement.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.round(box.width); H = Math.round(box.height);
    canvas.width = W * dpr; canvas.height = H * dpr;
    draw();
  }

  function fly(to) {
    if (anim) cancelAnimationFrame(anim);
    if (reduce) { cam = to; draw(); return; }
    const from = { ...cam }, t0 = performance.now(), D = 520;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
      cam = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, z: from.z + (to.z - from.z) * e };
      draw();
      anim = k < 1 ? requestAnimationFrame(step) : null;
    };
    anim = requestAnimationFrame(step);
  }

  function pick(mx, my) {
    const v = view(); let best = -1, bd = 14 * 14;
    for (let i = 0; i < notes.length; i++) {
      if (!visible(i)) continue;
      const [x, y] = toScreen(v, notes[i].x, notes[i].y);
      const d = (x - mx) ** 2 + (y - my) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function select(i, move, source) {
    selected = i;
    renderCard();
    if (i >= 0 && move !== false) {
      // fit the note and its related notes, centred on the note
      const n = notes[i]; let span = 0.04;
      for (const j of n.n) span = Math.max(span, Math.abs(notes[j].x - n.x) * 2, Math.abs(notes[j].y - n.y) * 2 / data.aspect);
      fly({ x: n.x, y: n.y, z: Math.max(1, Math.min(3.2, 0.85 / span)) });
    }
    else draw();
    $('.cn-map-reset').hidden = i < 0 && cam.z === 1;
    if (source && i >= 0) track('knowledge_map_note_selected', { interaction_source: source, ...noteProps(notes[i]) });
  }

  function noteButton(i, source = 'note_list') {
    const n = notes[i], b = el('button');
    b.type = 'button';
    b.append(el('span', 'cn-map-kind', KINDS[n.k]), el('strong', null, n.t));
    b.addEventListener('click', () => { select(i, true, source); if (n.b) openReader(i, source); });
    b.addEventListener('mouseenter', () => { hover = i; draw(); });
    b.addEventListener('mouseleave', () => { hover = -1; draw(); });
    return b;
  }


  // A small Markdown reader for the published notes: escapes everything first, then renders
  // headings, lists, quotes, tables, fenced code, inline code, bold, italics and http(s) links.
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function inline(t) {
    const codes = [];
    t = esc(t).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
    t = t.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => '<span class="cn-wiki">' + (b || a) + '</span>');
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" rel="noopener nofollow" target="_blank">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    return t.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + codes[+i] + '</code>');
  }
  function markdown(src) {
    const lines = src.replace(/\r/g, '').split('\n'), out = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^\s*```/.test(l)) {
        const buf = []; i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
        i++; out.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>'); continue;
      }
      const h = /^(#{1,6})\s+(.*)$/.exec(l);
      if (h) { const n = Math.min(6, Math.max(3, h[1].length + 1)); out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
      if (/^\s*\|.*\|\s*$/.test(l)) {
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++]);
        const cells = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => inline(c.trim()));
        const body = rows.filter((r) => !/^\s*\|[\s:|-]+\|\s*$/.test(r));
        out.push('<div class="cn-read-table"><table><thead><tr>' + cells(body[0]).map((c) => `<th>${c}</th>`).join('') + '</tr></thead><tbody>' +
          body.slice(1).map((r) => '<tr>' + cells(r).map((c) => `<td>${c}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>');
        continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        const ordered = /^\s*\d/.test(l), items = [];
        while (i < lines.length && /^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) {
          let item = lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '').replace(/^\[( |x)\]\s*/i, '');
          while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) item += ' ' + lines[i++].trim();
          items.push('<li>' + inline(item) + '</li>');
        }
        out.push(ordered ? '<ol>' + items.join('') + '</ol>' : '<ul>' + items.join('') + '</ul>'); continue;
      }
      if (/^\s*>/.test(l)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        out.push('<blockquote>' + inline(buf.join(' ')) + '</blockquote>'); continue;
      }
      if (/^\s*(---|\*\*\*)\s*$/.test(l) || !l.trim()) { i++; continue; }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*```|\s*([-*+]|\d+[.)])\s|\s*>|\s*\|)/.test(lines[i])) buf.push(lines[i++].trim());
      out.push('<p>' + inline(buf.join(' ')) + '</p>');
    }
    return out.join('\n');
  }

  let reader, lastFocus;
  function openReader(i, source) {
    const n = notes[i];
    if (!reader) {
      reader = el('dialog', 'cn-read');
      reader.setAttribute('aria-labelledby', 'cn-read-title');
      reader.addEventListener('click', (e) => { if (e.target === reader) reader.close(); });
      reader.addEventListener('close', () => { if (lastFocus) lastFocus.focus(); });
      document.body.append(reader);
    }
    lastFocus = document.activeElement;
    reader.textContent = '';
    const close = el('button', 'cn-read-close', 'Close'); close.type = 'button';
    close.addEventListener('click', () => reader.close());
    const head = el('div', 'cn-read-head');
    const sub = el('p', 'cn-map-sub'); const sw = el('i'); sw.style.background = SUB[n.s]; sub.append(sw, NAMES[n.s] || 'Other');
    const h = el('h2', null, n.t); h.id = 'cn-read-title';
    head.append(close, el('span', 'cn-map-kind', KINDS[n.k]), h, sub);
    const body = el('div', 'cn-read-body');
    body.innerHTML = markdown(n.b);
    const foot = el('div', 'cn-read-foot');
    foot.append(el('p', null, data.local ? 'Local preview: the whole note as written, including parts not cleared for publishing.' : 'Published as our agents wrote it, cut to the lesson: dated session logs and links to private notes are left out.'));
    const rel = n.n.filter((j) => notes[j].b);
    if (rel.length) {
      foot.append(el('h3', null, 'Read next'));
      const ul = el('ul', 'cn-map-list');
      for (const j of rel) { const li = el('li'); li.append(noteButton(j, 'related_note')); ul.append(li); }
      foot.append(ul);
    }
    reader.append(head, body, foot);
    if (!reader.open) reader.showModal();
    reader.scrollTop = 0;
    track('knowledge_map_note_opened', { interaction_source: source, ...noteProps(n) });
  }

  function renderCard() {
    const card = $('.cn-map-card');
    card.textContent = '';
    if (selected >= 0) {
      const n = notes[selected];
      const back = el('button', 'cn-map-back', 'Back to the list'); back.type = 'button';
      back.addEventListener('click', () => { select(-1, false); fly({ x: 0.5, y: 0.5 * data.aspect, z: 1 }); });
      const sub = el('p', 'cn-map-sub'); const sw = el('i'); sw.style.background = SUB[n.s]; sub.append(sw, NAMES[n.s] || 'Other');
      card.append(back, el('span', 'cn-map-kind', KINDS[n.k]), el('h4', null, n.t));
      if (n.g) card.append(el('p', 'cn-map-gist', n.g));
      if (n.b) {
        const read = el('button', 'cn-map-read', 'Read the note'); read.type = 'button';
        read.addEventListener('click', () => openReader(selected, 'read_button'));
        card.append(read);
      } else card.append(el('p', 'cn-map-private', 'Only the title and summary are public. The full note names our own systems or people.'));
      card.append(sub, el('h5', null, 'Related notes'));
      const ul = el('ul', 'cn-map-list');
      for (const j of n.n) { const li = el('li'); li.append(noteButton(j, 'related_note')); ul.append(li); }
      card.append(ul);
      return;
    }
    const hits = notes.map((_, i) => i).filter(visible).sort((a, b) => (solid(notes[b]) ? 1 : 0) - (solid(notes[a]) ? 1 : 0));
    const head = el('p', 'cn-map-count', query || kind !== 'all' || subject >= 0
      ? `${hits.length} of ${notes.length} readable notes match.`
      : `${notes.filter(solid).length} notes can be read in full (solid dots), and ${notes.filter((n) => !solid(n)).length} more by title and summary (rings). Pick a dot, or one of these.`);
    card.append(head);
    if (!hits.length) { card.append(el('p', 'cn-map-empty', 'No readable notes here. Pick another subject or type.')); return; }
    const ul = el('ul', 'cn-map-list');
    for (const i of hits.slice(0, 7)) { const li = el('li'); li.append(noteButton(i)); ul.append(li); }
    card.append(ul);
  }

  function build() {
    const raw = atob(data.dots), n = raw.length / 5;
    dots = { n, x: new Float32Array(n), y: new Float32Array(n), s: new Uint8Array(n) };
    for (let i = 0; i < n; i++) {
      const o = i * 5, c = (k) => raw.charCodeAt(o + k);
      dots.x[i] = (c(0) | (c(1) << 8)) / 65535; dots.y[i] = (c(2) | (c(3) << 8)) / 65535; dots.s[i] = c(4);
    }
    notes = data.notes.map((m) => ({ ...m, x: m.x / 65535, y: m.y / 65535 }));
    cam = { x: 0.5, y: 0.5 * data.aspect, z: 1 };

    const stage = $('.cn-map-stage');
    stage.textContent = '';
    canvas = el('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', `A map of ${fmt(data.total)} notes written by our AI agents, coloured by subject. ${notes.length} engineering notes are marked and listed beside the map.`);
    ctx = canvas.getContext('2d');
    const tip = el('div', 'cn-map-tip'); tip.hidden = true;
    const reset = el('button', 'cn-map-reset', 'Whole map'); reset.type = 'button'; reset.hidden = true;
    reset.addEventListener('click', () => { select(-1, false); fly({ x: 0.5, y: 0.5 * data.aspect, z: 1 }); reset.hidden = true; });
    stage.append(canvas, tip, reset);

    let drag = null;
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y, moved: false }; });
    canvas.addEventListener('pointermove', (e) => {
      const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      if (drag && cam.z > 1 && e.pointerType === 'mouse' && e.buttons) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
        const s = view().s; cam = { ...cam, x: drag.cx - dx / s, y: drag.cy - dy / s }; draw(); return;
      }
      const i = pick(mx, my);
      canvas.style.cursor = i >= 0 ? 'pointer' : cam.z > 1 ? 'grab' : 'default';
      if (i !== hover) { hover = i; draw(); }
      if (i >= 0 && e.pointerType === 'mouse') {
        tip.textContent = notes[i].t; tip.hidden = false;
        tip.style.left = Math.min(mx + 14, W - 260) + 'px'; tip.style.top = (my + 14) + 'px';
      } else tip.hidden = true;
    });
    canvas.addEventListener('pointerleave', () => { tip.hidden = true; if (hover >= 0) { hover = -1; draw(); } drag = null; });
    canvas.addEventListener('pointerup', (e) => {
      const moved = drag && drag.moved; drag = null;
      if (moved) return;
      const b = canvas.getBoundingClientRect(), i = pick(e.clientX - b.left, e.clientY - b.top);
      if (i >= 0) select(i, true, 'map_dot');
    });

    for (const b of fig.querySelectorAll('.cn-map-kinds button')) {
      b.addEventListener('click', () => {
        kind = b.dataset.kind; selected = -1;
        for (const o of fig.querySelectorAll('.cn-map-kinds button')) o.setAttribute('aria-pressed', String(o === b));
        renderCard(); draw();
        track('knowledge_map_filter', { interaction_source: 'type_button', filter_type: 'note_type', filter_value: kind });
      });
    }
    const legend = $('.cn-map-legend');
    legend.textContent = '';
    const order = NAMES.map((_, i) => i).sort((a, b) => data.counts[b] - data.counts[a]);
    for (const i of order) {
      const b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      const sw = el('i'); sw.style.background = SUB[i];
      b.append(sw, NAMES[i] + ' ', el('span', null, fmt(data.counts[i])));
      b.addEventListener('click', () => {
        subject = subject === i ? -1 : i; selected = -1;
        for (const o of legend.children) o.setAttribute('aria-pressed', String(o === b && subject === i));
        renderCard(); draw();
        track('knowledge_map_filter', { interaction_source: 'subject_button', filter_type: 'subject', subject_index: subject });
      });
      legend.append(b);
    }
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && selected >= 0 && fig.contains(document.activeElement)) select(-1, false); });
    new ResizeObserver(resize).observe(stage);
    renderCard();
    resize();
  }

  const get = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const load = () => get(fig.dataset.src)
    .then((d) => { data = d; build(); })
    .catch(() => { const s = $('.cn-map-card'); if (s) s.textContent = 'The map could not load. The picture shows the same map.'; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: '600px' });
    io.observe(fig);
  } else load();
})();
