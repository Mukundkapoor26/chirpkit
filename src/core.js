// Chirpkit: shared state and helpers for the content scripts (isolated world).
(() => {
  'use strict';
  const XU = (window.XU = window.XU || {});

  XU.VERSION = (() => { try { return chrome.runtime.getManifest().version; } catch { return ''; } })();
  XU.SETTINGS_KEY = 'x-utility-settings';
  XU.DEFAULTS = { views: true, bookmarks: true, hideAds: true, hidePaid: false, download: true, transcript: true, card: true, country: false };
  XU.settings = { ...XU.DEFAULTS };
  try { XU.settings = { ...XU.DEFAULTS, ...JSON.parse(localStorage.getItem(XU.SETTINGS_KEY) || '{}') }; } catch { /* ignore */ }

  const listeners = [];
  XU.onChange = (fn) => listeners.push(fn);
  function applySettings(next) {
    XU.settings = { ...XU.DEFAULTS, ...next };
    try { localStorage.setItem(XU.SETTINGS_KEY, JSON.stringify(XU.settings)); } catch { /* ignore */ }
    listeners.forEach((fn) => fn(XU.settings));
  }
  try {
    chrome.storage.sync.get(XU.DEFAULTS, applySettings);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      const next = { ...XU.settings };
      let touched = false;
      for (const k in changes) if (k in XU.DEFAULTS) { next[k] = changes[k].newValue; touched = true; }
      if (touched) applySettings(next);
    });
  } catch { /* extension context gone */ }

  // ---------------------------------------------------------------- post data from inject.js
  /** post id -> { views?, videos?, clips?, quoted?, paid?, post? } */
  XU.tweets = new Map();
  const dataListeners = [];
  XU.onData = (fn) => dataListeners.push(fn);
  XU.changed = () => dataListeners.forEach((fn) => fn());
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data) return;
    if (e.data.__xUtility === 'tweets') {
      const data = e.data.data || {};
      for (const id in data) {
        const prev = XU.tweets.get(id) || {};
        const next = data[id];
        // A lighter copy of a post must not wipe the richer one.
        // X sends the same post several times (feed, replies, quotes), and some
        // copies leave fields out: a missing count keeps the last one seen.
        const merged = { ...prev, ...next };
        if (prev.post && next.post) {
          const post = { ...prev.post, ...next.post, counts: { ...prev.post.counts } };
          for (const k in next.post.counts) if (next.post.counts[k] != null) post.counts[k] = next.post.counts[k];
          if (!next.post.text && prev.post.text) post.text = prev.post.text;
          if (next.post.bookmarked == null) post.bookmarked = prev.post.bookmarked;
          merged.post = post;
        }
        XU.tweets.set(id, merged);
      }
      dataListeners.forEach((fn) => fn());
    } else if (e.data.__xUtilityRes) {
      const cb = pendingRpc.get(e.data.__xUtilityRes);
      if (cb) { pendingRpc.delete(e.data.__xUtilityRes); cb(e.data); }
    }
  });

  // Ask inject.js (page world) to run one of X's own queries.
  const pendingRpc = new Map();
  let rpcSeq = 0;
  XU.rpc = (type, args) => new Promise((resolve, reject) => {
    const rid = `xu-${Date.now()}-${++rpcSeq}`;
    const timer = setTimeout(() => { pendingRpc.delete(rid); reject(new Error('timeout')); }, 30000);
    pendingRpc.set(rid, (msg) => {
      clearTimeout(timer);
      if (msg.error) reject(new Error(msg.error)); else resolve(msg.result);
    });
    window.postMessage({ __xUtilityReq: type, rid, args }, location.origin);
  });

  // ---------------------------------------------------------------- helpers
  function trunc1(n) {
    const v = Math.floor(n * 10) / 10;
    return v % 1 === 0 ? String(v) : v.toFixed(1);
  }
  // Same rounding X uses: 2359 -> 2.3K, 17568 -> 17.5K, 123456 -> 123K
  XU.formatCount = (n) => {
    if (n == null || isNaN(n)) return '';
    if (n < 1000) return String(n);
    if (n < 100000) return trunc1(n / 1000) + 'K';
    if (n < 1000000) return Math.floor(n / 1000) + 'K';
    if (n < 100000000) return trunc1(n / 1000000) + 'M';
    if (n < 1000000000) return Math.floor(n / 1000000) + 'M';
    return trunc1(n / 1000000000) + 'B';
  };

  XU.el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  XU.icon = (path) => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    for (const [k, v] of [['fill', 'currentColor'], ['viewBox', '0 0 24 24'], ['display', 'flex'],
      ['role', 'img'], ['aria-hidden', 'true'], ['width', '1em'], ['height', '1em']]) svg.setAttribute(k, v);
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', path);
    svg.appendChild(p);
    return svg;
  };

  XU.ICONS = {
    views: 'M6 21H4V11h2zm4.66 0h-2V3h2zm4.67 0h-2v-7h2zM20 21h-2V8h2z',
    download: 'M11.99 16.5l-5.7-5.7 1.42-1.42 3.28 3.3V2h2v10.68l3.3-3.3 1.41 1.42-5.71 5.7zM21 15l-.02 3.51c0 1.38-1.12 2.49-2.5 2.49H5.5C4.11 21 3 19.88 3 18.5V15h2v3.5c0 .28.22.5.5.5h12.98c.28 0 .5-.22.5-.5L19 15h2z',
    check: 'M9.64 18.952l-5.55-4.861 1.317-1.504 3.951 3.459 8.459-10.948L19.4 6.32 9.64 18.952z',
    transcript: 'M5.5 4h13A2.5 2.5 0 0 1 21 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-11A2.5 2.5 0 0 1 5.5 4zm0 2a.5.5 0 0 0-.5.5v11c0 .28.22.5.5.5h13a.5.5 0 0 0 .5-.5v-11a.5.5 0 0 0-.5-.5zM7 10.5h3v2H7zm5 0h5v2h-5zM7 14h5v2H7zm7 0h3v2h-3z',
    image: 'M3 5.5C3 4.12 4.12 3 5.5 3h13C19.88 3 21 4.12 21 5.5v13c0 1.38-1.12 2.5-2.5 2.5h-13C4.12 21 3 19.88 3 18.5v-13zM5.5 5c-.28 0-.5.22-.5.5v9.09l3.5-3.5 4 4 2.5-2.5 4 4V5.5c0-.28-.22-.5-.5-.5h-13zM19 18.5l-4-4-2.5 2.5-4-4L5 16.41v2.09c0 .28.22.5.5.5h13c.28 0 .5-.22.5-.5zM16 9.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
  };

  XU.idFromHref = (h) => { const m = h && h.match(/\/status(?:es)?\/(\d+)/); return m ? m[1] : null; };
  XU.screenFromHref = (h) => { const m = h && h.match(/^\/([^/]+)\/status/); return m ? m[1] : null; };

  // Small toast at the top of the page, used for export progress and errors.
  let toastEl = null;
  let toastTimer = null;
  XU.toast = (text, { sticky = false } = {}) => {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.setAttribute('data-xu-toast', '');
      Object.assign(toastEl.style, {
        position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)', zIndex: 2147483646,
        background: '#1d9bf0', color: '#fff', font: '600 15px/1.3 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif',
        padding: '12px 18px', borderRadius: '999px', boxShadow: '0 8px 30px rgba(0,0,0,.25)', pointerEvents: 'none',
        transition: 'opacity .2s', maxWidth: '90vw', textAlign: 'center',
      });
      document.documentElement.appendChild(toastEl);
    }
    toastEl.textContent = text;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    if (!sticky) toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 3200);
  };
})();
