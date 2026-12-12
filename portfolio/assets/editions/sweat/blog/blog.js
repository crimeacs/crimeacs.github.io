(() => {
  const selector = 'video, audio';
  const fallbacks = new WeakMap();
  let fallbackCount = 0;
  const isMedia = media => media && (media.tagName === 'VIDEO' || media.tagName === 'AUDIO');
  const source = media => media.currentSrc || media.getAttribute('src') || media.getAttribute('data-src') || media.querySelector('source[src]')?.getAttribute('src');
  const identity = media => {
    if (media.dataset.analyticsId || media.id) return media.dataset.analyticsId || media.id;
    if (!source(media)) return '';
    try { return new URL(source(media), location.href).pathname; } catch { return ''; }
  };

  function prepareFallback(media, create) {
    let message = fallbacks.get(media);
    if (!message) {
      // A neighboring player must never reveal another player's fallback.
      const anchor = media.closest('button') || media;
      const sibling = anchor.nextElementSibling;
      if (sibling?.matches('.media-error')) message = sibling;
      if (!message && create && anchor.parentElement) {
        message = document.createElement('p');
        message.className = 'media-error';
        message.hidden = true;
        message.appendChild(document.createTextNode(`${media.tagName === 'AUDIO' ? 'Audio' : 'Video'} couldn't play here. `));
        anchor.parentElement.insertBefore(message, anchor.nextSibling);
      }
      if (!message) return null;
      fallbacks.set(media, message);
      message.setAttribute('role', 'status');
      message.setAttribute('aria-live', 'polite');
      message.setAttribute('aria-atomic', 'true');
      if (!message.id) {
        let id;
        do { id = `blog-media-error-${++fallbackCount}`; } while (document.getElementById(id));
        message.id = id;
      }
    }
    const src = source(media);
    let link = message.querySelector('a');
    if (!link && src) {
      link = document.createElement('a');
      link.textContent = `Open ${media.tagName === 'AUDIO' ? 'audio' : 'video'} directly`;
      message.appendChild(link);
    }
    if (link) {
      if (src) link.href = src;
      link.setAttribute('data-media-fallback', identity(media));
    }
    return message;
  }

  function describeError(media, message, visible) {
    const target = media.closest('button') || media;
    const descriptions = (target.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id && id !== message.id);
    if (visible) descriptions.push(message.id);
    if (descriptions.length) target.setAttribute('aria-describedby', descriptions.join(' '));
    else target.removeAttribute('aria-describedby');
  }

  function showError(media) {
    if (!isMedia(media)) return;
    const message = prepareFallback(media, true);
    if (message) {
      message.hidden = false;
      describeError(media, message, true);
    }
  }

  // Playback promises can reject without a media error event. The caller keeps
  // ownership of the promise and analytics; both failure paths share this UI.
  window.SweatBlogMedia = Object.assign(window.SweatBlogMedia || {}, { showError });

  // Media events do not bubble. Capture also covers films inserted after load.
  document.addEventListener('error', event => showError(event.target), true);
  document.addEventListener('playing', event => {
    if (!isMedia(event.target)) return;
    const message = fallbacks.get(event.target);
    if (message) {
      message.hidden = true;
      describeError(event.target, message, false);
    }
  }, true);

  // Listening stays deliberate: audible media pauses the other audible players.
  // Muted loops (including side-by-side comparisons) can keep going.
  const audible = media => media.tagName === 'AUDIO' || !media.muted;
  const quietOthers = event => {
    const media = event.target;
    if (!isMedia(media) || !audible(media)) return;
    document.querySelectorAll(selector).forEach(other => {
      if (other !== media && audible(other)) other.pause();
    });
  };
  document.addEventListener('play', quietOthers, true);
  document.addEventListener('volumechange', event => {
    if (isMedia(event.target) && !event.target.paused) quietOthers(event);
  }, true);
  document.querySelectorAll(selector).forEach(media => {
    prepareFallback(media, false);
    if (media.error) showError(media);
  });
})();
