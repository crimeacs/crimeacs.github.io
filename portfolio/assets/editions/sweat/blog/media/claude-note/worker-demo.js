// The worker, in the reader's browser: the real events of session c5cd21d7 on the left, the note
// Claude wrote from them on the right. Each section of the note points back to the event it came
// from; Play runs the worker's three steps in order.
(function () {
  const fig = document.getElementById('cn-worker');
  if (!fig) return;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = [...fig.querySelectorAll('.cn-w-ev')];
  const secs = [...fig.querySelectorAll('.cn-w-sec')];
  const steps = [...fig.querySelectorAll('.cn-w-steps li')];
  const scan = fig.querySelector('.cn-w-scan');
  const left = fig.querySelector('.cn-w-left');
  const right = fig.querySelector('.cn-w-right');
  const panes = fig.querySelector('.cn-w-panes');
  const path = fig.querySelector('.cn-w-link path');
  const play = fig.querySelector('.cn-w-play');
  const stageButtons = [...fig.querySelectorAll('[data-worker-step]')];
  const status = fig.querySelector('.cn-w-status');
  let timers = [];
  let inspectedStep = null;
  let autoplayAllowed = true, autoObserver;
  const track = (event, props) => {
    try { window.SweatAnalytics?.track?.(event, {
      article: 'claude-note-recall', interaction_measurement_version: 'explicit_actions_v1', ...props
    }); } catch { /* analytics never interrupts the worker */ }
  };

  function link(sec) {
    events.forEach((e) => e.classList.remove('hot'));
    secs.forEach((s) => s.classList.toggle('hot', s === sec));
    path.setAttribute('d', '');
    if (!sec) return;
    const ev = events[+sec.dataset.src];
    ev.classList.add('hot');
    const b = panes.getBoundingClientRect(), a = ev.getBoundingClientRect(), c = sec.getBoundingClientRect();
    const x1 = a.right - b.left, y1 = a.top + a.height / 2 - b.top, x2 = c.left - b.left, y2 = c.top + 14 - b.top;
    const mx = (x1 + x2) / 2;
    path.setAttribute('d', `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`);
  }

  secs.forEach((s) => {
    s.addEventListener('mouseenter', () => link(s));
    s.addEventListener('focus', () => link(s));
    s.addEventListener('click', () => {
      link(s);
      track('worker_demo_source_clicked', { interaction_source: 'note_section', source_index: Number(s.dataset.src) });
    });
  });
  events.forEach((e, i) => e.addEventListener('mouseenter', () => {
    const s = secs.find((x) => +x.dataset.src === i);
    if (s) link(s); else link(null);
  }));
  fig.addEventListener('mouseleave', () => { if (inspectedStep !== null) paintInspection(); else link(null); });
  window.addEventListener('resize', () => {
    if (inspectedStep !== null) paintInspection();
    else { const s = secs.find((x) => x.classList.contains('hot')); if (s) link(s); }
  });

  function stopAnimation() {
    timers.forEach(clearTimeout); timers = [];
    fig.classList.remove('pending');
    secs.forEach((s) => { s.style.opacity = ''; s.style.transitionDelay = ''; });
    scan.style.opacity = 0;
  }
  function paintInspection() {
    link(null);
    left.classList.toggle('inspect', inspectedStep === 0);
    right?.classList.toggle('inspect', inspectedStep === 2);
    if (inspectedStep === 0) events.forEach((e) => e.classList.add('hot'));
    if (inspectedStep === 1) secs.forEach((s) => events[+s.dataset.src].classList.add('hot'));
    if (inspectedStep === 2) secs.forEach((s) => s.classList.add('hot'));
  }
  const descriptions = [
    'Read the session: the worker reads the captured prompts, tool calls and turn endings. The event list is highlighted.',
    'Pull out what was learned: the highlighted source events explain the problem, its cause and the fix.',
    'Write typed notes: the highlighted sections become a Markdown gotcha, with the problem, cause and solution kept together.'
  ];
  function inspect(step) {
    autoplayAllowed = false; autoObserver?.disconnect();
    stopAnimation(); inspectedStep = step;
    stageButtons.forEach((button) => button.setAttribute('aria-pressed', String(+button.dataset.workerStep === step)));
    steps.forEach((s, i) => { s.classList.remove('run'); s.classList.toggle('on', i === step); });
    paintInspection(); play.textContent = 'Watch the worker';
    if (status) status.textContent = descriptions[step];
    track('worker_demo_step_selected', { interaction_source: 'step_button', step_index: step });
  }
  stageButtons.forEach((button) => {
    button.addEventListener('click', () => inspect(+button.dataset.workerStep));
    button.disabled = false;
  });

  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  function finish() {
    fig.classList.remove('pending');
    steps.forEach((s) => { s.classList.remove('run'); s.classList.add('on'); });
    scan.style.opacity = 0;
    play.textContent = 'Play again';
    if (status) status.textContent = 'The worker finished. Choose a step to inspect it, or watch the sequence again.';
  }
  function run() {
    stopAnimation(); inspectedStep = null;
    stageButtons.forEach((button) => button.setAttribute('aria-pressed', 'false'));
    left.classList.remove('inspect'); right?.classList.remove('inspect');
    link(null);
    if (reduce) { finish(); return; }
    fig.classList.add('pending');
    steps.forEach((s) => s.classList.remove('on', 'run'));
    play.textContent = 'Playing';
    if (status) status.textContent = 'Watching the worker read the session, pull out what was learned, and write typed notes.';
    // 1. read the session: a scan line passes over every event
    steps[0].classList.add('run');
    const top = events[0].offsetTop, bottom = events[events.length - 1].offsetTop + events[events.length - 1].offsetHeight;
    scan.style.transition = 'none'; scan.style.top = top + 'px'; scan.style.opacity = 1;
    at(30, () => { scan.style.transition = 'top 1.6s linear'; scan.style.top = bottom + 'px'; });
    // 2. pull out what was learned: the three source events light up
    at(1700, () => { steps[0].classList.replace('run', 'on'); steps[1].classList.add('run'); scan.style.opacity = 0;
      secs.forEach((s, i) => at(i * 350, () => { events.forEach((e) => e.classList.remove('hot')); events[+s.dataset.src].classList.add('hot'); })); });
    // 3. write typed notes: each section appears with the line back to its event
    at(3000, () => { steps[1].classList.replace('run', 'on'); steps[2].classList.add('run'); });
    secs.forEach((s, i) => at(3100 + i * 900, () => { s.style.transitionDelay = '0s'; fig.classList.remove('pending'); secs.forEach((x, j) => { if (j > i) x.style.opacity = 0; else x.style.opacity = ''; }); link(s); }));
    at(3100 + secs.length * 900 + 200, () => { secs.forEach((x) => { x.style.opacity = ''; }); finish(); });
  }
  play.addEventListener('click', () => {
    autoplayAllowed = false; autoObserver?.disconnect();
    run();
    track('worker_demo_play_clicked', { interaction_source: 'play_button' });
  });

  // play once when it scrolls into view
  if ('IntersectionObserver' in window && !reduce) {
    fig.classList.add('pending');
    autoObserver = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { autoObserver.disconnect(); if (autoplayAllowed) run(); }
    }, { threshold: 0.4 });
    autoObserver.observe(fig);
  } else finish();
})();
