// X Utility: runs in the page's own JavaScript world (MAIN) at document_start.
//
// X's web app still receives the view count, the "promoted" flag and the video
// files for every post in its API responses; it just stopped drawing some of
// them. This script reads those responses as they arrive:
//   - drops promoted entries (ads) before X renders them, when "Hide ads" is on
//   - collects { views, videos, quoted post id } per post id and hands them to
//     content.js, which draws the views counter and the download button.
(() => {
  'use strict';
  if (window.__xUtilityInjected) return;
  window.__xUtilityInjected = true;

  const SETTINGS_KEY = 'x-utility-settings';
  const API_RE = /\/i\/api\/graphql\/|api\.x\.com\/graphql\/|\/graphql\/[^/]+\/[A-Za-z]+/;

  function settings() {
    try {
      return Object.assign({ views: true, hideAds: true, download: true },
        JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
    } catch {
      return { views: true, hideAds: true, download: true };
    }
  }

  // ---------- ads ----------
  function entryId(e) {
    return String(e.entryId || e.entry_id || '');
  }
  function hasPromoted(c) {
    return !!(c && (c.promotedMetadata || c.promoted_metadata));
  }
  function isPromotedEntry(e) {
    if (!e || typeof e !== 'object') return false;
    if (/^promoted/i.test(entryId(e))) return true;
    const c = e.content || e.item || {};
    const ic = c.itemContent || c.item_content || (c.item && (c.item.itemContent || c.item.item_content));
    return hasPromoted(ic) || hasPromoted(c);
  }
  // Walk the response and filter every array of timeline entries / module items.
  function stripAds(node) {
    let removed = 0;
    (function walk(o) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) {
        for (let i = o.length - 1; i >= 0; i--) {
          const it = o[i];
          if (it && typeof it === 'object' && (it.entryId || it.entry_id) && isPromotedEntry(it)) {
            o.splice(i, 1);
            removed++;
          } else {
            walk(it);
          }
        }
        return;
      }
      for (const k in o) walk(o[k]);
    })(node);
    return removed;
  }

  // ---------- views + videos ----------
  function unwrapTweet(r) {
    if (!r) return null;
    if (r.result) r = r.result;
    if (r && r.tweet && !r.rest_id) r = r.tweet; // TweetWithVisibilityResults
    return r && r.rest_id ? r : null;
  }
  function bestMp4(videoInfo) {
    const mp4s = (videoInfo.variants || []).filter(v => v.content_type === 'video/mp4' && v.url);
    if (!mp4s.length) return null;
    mp4s.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    return mp4s[0].url;
  }
  const SKIP_KEYS = new Set(['quoted_tweet_results', 'retweeted_status_result', 'quotedRefResult']);
  function videosOf(tweet) {
    const out = [];
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 25) return;
      if (o !== tweet && o.__typename === 'Tweet') return; // another post's media
      if (o.video_info && o.video_info.variants) {
        const url = bestMp4(o.video_info);
        if (url && !out.includes(url)) out.push(url);
        return;
      }
      for (const k in o) if (!SKIP_KEYS.has(k)) walk(o[k], depth + 1);
    })(tweet, 0);
    return out;
  }
  function collect(json) {
    const found = {};
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 60) return;
      if (typeof o.rest_id === 'string' && (o.__typename === 'Tweet' || o.views || o.__isTweetResult)) {
        const rec = {};
        const c = o.views && o.views.count;
        if (c != null && c !== '') rec.views = Number(c);
        const vids = videosOf(o);
        if (vids.length) rec.videos = vids;
        const q = unwrapTweet(o.quoted_tweet_results);
        if (q) rec.quoted = q.rest_id;
        if (Object.keys(rec).length) found[o.rest_id] = Object.assign(found[o.rest_id] || {}, rec);
      }
      for (const k in o) walk(o[k], depth + 1);
    })(json, 0);
    return found;
  }

  // Returns the (possibly modified) JSON, or null if nothing changed.
  function handle(json) {
    const s = settings();
    const data = collect(json);
    if (Object.keys(data).length) {
      window.postMessage({ __xUtility: 'tweets', data }, location.origin);
    }
    if (s.hideAds && stripAds(json) > 0) return json;
    return null;
  }

  // ---------- fetch ----------
  const origFetch = window.fetch;
  if (origFetch) {
    window.fetch = async function (...args) {
      const res = await origFetch.apply(this, args);
      try {
        const input = args[0];
        const url = typeof input === 'string' ? input : (input && input.url) || String(input);
        if (!API_RE.test(url) || !res.ok) return res;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('json')) return res;
        const text = await res.clone().text();
        const changed = handle(JSON.parse(text));
        if (!changed) return res;
        const out = new Response(JSON.stringify(changed), {
          status: res.status,
          statusText: res.statusText,
          headers: res.headers,
        });
        Object.defineProperty(out, 'url', { value: res.url });
        return out;
      } catch {
        return res;
      }
    };
  }

  // ---------- XMLHttpRequest ----------
  const XHR = XMLHttpRequest.prototype;
  const origOpen = XHR.open;
  const textDesc = Object.getOwnPropertyDescriptor(XHR, 'responseText');
  const respDesc = Object.getOwnPropertyDescriptor(XHR, 'response');

  XHR.open = function (method, url) {
    const xhr = this;
    if (API_RE.test(String(url)) && textDesc && respDesc) {
      let done = false;
      let modified = null; // modified JSON object
      const process = () => {
        if (done || xhr.readyState !== 4) return;
        done = true;
        try {
          const type = xhr.responseType;
          let json;
          if (type === '' || type === 'text') json = JSON.parse(textDesc.get.call(xhr));
          else if (type === 'json') json = respDesc.get.call(xhr);
          else return;
          if (json && typeof json === 'object') modified = handle(json);
        } catch { /* not JSON */ }
      };
      Object.defineProperty(xhr, 'responseText', {
        configurable: true,
        get() {
          process();
          return modified ? JSON.stringify(modified) : textDesc.get.call(xhr);
        },
      });
      Object.defineProperty(xhr, 'response', {
        configurable: true,
        get() {
          process();
          if (!modified) return respDesc.get.call(xhr);
          return xhr.responseType === 'json' ? modified : JSON.stringify(modified);
        },
      });
      xhr.addEventListener('readystatechange', process);
    }
    return origOpen.apply(this, arguments);
  };
})();
