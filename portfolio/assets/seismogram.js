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
