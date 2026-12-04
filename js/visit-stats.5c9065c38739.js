/* Keep the original Busuanzi dataset; make unavailable statistics explicit. */
(() => {
  'use strict';
  if (window.sonhVisitStats) return;
  window.sonhVisitStats = true;

  function init() {
    const keys = ['site_pv', 'site_uv', 'page_pv'];
    const fields = keys.map(key => [key, document.getElementById(`busuanzi_value_${key}`)]).filter(([, node]) => node);
    if (!fields.length) return;
    const canonical = document.querySelector('link[rel="canonical"]');
    const site = canonical ? new URL(canonical.href) : null;
    const preview = !site || location.hostname !== site.hostname;
    let active = false;
    let serial = 0;

    function render(state, data) {
      fields.forEach(([key, node]) => {
        node.dataset.statsState = state;
        node.setAttribute('aria-live', 'polite');
        node.replaceChildren();
        if (state === 'ready') {
          node.textContent = String(data[key]);
          node.title = '不蒜子实时统计';
        } else if (state === 'preview') {
          node.textContent = '本地预览';
          node.title = '预览环境不请求线上统计，请在正式域名查看';
        } else if (state === 'loading') {
          node.textContent = '加载中…';
          node.title = '正在获取不蒜子统计';
        } else {
          node.textContent = '暂不可用';
          node.title = '原统计服务暂未返回数据，历史数据仍保留在原服务中，可刷新页面重试';
        }
      });
    }

    function request() {
      if (active || preview) return;
      active = true;
      render('loading');
      const callback = `SonhVisitStats_${Date.now()}_${++serial}`;
      const script = document.createElement('script');
      let settled = false;
      let timer;
      function finish(data) {
        if (settled) return;
        settled = true;
        active = false;
        clearTimeout(timer);
        script.remove();
        // A response already queued before cancellation must not update newer UI.
        window[callback] = () => {};
        setTimeout(() => { delete window[callback]; }, 60000);
        const valid = data && fields.every(([key]) => Number.isSafeInteger(data[key]) && data[key] >= 0);
        render(valid ? 'ready' : 'error', data);
      }
      window[callback] = finish;
      script.src = `https://busuanzi.ibruce.info/busuanzi?jsonpCallback=${callback}`;
      script.async = true;
      // The original service identifies the article from the HTTPS referrer.
      script.referrerPolicy = 'no-referrer-when-downgrade';
      script.onerror = () => finish(null);
      timer = setTimeout(() => finish(null), 8000);
      document.head.append(script);
    }

    if (preview) render('preview');
    else request();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();

/* Sonh Blog: opt-in GA4. Independent of the existing Busuanzi counter. */
(() => {
  'use strict';
  const id = 'G-K6NPSSQ3G7';
  const pref = 'sonh-blog-analytics-v1';
  const site = 'https://sonh.me';
  if (location.origin !== site || window.sonhBlogAnalytics) return;
  window.sonhBlogAnalytics = true;

  function init() {
    if (!document.querySelector('[id^="busuanzi_value_"]')) return;
    const footer = document.querySelector('#footer');
    const canonical = document.querySelector('link[rel="canonical"]');
    if (!footer || !canonical) return;
    const url = new URL(canonical.href);
    if (url.origin !== site) return;

    let choice;
    let loaded = false;
    try { choice = localStorage.getItem(pref); } catch { return; }
    const disable = 'ga-disable-' + id;
    const flags = {ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'};
    let gtag;

    function enable() {
      window[disable] = false;
      if (loaded) {
        gtag('consent', 'update', {...flags, analytics_storage: 'granted'});
        return;
      }
      loaded = true;
      window.dataLayer = window.dataLayer || [];
      gtag = function () { window.dataLayer.push(arguments); };
      gtag('consent', 'default', {...flags, analytics_storage: 'denied'});
      gtag('consent', 'update', {...flags, analytics_storage: 'granted'});
      gtag('js', new Date());
      gtag('config', id, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        send_page_view: false,
        page_location: site + url.pathname,
        page_referrer: ''
      });
      gtag('event', 'page_view', {send_to: id, page_location: site + url.pathname, page_referrer: ''});
      const tag = document.createElement('script');
      tag.async = true;
      tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
      document.head.append(tag);
    }

    const settings = document.createElement('button');
    settings.type = 'button';
    settings.textContent = '访客统计设置';
    settings.style.cssText = 'background:transparent;color:inherit;text-decoration:underline;cursor:pointer;font:inherit;margin:.5rem auto;display:block';
    footer.append(settings);
    const panel = document.createElement('div');
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', '访客统计设置');
    panel.style.cssText = 'position:fixed;bottom:1rem;right:1rem;max-width:min(340px,calc(100vw - 2rem));background:#fff;color:#202124;border:1px solid #aaa;border-radius:8px;padding:12px;box-shadow:0 2px 12px #0003;z-index:10000;font-size:14px;line-height:1.5';
    const message = document.createElement('div');
    message.textContent = '本站使用 Google Analytics 统计新访客。只有选择允许后才会加载；你可随时在页脚更改。';
    panel.append(message);
    function option(label, enabled) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.style.cssText = 'margin:8px 8px 0 0;padding:4px 10px;color:#202124;background:#f1f3f4;border:1px solid #aaa;border-radius:4px;cursor:pointer';
      button.addEventListener('click', () => {
        try { localStorage.setItem(pref, enabled ? 'yes' : 'no'); } catch { if (enabled) return; }
        if (enabled) enable();
        else {
          window[disable] = true;
          if (loaded) gtag('consent', 'update', {...flags, analytics_storage: 'denied'});
        }
        panel.hidden = true;
      });
      panel.append(button);
    }
    option('允许统计', true);
    option('拒绝统计', false);
    settings.addEventListener('click', () => { panel.hidden = !panel.hidden; });
    panel.hidden = choice === 'yes' || choice === 'no';
    document.body.append(panel);
    if (choice === 'yes') enable();
    else window[disable] = true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();

