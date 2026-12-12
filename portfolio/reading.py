"""Reader actions for the standard writing template."""
from html import escape


def follow_article(title, route, *, named=False):
    return f"""<aside class="reading-tools no-print" lang="en" aria-label="Follow and share"
  data-reading-tools="{escape(route)}" data-post-title="{escape(title)}">
  <div class="reading-row">
    <div>
      <strong>{"Follow Artemii" if named else "Follow my next experiment"}</strong>
      <div class="reading-links">
        <a href="/feed.xml" data-feed>RSS feed</a>
        <button type="button" hidden data-copy-feed aria-label="Copy feed address" title="Copy feed address">
          <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="7" y="7" width="10" height="11" rx="1.5"/><path d="M4 13H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v1"/></svg>
        </button>
        <a href="https://t.me/nn_for_science">Telegram in Russian</a>
      </div>
    </div>
    <div class="reading-actions" hidden>
      <button type="button" data-share hidden>Share</button>
      <button type="button" data-copy>Copy article link</button>
    </div>
  </div>
  <div role="status" aria-atomic="true"></div>
  <input type="text" readonly hidden aria-label="Link to copy">
</aside>"""
