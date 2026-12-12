// Both examples stay in the reader's browser.
(() => {
  function button(text, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.textContent = text;
    node.addEventListener('click', action);
    return node;
  }

  const queue = document.querySelector('[data-queue]');
  if (queue) {
    const ready = queue.querySelector('#ready');
    const existing = queue.querySelector('#existing');
    const slots = queue.querySelector('.queue-slots');
    const result = queue.querySelector('.queue-result');
    const examples = document.createElement('div');
    examples.className = 'story-examples';
    examples.setAttribute('role', 'group');
    examples.setAttribute('aria-label', 'Example workloads');
    const cases = [['8 sheets',8,2], ['1 shared fix',1,8], ['30 reports',30,2]];
    cases.forEach(([name, total, present]) => {
      examples.append(button(name, () => {
        ready.value = total;
        existing.value = present;
        showAssignments();
      }));
    });
    const recount = button('', () => {
      existing.value = Math.max(Number(existing.value), Math.min(24, Number(ready.value)));
      showAssignments();
    });
    recount.className = 'story-link';
    function showAssignments() {
      const total = Number(ready.value), present = Number(existing.value);
      const goal = Math.min(24, total), add = Math.max(0, goal - present);
      const waiting = total - goal;
      queue.querySelector('output[for=ready]').value = total;
      queue.querySelector('output[for=existing]').value = present;
      cases.forEach(([,t,p], i) => examples.children[i].setAttribute('aria-pressed', String(total === t && present === p)));
      slots.replaceChildren();
      for (let idx = 0; idx < total; idx++) {
        const node = document.createElement('i');
        node.className = idx < present ? 'existing' : idx < goal ? 'extra' : 'waiting';
        slots.append(node);
      }
      result.replaceChildren();
      const labels = [Math.min(present,total) + ' covered', add + ' to add', waiting + ' waiting'];
      labels.forEach(text => {
        const node = document.createElement('span');
        node.textContent = text;
        result.append(node);
      });
      const surplus = Math.max(0, present - total);
      recount.disabled = !add;
      recount.textContent = add ? 'Add ' + add + ' and recount' :
        waiting ? 'At the 24-worker limit.' :
        surplus ? surplus + (surplus === 1 ? ' worker is free.' : ' workers are free.') :
        'All assignments covered.';
    }
    const fields = queue.querySelector('.queue-fields');
    fields.before(examples);
    fields.hidden = false;
    result.after(recount);
    queue.addEventListener('input', showAssignments);
    showAssignments();
  }

  const lint = document.querySelector('[data-validator]');
  if (lint) {
    const field = lint.querySelector('textarea');
    const results = lint.querySelector('.edits');
    const next = button('Select next', () => {
      const hit = matches.find(m => m.index >= field.selectionEnd) || matches[0];
      if (!hit) return;
      field.setSelectionRange(hit.index, hit.index + hit[0].length);
      field.focus();
      position.textContent = 'Match ' + (matches.indexOf(hit)+1) + ' of ' + matches.length;
    });
    const position = document.createElement('span');
    position.setAttribute('role','status');
    const navigation = document.createElement('div');
    navigation.className = 'story-navigate';
    next.className = 'story-link';
    navigation.append(next, position);
    results.after(navigation);
    let matches = [];
    function check() {
      matches = Array.from(field.value.matchAll(/\b(?:just\s+checking\s+in|leverage|seamless)\b/gi));
      const counts = new Map();
      for (const hit of matches) {
        const key = hit[0].toLowerCase().replace(/\s+/g,' ');
        counts.set(key, (counts.get(key) || 0)+1);
      }
      results.textContent = matches.length ? 'Review ' + Array.from(counts, ([word,n]) =>
        '“' + word + '”' + (n > 1 ? ' × ' + n : '')).join(', ') + '.' : 'None of the three expressions found.';
      navigation.hidden = !matches.length;
      position.textContent = matches.length + (matches.length === 1 ? ' match' : ' matches');
    }
    lint.querySelector('.choice').hidden = false;
    lint.querySelectorAll('.choice button').forEach(node => node.addEventListener('click', () => {
      field.value = node.dataset.line || field.defaultValue;
      field.setSelectionRange(0,0);
      field.scrollTop = 0;
      check();
    }));
    field.addEventListener('input', check);
    check();
  }
})();
