// Share the published article, never a visitor’s query string or fragment.
for (const tools of document.querySelectorAll('[data-reading-tools]')) {
  const find = selector => tools.querySelector(selector);
  const canonical = document.querySelector('link[rel="canonical"]')?.href || location.origin;
  const url = new URL(tools.dataset.readingTools, canonical).href;
  const feed = new URL(find('[data-feed]').getAttribute('href'), url).href;
  const share = find('[data-share]');
  const status = find('[role="status"]');
  const field = find('input');
  let timer;

  function reset() {
    clearTimeout(timer);
    field.hidden = true;
    status.textContent = '';
  }

  async function copy(address, name) {
    reset();
    try {
      await navigator.clipboard.writeText(address);
      status.textContent = name + ' copied.';
      timer = setTimeout(reset, 3000);
    } catch {
      status.textContent = 'Copy the selected link below.';
      field.value = address;
      field.setAttribute('aria-label', name);
      field.hidden = false;
      field.focus();
      field.select();
    }
  }

  find('[data-copy]').onclick = () => copy(url, 'Article link');
  const copyFeed = find('[data-copy-feed]');
  copyFeed.onclick = () => copy(feed, 'Feed address');
  copyFeed.hidden = false;
  find('.reading-actions').hidden = false;

  const data = {title: tools.dataset.postTitle, url};
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    share.hidden = false;
    share.onclick = async () => {
      reset();
      try {
        await navigator.share(data);
      } catch (error) {
        if (error.name !== 'AbortError') status.textContent = 'Sharing is unavailable. Try Copy article link.';
      }
    };
  }
}
