// Keep listening deliberate, even when several backstage clips are open.
document.querySelectorAll('video, audio').forEach((media) => {
  media.addEventListener('play', () => {
    document.querySelectorAll('video, audio').forEach((other) => {
      if (other !== media) other.pause();
    });
  });
  media.addEventListener('error', () => {
    const message = media.parentElement.querySelector('.media-error');
    if (message) message.hidden = false;
  });
});
