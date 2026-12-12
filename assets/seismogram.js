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
