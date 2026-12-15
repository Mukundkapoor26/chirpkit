// X Utility: content script (isolated world).
// Draws the views counter and the video download button into each post's
// action bar, using X's own classes so they look and behave like the native buttons.
(() => {
  'use strict';

  const SETTINGS_KEY = 'x-utility-settings';
  const DEFAULTS = { views: true, hideAds: true, download: true };
  let settings = { ...DEFAULTS };
  try { settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch {}

  /** post id -> { views?: number, videos?: string[], quoted?: string } */
  const tweets = new Map();

  // X's own icon paths (views is the same "bar chart" icon X used before).
  const VIEWS_PATH = 'M6 21H4V11h2zm4.66 0h-2V3h2zm4.67 0h-2v-7h2zM20 21h-2V8h2z';
  const DOWNLOAD_PATH = 'M11.99 16.5l-5.7-5.7 1.42-1.42 3.28 3.3V2h2v10.68l3.3-3.3 1.41 1.42-5.71 5.7zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z';
  const CHECK_PATH = 'M9.64 18.952l-5.55-4.861 1.317-1.504 3.951 3.459 8.459-10.948L19.4 6.32 9.64 18.952z';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // ---------- settings ----------
  function applySettings(next) {
    settings = { ...DEFAULTS, ...next };
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {}
    document.documentElement.toggleAttribute('data-xu-hide-ads', !!settings.hideAds);
    scheduleScan(true);
  }
  try {
    chrome.storage.sync.get(DEFAULTS, applySettings);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      const next = { ...settings };
      for (const k in changes) next[k] = changes[k].newValue;
      applySettings(next);
    });
  } catch { /* storage unavailable (e.g. extension reloaded) */ }

  // ---------- data from inject.js ----------
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.__xUtility !== 'tweets') return;
    const data = e.data.data || {};
    for (const id in data) tweets.set(id, Object.assign(tweets.get(id) || {}, data[id]));
    scheduleScan(false);
  });

  // ---------- formatting (matches X: 2359 -> 2.3K, 17568 -> 17.5K, 123456 -> 123K) ----------
  function trunc1(n) {
    const v = Math.floor(n * 10) / 10;
    return v % 1 === 0 ? String(v) : v.toFixed(1);
  }
  function formatCount(n) {
    if (n < 1000) return String(n);
    if (n < 100000) return trunc1(n / 1000) + 'K';
    if (n < 1000000) return Math.floor(n / 1000) + 'K';
    if (n < 100000000) return trunc1(n / 1000000) + 'M';
    if (n < 1000000000) return Math.floor(n / 1000000) + 'M';
    return trunc1(n / 1000000000) + 'B';
  }

  // ---------- finding a post's id ----------
  function idFromHref(h) {
    const m = h && h.match(/\/status(?:es)?\/(\d+)/);
    return m ? m[1] : null;
  }
  function screenNameFromHref(h) {
    const m = h && h.match(/^\/([^/]+)\/status/);
    return m ? m[1] : null;
  }
  // Returns { id, user } for the post that owns this action bar.
  function postFor(group) {
    const art = group.closest('[role="article"][data-href]');
    if (art) {
      const h = art.getAttribute('data-href');
      return { id: idFromHref(h), user: screenNameFromHref(h) };
    }
    // The focused post on a /status/ page has no data-href wrapper.
    const box = group.closest('article') || group.parentElement;
    if (box) {
      for (const a of box.querySelectorAll('a[href*="/status/"]')) {
        if (a.closest('[role="article"][data-href]')) continue; // quoted post
        const h = a.getAttribute('href');
        if (idFromHref(h)) return { id: idFromHref(h), user: screenNameFromHref(h) };
      }
    }
    const h = location.pathname;
    return { id: idFromHref(h), user: screenNameFromHref(h) };
  }
  // On the opened post X still puts "N views" in the bar's aria-label.
  function viewsFromAria(group) {
    const m = (group.getAttribute('aria-label') || '').match(/([\d,.\s]+)\s+views?\b/i);
    return m ? Number(m[1].replace(/[^\d]/g, '')) : null;
  }

  // ---------- building elements from X's own classes ----------
  function icon(path) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('display', 'flex');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '1em');
    svg.setAttribute('height', '1em');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', path);
    svg.appendChild(p);
    return svg;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildViews(group) {
    const replySlot = group.querySelector('[data-engagement-action="reply"]');
    const replyBtn = replySlot && replySlot.querySelector('button');
    const slot = el('div', replySlot ? replySlot.className : 'min-w-0 flex-1');
    slot.setAttribute('data-engagement-action', 'xu-views');
    const btn = el('button', (replyBtn && replyBtn.className) ||
      'group x-engagement-button transition-colors hover:text-brand text-secondary');
    btn.type = 'button';
    const pillSrc = replyBtn && replyBtn.querySelector('.x-engagement-pill');
    const pill = el('span', (pillSrc && pillSrc.className) ||
      'x-engagement-pill h-9 px-2.5 [&>:first-child]:size-[18.75px] before:bg-brand/10');
    pill.appendChild(icon(VIEWS_PATH));
    const wrap = el('span', 'inline-flex overflow-hidden');
    const inner = el('span', 'inline-flex tabular-nums text-subtext2 ps-1');
    const count = el('span', 'x-animated-count-visual');
    count.dir = 'ltr';
    inner.appendChild(count);
    wrap.appendChild(inner);
    pill.appendChild(wrap);
    btn.appendChild(pill);
    slot.appendChild(btn);
    // Behaves like a stat, not a link: don't let the click open the post.
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    return slot;
  }

  function buildDownload(group) {
    const shareBtn = group.querySelector('button[aria-label="Share"]') ||
      group.querySelector('button[aria-label="Bookmark"]');
    const btn = el('button', (shareBtn && shareBtn.className) ||
      'group x-engagement-button transition-colors hover:text-brand text-secondary');
    btn.type = 'button';
    btn.setAttribute('data-xu-download', '');
    btn.setAttribute('aria-label', 'Download video');
    btn.title = 'Download video';
    const pillSrc = shareBtn && shareBtn.querySelector('.x-engagement-pill');
    const pill = el('span', (pillSrc && pillSrc.className) ||
      'x-engagement-pill h-9 [&>:first-child]:size-[18.75px] before:bg-brand/10 w-9 justify-center px-0');
    pill.appendChild(icon(DOWNLOAD_PATH));
    btn.appendChild(pill);
    btn.addEventListener('click', onDownloadClick);
    return btn;
  }

  function onDownloadClick(e) {
    e.preventDefault();
    e.stopPropagation();
    const btn = e.currentTarget;
    const id = btn.getAttribute('data-xu-id');
    const user = btn.getAttribute('data-xu-user') || 'x';
    const videos = videosFor(id);
    if (!videos.length) return;
    try {
      chrome.runtime.sendMessage({ type: 'x-utility-download', id, user, urls: videos });
    } catch {
      // Extension was reloaded; fall back to opening the file.
      videos.forEach((u) => window.open(u, '_blank', 'noopener'));
    }
    const path = btn.querySelector('path');
    path.setAttribute('d', CHECK_PATH);
    btn.title = videos.length > 1 ? `Downloading ${videos.length} videos` : 'Downloading';
    setTimeout(() => { path.setAttribute('d', DOWNLOAD_PATH); btn.title = 'Download video'; }, 1800);
  }

  function videosFor(id) {
    const t = id && tweets.get(id);
    if (!t) return [];
    if (t.videos && t.videos.length) return t.videos;
    const q = t.quoted && tweets.get(t.quoted);
    return (q && q.videos) || [];
  }

  // ---------- per action bar ----------
  function processGroup(group) {
    const like = group.querySelector('[data-engagement-action="like"]');
    if (!like) return;
    const { id, user } = postFor(group);

    // Views
    let viewsSlot = group.querySelector(':scope > [data-engagement-action="xu-views"]');
    const t = id && tweets.get(id);
    let views = t && typeof t.views === 'number' ? t.views : null;
    if (views == null) views = viewsFromAria(group);
    if (settings.views && views != null) {
      if (!viewsSlot) {
        viewsSlot = buildViews(group);
        like.after(viewsSlot);
      } else if (viewsSlot.previousElementSibling !== like) {
        like.after(viewsSlot);
      }
      const text = formatCount(views);
      const count = viewsSlot.querySelector('.x-animated-count-visual');
      if (count.textContent !== text) count.textContent = text;
      const btn = viewsSlot.querySelector('button');
      const label = `${views.toLocaleString()} Views. View post analytics`;
      if (btn.getAttribute('aria-label') !== label) {
        btn.setAttribute('aria-label', label);
        btn.title = `${views.toLocaleString()} views`;
      }
    } else if (viewsSlot) {
      viewsSlot.remove();
    }

    // Download
    let dl = group.querySelector('[data-xu-download]');
    const hasVideo = settings.download && videosFor(id).length > 0;
    if (hasVideo) {
      if (!dl) {
        dl = buildDownload(group);
        const share = group.querySelector('button[aria-label="Share"]');
        const right = group.lastElementChild;
        if (share && share.parentElement) share.parentElement.insertBefore(dl, share);
        else if (right && right !== like) right.appendChild(dl);
        else group.appendChild(dl);
      }
      dl.setAttribute('data-xu-id', id);
      if (user) dl.setAttribute('data-xu-user', user);
    } else if (dl) {
      dl.remove();
    }
  }

  // ---------- DOM fallback for ads that slip through ----------
  // Every post lists "<id>-promoted" in its aria-labelledby, but only an ad
  // actually renders an element with that id (the small "Ad" label).
  function hideAdCells() {
    if (!settings.hideAds) return;
    for (const label of document.querySelectorAll('[id$="-promoted"]:not([data-xu-checked])')) {
      label.setAttribute('data-xu-checked', '');
      const art = label.closest('[role="article"]');
      if (!art) continue;
      const ids = (art.getAttribute('aria-labelledby') || '').split(/\s+/);
      if (!ids.includes(label.id)) continue;
      (art.closest('li') || art).setAttribute('data-xu-ad', '');
    }
  }

  // ---------- scanning ----------
  let queued = false;
  function scheduleScan(full) {
    if (full) document.querySelectorAll('[data-xu-checked]').forEach((n) => n.removeAttribute('data-xu-checked'));
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      for (const g of document.querySelectorAll('[role="group"]')) processGroup(g);
      hideAdCells();
    });
  }

  function start() {
    const style = document.createElement('style');
    style.textContent =
      'html[data-xu-hide-ads] [data-xu-ad]{display:none!important}' +
      '[data-engagement-action="xu-views"] button{cursor:default}';
    (document.head || document.documentElement).appendChild(style);
    document.documentElement.toggleAttribute('data-xu-hide-ads', !!settings.hideAds);
    new MutationObserver(() => scheduleScan(false))
      .observe(document.documentElement, { childList: true, subtree: true });
    scheduleScan(false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
