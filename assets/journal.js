const controls = document.querySelector('[data-journal-controls]');
if (controls) {
  const buttons = [...controls.querySelectorAll('button[data-topic]')];
  const search = controls.querySelector('input[type="search"]');
  const entries = [...document.querySelectorAll('[data-entry]')];
  const status = document.querySelector('[data-status]');
  const empty = document.querySelector('[data-empty]');
  const initialTopic = new URLSearchParams(window.location.search).get('topic');
  let topic = buttons.some((button) => button.dataset.topic === initialTopic) ? initialTopic : 'All';
  for (const filter of buttons) {
    filter.setAttribute('aria-pressed', String(filter.dataset.topic === topic));
  }

  const normalize = (value) => value.normalize('NFKD').toLowerCase().trim();

  function update() {
    const terms = normalize(search.value).split(/\s+/).filter(Boolean);
    let visible = 0;
    for (const entry of entries) {
      const matchesTopic = topic === 'All' || entry.dataset.topic === topic;
      const text = normalize(entry.textContent + ' ' + entry.dataset.tags);
      const matchesTerms = terms.every((term) => text.includes(term));
      entry.hidden = !matchesTopic || !matchesTerms;
      if (!entry.hidden) visible += 1;
    }
    status.textContent = visible === 1 ? '1 entry' : `${visible} entries`;
    empty.hidden = visible > 0;
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      topic = button.dataset.topic;
      for (const filter of buttons) {
        filter.setAttribute('aria-pressed', String(filter === button));
      }
      update();
    });
  }
  search.addEventListener('input', update);
  controls.hidden = false;
  update();
}
