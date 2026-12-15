// Chirpkit: runs in the page's own JavaScript world (MAIN), next to inject.js.
//
// A second source of view and bookmark counts that needs no network hook.
// X's React components hold each post's counts and views in their props, so
// the action bars on screen can be read directly. This keeps the numbers coming
// when another extension replaces fetch, when Chirpkit was installed into an
// already-open tab, or when X changes how it loads data.
(() => {
  'use strict';
  // The newest copy wins: after an update, a fresh copy is started in open
  // tabs and the old one stops.
  const me = {};
  window.__xUtilityProps = me;
  let observer = null;
  const ORIGIN = location.origin;
  const propsSeen = new Map(); // id -> last signature sent
  function tweetIdOf(o) {
    if (typeof o.rest_id === 'string') return o.rest_id;
    if (typeof o.__id === 'string') {
      try { const m = /^Tweet:(\d+)$/.exec(atob(o.__id)); if (m) return m[1]; } catch { /* not base64 */ }
    }
    return null;
  }
  function propsTweet(p) {
    // The post object sits on the props of the bar or one of its parents,
    // sometimes one or two elements down (children / reply slots).
    const stack = [[p, 0]];
    while (stack.length) {
      const [o, d] = stack.pop();
      if (!o || typeof o !== 'object') continue;
      if ((o.counts || o.views) && tweetIdOf(o)) return o;
      if (d >= 3) continue;
      for (const k of ['tweet', 'reply', 'props', 'children', 'post']) {
        const v = o[k];
        if (Array.isArray(v)) v.forEach((x) => stack.push([x, d + 1]));
        else if (v && typeof v === 'object') stack.push([v, d + 1]);
      }
    }
    return null;
  }
  function readBars() {
    if (window.__xUtilityProps !== me) { if (observer) observer.disconnect(); return; }
    const data = {};
    for (const g of document.querySelectorAll('[role="group"]')) {
      const fk = Object.keys(g).find((k) => k.startsWith('__reactFiber$'));
      let f = fk && g[fk];
      let t = null;
      for (let i = 0; f && i < 10 && !t; i++, f = f.return) t = propsTweet(f.memoizedProps);
      if (!t) continue;
      const id = tweetIdOf(t);
      const rec = {};
      const v = t.views && t.views.count;
      if (v != null && v !== '') rec.views = Number(v);
      const c = t.counts || t.legacy;
      // Only the first bookmark count seen: X updates its own copy when you
      // bookmark, and content.js already adds your own click on top.
      // An edited post shows its counts from before the edit added in, as X does.
      const prev = (t.previous_counts && t.previous_counts.bookmark_count) || 0;
      if (c && c.bookmark_count != null && !propsSeen.has(id)) rec.post = { counts: { bookmarks: c.bookmark_count + prev } };
      if (!Object.keys(rec).length) continue;
      const sig = String(rec.views);
      if (propsSeen.get(id) === sig && !rec.post) continue; // nothing new
      propsSeen.set(id, sig);
      data[id] = rec;
    }
    if (Object.keys(data).length) window.postMessage({ __xUtility: 'tweets', data }, ORIGIN);
  }
  let barsQueued = false;
  function queueBars() {
    if (barsQueued) return;
    barsQueued = true;
    setTimeout(() => { barsQueued = false; try { readBars(); } catch { /* ignore */ } }, 200);
  }
  function startBars() {
    observer = new MutationObserver(queueBars);
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
    queueBars();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startBars, { once: true });
  else startBars();
})();
