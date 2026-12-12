(() => {
  'use strict';

  const player = document.querySelector('[data-edition-player]');
  if (player) {
    const audio = player.querySelector('audio');
    const play = player.querySelector('[data-edition-play]');
    const icon = play.querySelector('svg');
    const playIcon = icon.innerHTML;
    const pauseIcon = '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';
    const clock = player.querySelector('[data-edition-time]');
    const track = player.querySelector('[data-edition-track]');
    const progress = track.firstElementChild;
    const seek = track.querySelector('input');
    const formatTime = value => {
      const wholeSeconds = Math.floor(Number.isFinite(value) ? value : 0);
      return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
    };
    const update = () => {
      const isPlaying = !audio.paused && !audio.ended;
      const ratio = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.currentTime / audio.duration
        : 0;
      clock.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
      progress.style.width = `${100 * ratio}%`;
      seek.value = Math.round(1000 * ratio);
      seek.disabled = !audio.duration;
      seek.setAttribute('aria-valuetext', formatTime(audio.currentTime));
      play.setAttribute('aria-label', isPlaying ? 'Pause narration' : 'Listen to this article');
      const nextIcon = isPlaying ? pauseIcon : playIcon;
      if (icon.innerHTML !== nextIcon) icon.innerHTML = nextIcon;
    };

    play.addEventListener('click', async () => {
      if (!audio.paused) {
        audio.pause();
        return;
      }
      try {
        await audio.play();
      } catch {
        // Native controls remain a playback fallback if the browser rejects the play request.
        audio.controls = true;
        audio.hidden = false;
      }
    });
    seek.addEventListener('input', () => {
      if (!Number.isFinite(audio.duration)) return;
      audio.currentTime = Number(seek.value) / 1000 * audio.duration;
    });
    for (const event of ['durationchange', 'loadedmetadata', 'timeupdate', 'play', 'pause', 'ended']) {
      audio.addEventListener(event, update);
    }
    audio.controls = false;
    audio.hidden = true;
    play.hidden = false;
    track.hidden = false;
    player.dataset.enhanced = '';
    update();
  }

  if (navigator.clipboard?.writeText) {
    for (const button of document.querySelectorAll('[data-edition-copy]')) {
      const original = button.innerHTML;
      const status = document.createElement('span');
      let resetTimer;
      status.className = 'edition-announcement text-xs';
      status.setAttribute('role', 'status');
      button.after(status);
      button.hidden = false;
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(button.dataset.editionCopy);
          button.innerHTML = 'Copied';
          status.textContent = 'Command copied.';
        } catch {
          status.textContent = 'Copy unavailable. The command can be selected.';
        }
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          button.innerHTML = original;
          status.textContent = '';
        }, 1600);
      });
    }
  }
})();
