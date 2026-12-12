// Recall, in the reader's browser: the same rules claude-note's recall hook applies to a prompt
// (content words, split compounds, a ladder of narrower queries, every rung pooled), run as an
// all-words keyword search over the ten public demo notes. The real hook searches a whole QMD index.
(function (root) {
  // A direct port of claude_note/recall.py (content_terms + query_ladder), so the browser shows the real queries.
  const STOP = new Set(`a about after all also am an and any are as at be because been before being
but by can cant could did do does doing dont down during each few for from
further get got had has have having he her here hers him his how i if in into
is it its just let like make me more most my no nor not now of off on once
only or other our out over own please same she should so some such than that
the their them then there these they this those through to too under until up
us use used using very want was way we were what when where which while who
whom why will with would you your
lets need really maybe sure find best thing things stuff bit lot ok okay
summarise summarize explain describe review look looking stands status
evaluate integrate produce define assess explore create draft build wire ship`.split(/\s+/));
  const WORD = /[A-Za-z0-9][A-Za-z0-9._\/-]*/g;
  const PATHISH = /^(https?:|\/|~|\.{1,2}\/)|\//;
  const DATEISH = /^(?:19|20)\d\d(?:[-_\/.]\d\d?(?:[-_\/.]\d\d?)?)?$|^\d{1,2}[-\/]\d{1,2}(?:[-\/]\d{2,4})?$/;
  const SPLIT = /^[A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+$|^[A-Za-z0-9]+(?:[_.][A-Za-z0-9]+)+$/;

  function contentWords(text, maxTerms = 10) {
    const words = [];
    for (let w of String(text).match(WORD) || []) {
      w = w.replace(/^[._]+|[._]+$/g, '');
      if (!w) continue;
      if (PATHISH.test(w) || DATEISH.test(w)) words.push(w);
      else if (SPLIT.test(w)) words.push(...w.split(/[-_.]/).filter(Boolean));
      else words.push(w);
    }
    const terms = [], seen = new Set();
    for (const w of words) {
      const lw = w.toLowerCase();
      if (lw.length < 3 || STOP.has(lw) || seen.has(lw) || DATEISH.test(w) || PATHISH.test(w)) continue;
      seen.add(lw); terms.push(w);
      if (terms.length >= maxTerms) break;
    }
    return terms;
  }

  function ladder(terms, firstWord) {
    const weight = (t) => [/^[A-Z]/.test(t) && t !== firstWord ? 1 : 0, /\d/.test(t) ? 1 : 0, t.length];
    const cmp = (a, b) => { const x = weight(a), y = weight(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return y[i] - x[i]; return 0; };
    const ranked = [...terms].sort(cmp);
    const top = (k) => { const keep = new Set(ranked.slice(0, k)); return terms.filter((t) => keep.has(t)); };
    const rungs = [terms, top(5), top(3), top(2)].filter((r) => r.length >= 2);
    return rungs.filter((r, i) => i === 0 || r.join(' ') !== rungs[i - 1].join(' '));
  }

  const stem = (w) => w.replace(/(ing|ed|es|s)$/, '');
  const tokens = (text) => new Set(text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(stem));

  function search(prompt, notes) {
    const first = (String(prompt).match(WORD) || [''])[0].replace(/^[._]+|[._]+$/g, '');
    const words = contentWords(prompt), rungs = ladder(words, first);
    const index = notes.map((n) => tokens(n.title + ' ' + n.type + ' ' + n.body));
    const results = rungs.map((r) => ({ query: r.map((w) => w.toLowerCase()), hits: notes.filter((n, i) => r.every((w) => index[i].has(stem(w.toLowerCase())))) }));
    const votes = new Map();
    results.forEach(({ hits }) => hits.forEach((n) => votes.set(n, (votes.get(n) || 0) + 1)));
    const pooled = [...votes.entries()].sort((a, b) => b[1] - a[1]).map(([note, rungsAgreeing]) => ({ note, rungsAgreeing }));
    return { words: words.map((w) => w.toLowerCase()), results, pooled };
  }

  const api = { contentWords, ladder, search };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RecallLab = api;

  if (typeof document === 'undefined') return;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function init() {
    const lab = document.getElementById('cn-lab'); if (!lab) return;
    const notes = JSON.parse(document.getElementById('cn-lab-notes').textContent);
    const input = lab.querySelector('input'), out = lab.querySelector('.cn-lab-out');
    let timer = null, used = false;
    const render = (source) => {
      const q = input.value.trim();
      if (q.length < 15) { out.innerHTML = '<p class="cn-lab-idle">Recall skips prompts under 15 characters. Keep typing, or pick a question above.</p>'; return; }
      const r = search(q, notes);
      const rows = r.results.map(({ query, hits }, i) => `<li class="${hits.length ? 'hit' : 'miss'}"><span class="cn-rung">${i ? 'narrower' : 'full query'}</span><code>${esc(query.join(' '))}</code><b>${hits.length} ${hits.length === 1 ? 'note' : 'notes'}</b></li>`).join('');
      const best = r.pooled.slice(0, 3).map(({ note, rungsAgreeing }) => `<li><span class="cn-type">${esc(note.type)}</span><strong>${esc(note.title)}</strong><small>~/notes/${esc(note.file)} · found by ${rungsAgreeing} of ${r.results.length} searches</small></li>`).join('');
      out.innerHTML = `<div class="cn-lab-col"><h4>The searches it runs</h4><ol class="cn-rungs">${rows}</ol></div>` +
        `<div class="cn-lab-col"><h4>What the agent sees first</h4>${best ? `<ol class="cn-best">${best}</ol>` : `<p class="cn-lab-miss">Recall ran and found nothing. It says so, with the words it tried, so the agent knows to search again in other words.</p>`}</div>`;
      // The prefilled example renders at startup. Usage begins only after a reader action.
      if (source && !used) {
        used = true;
        try { root.SweatAnalytics?.track?.('recall_lab_used', {
          article: 'claude-note-recall', interaction_source: source,
          interaction_measurement_version: 'explicit_actions_v1'
        }); } catch { /* analytics never interrupts the demo */ }
      }
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => render('question_input'), 120); });
    lab.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
      clearTimeout(timer); input.value = b.dataset.q; render('example_button');
    }));
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(typeof window !== 'undefined' ? window : globalThis);
