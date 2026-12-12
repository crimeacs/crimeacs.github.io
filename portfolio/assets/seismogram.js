// Three real recordings, with ordinary in-page links when scripting is off.
const cards = [...document.querySelectorAll('.signals figure.signal')];
const tabs = [...document.querySelectorAll('.switcher a')];
function selectExperiment(id) {
  const choice = cards.find(item => item.id === id) || cards[0];
  for (const card of cards) card.hidden = card !== choice;
  tabs.forEach(tab => {
    if (tab.hash === '#' + choice.id) tab.setAttribute('aria-current', 'true');
    else tab.removeAttribute('aria-current');
  });
}
selectExperiment(location.hash.slice(1));
tabs.forEach(tab => tab.addEventListener('click', e => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  selectExperiment(tab.hash.slice(1));
  history.replaceState(null, '', tab.hash);
}));
window.addEventListener('hashchange', () => selectExperiment(location.hash.slice(1)));

const race = document.querySelector('.swarm');
const run = race.querySelector('.run');
const control = run.querySelector('input');
const marks = [...run.querySelectorAll('[data-call]')].sort((a,b) => a.dataset.call - b.dataset.call);
const readout = race.querySelector('output');
const legend = race.querySelector('#run-legend');
control.hidden = false;
function inspectCall(index) {
  const mark = marks[index];
  const sec = Number(mark.dataset.time);
  const time = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2,'0');
  const who = mark.closest('.track').firstElementChild.textContent;
  const tokens = Number(mark.dataset.size).toLocaleString('en-US');
  run.querySelector('.selected')?.classList.remove('selected');
  mark.classList.add('selected');
  legend.hidden = true;
  readout.hidden = false;
  readout.value = time + ' · ' + who + ' · ' + tokens + ' tokens';
  control.value = index;
  control.setAttribute('aria-valuetext', time + ' elapsed, '+who+', '+tokens+' output tokens');
}
function stopInspecting() {
  run.querySelector('.selected')?.classList.remove('selected');
  legend.hidden = false;
  readout.hidden = true;
}
function chooseCall(e) {
  const bounds = run.getBoundingClientRect();
  const x = (e.clientX - bounds.left) / bounds.width;
  const y = (e.clientY - bounds.top) / run.querySelector('.track').offsetHeight;
  let index = 0, distance = Infinity;
  marks.forEach((el, i) => {
    const track = el.closest('.track');
    const dy = y - (track.offsetTop / track.offsetHeight + .5);
    const dx = x - Number(el.dataset.time) / 900;
    const delta = Math.hypot(dx, .17*dy);
    if (delta < distance) { distance = delta; index = i; }
  });
  inspectCall(index);
}
run.addEventListener('pointerdown', chooseCall);
run.addEventListener('pointermove', chooseCall);
run.addEventListener('pointercancel', stopInspecting);
run.addEventListener('pointerleave', e => {
  if (e.pointerType !== 'touch' && !control.matches(':focus-visible')) stopInspecting();
});
document.addEventListener('pointerdown', e => {
  if (!run.contains(e.target)) stopInspecting();
});
control.addEventListener('focus', () => inspectCall(Number(control.value)));
control.addEventListener('input', () => inspectCall(Number(control.value)));
control.addEventListener('blur', stopInspecting);

const map = document.querySelector('.sensor-map');
const sensors = [...map.querySelectorAll('button')];
for (const button of sensors) {
  button.addEventListener('click', () => {
    const site = button.dataset.pick;
    sensors.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    document.querySelectorAll('[data-location]').forEach(waves => {
      waves.hidden = waves.dataset.location !== site;
      if (!waves.hidden) {
        const rows = [...waves.querySelectorAll('.sensor')];
        const peak = rows.sort((a,b)=>Number(b.lastElementChild.textContent)-Number(a.lastElementChild.textContent))[0];
        document.querySelector('.tap figcaption span').textContent =
          'Tap near ' + site + ' · Biggest peak at ' + peak.firstElementChild.textContent;
      }
    });
  });
}


// Map the 40 Hz recording to the plot. Keyboard arrows step through the original samples.
const plot = document.querySelector('.wave');
const cursor = plot.querySelector('.probe');
const timestamp = cursor.querySelector('output');
const scrub = plot.querySelector('input');
scrub.hidden = false;
const span = Number(scrub.max);
const trace = plot.querySelector('polyline');
const svg = trace.ownerSVGElement;
const box = svg.viewBox.baseVal;
function showReading() {
  cursor.hidden = false;
  const x = Number(scrub.value) / span * plot.clientWidth;
  const sample = trace.points.getItem(Math.round(Number(scrub.value) / Number(scrub.step)));
  const y = (sample.y - box.y) / box.height;
  cursor.style.left = x + 'px';
  cursor.style.setProperty('--position', plot.clientHeight - (1 - y) * svg.clientHeight + 'px');
  const seconds = Number(scrub.value).toFixed(3);
  timestamp.value = seconds + ' s';
  scrub.setAttribute('aria-valuetext', seconds + ' seconds');
  timestamp.style.right = (x - plot.clientWidth) + 'px';
}
function inspect(e) {
  const r = plot.getBoundingClientRect();
  scrub.value = span * (e.clientX - r.left) / r.width;
  showReading();
}
plot.addEventListener('pointermove', inspect);
plot.addEventListener('pointerdown', inspect);
// A touchscreen sends pointerleave on lift. Keep the selected time until the next tap.
plot.addEventListener('pointerleave', e => {
  if (e.pointerType !== 'touch' && !scrub.matches(':focus-visible')) cursor.hidden = true;
});
plot.addEventListener('pointercancel', () => { cursor.hidden = true; });
document.addEventListener('pointerdown', e => {
  if (!plot.contains(e.target)) cursor.hidden = true;
});
scrub.addEventListener('focus', showReading);
scrub.addEventListener('blur', () => { cursor.hidden = true; });
scrub.addEventListener('input', showReading);
window.addEventListener('resize', () => { if (!cursor.hidden) showReading(); });

// Preview only while a reader is intentionally resting on a story.
const hover = matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
for (const clip of document.querySelectorAll('.preview video')) {
  const pick = clip.closest('.pick');
  let timer;
  function stop() {
    clearTimeout(timer);
    clip.classList.remove('playing');
    clip.pause();
  }
  function preview() {
    if (!hover.matches || navigator.connection?.saveData) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      if (!pick.matches(':hover, :focus-visible')) return;
      clip.muted = true;
      clip.currentTime = 0;
      try {
        await clip.play();
        if (pick.matches(':hover, :focus-visible')) clip.classList.add('playing');
        else stop();
      } catch { stop(); }
    }, 270);
  }
  pick.addEventListener('pointerenter', preview);
  pick.addEventListener('pointerleave', stop);
  pick.addEventListener('focus', preview);
  pick.addEventListener('blur', stop);
  clip.addEventListener('ended', stop);
  hover.addEventListener('change', stop);
}
