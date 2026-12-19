/* PostHog for crimeacs.github.io: page views, session replay, web vitals and errors.
   The project token and host come from analytics.json through the build. */
(function () {
  var tag = document.currentScript;
  var token = tag && tag.dataset.token;
  var host = tag && tag.dataset.host;
  var where = location.hostname;
  if (!token || !host || location.protocol === 'file:' || where === 'localhost' || where === '127.0.0.1') return;

  // Start once the page has loaded and the browser is idle, so tracking never delays reading.
  var started = false;
  function start() {
    if (started) return;
    started = true;
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    posthog.init(token, {
      api_host: host,
      defaults: tag.dataset.defaults,
      disable_surveys: true,
      before_send: function (event) {
        if (event && event.properties) {
          event.properties.page_type = section;
          if (article) event.properties.article_slug = article[1];
        }
        return event;
      }
    });
  }
  function whenIdle() {
    if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 3000 });
    else setTimeout(start, 1200);
  }
  if (document.readyState === 'complete') whenIdle();
  else window.addEventListener('load', whenIdle, { once: true });
  // A reader who leaves or acts before then is still counted.
  ['pagehide', 'pointerdown', 'keydown'].forEach(function (type) {
    window.addEventListener(type, start, { once: true, capture: true, passive: true });
  });

  var path = location.pathname;
  var article = path.match(/^\/writing\/([a-z0-9-]+)\//);
  var section = path === '/' ? 'home' : article ? 'article' : (path.split('/')[1] || 'home');

  function send(name, props) {
    start();
    try { posthog.capture(name, props || {}); } catch (error) {}
  }

  // A read: the reader reached the end of the article and stayed at least 30 seconds.
  var end = article && document.querySelector('[data-reading-tools], .entry-end');
  if (end && 'IntersectionObserver' in window) {
    var opened = Date.now();
    var sent = false;
    var seen = new IntersectionObserver(function (entries) {
      if (sent || !entries.some(function (entry) { return entry.isIntersecting; })) return;
      sent = true;
      seen.disconnect();
      var wait = Math.max(0, 30000 - (Date.now() - opened));
      setTimeout(function () {
        send('article_read', { seconds_on_page: Math.round((Date.now() - opened) / 1000) });
      }, wait);
    });
    seen.observe(end);
  }

  document.addEventListener('click', function (event) {
    var target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (target.closest('[data-share]')) return send('article_shared', { method: 'share sheet' });
    if (target.closest('[data-copy]')) return send('article_shared', { method: 'copy link' });
    if (target.closest('[data-copy-feed]')) return send('feed_clicked', { method: 'copy address' });
    var anchor = target.closest('a[href]');
    if (!anchor) return;
    if (anchor.pathname === '/feed.xml' && anchor.host === location.host) return send('feed_clicked', { method: 'open feed' });
    if (/^https?:$/.test(anchor.protocol) && anchor.host !== location.host) {
      send('outbound_click', { link_host: anchor.host, link_url: anchor.href, link_text: (anchor.textContent || '').trim().slice(0, 80) });
    }
  }, true);
})();
