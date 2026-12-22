// Chirpkit: runs in the page's own JavaScript world (MAIN) at document_start.
//
// X's web app receives each post's view count, video files, "promoted" flag and
// paid-partnership flag, but no longer draws some of them. This script reads
// that data from two places:
//   1. API responses (fetch + XMLHttpRequest), as the feed loads and scrolls.
//   2. The first screen of a cold page load, which X streams into the HTML as
//      inline <script> tags ($R[n]={kind:0,value:"{\"data\":…}"}) instead of
//      fetching it. Those scripts delete themselves, so they are read as they arrive.
// It hands per-post records to content.js, removes promoted entries from API
// responses when "Hide ads" is on, and answers two lookups for content.js
// (account country, bookmark pages) by replaying X's own requests.
(() => {
  'use strict';
  if (window.__xUtilityInjected) return;
  window.__xUtilityInjected = '1.1.0';

  const SETTINGS_KEY = 'x-utility-settings';
  const DEFAULTS = { views: true, bookmarks: true, hideAds: true, hidePaid: false, download: true, transcript: true, card: true, country: false };
  const ORIGIN = location.origin;

  function settings() {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
  }

  // ---------------------------------------------------------------- post records
  function unwrapTweet(r) {
    if (!r) return null;
    if (r.result) r = r.result;
    if (r && r.tweet && !r.rest_id) r = r.tweet; // TweetWithVisibilityResults
    return r && r.rest_id && r.__typename !== 'TweetTombstone' ? r : null;
  }
  function unwrapUser(r) {
    if (!r) return null;
    if (r.result) r = r.result;
    return r && (r.core || r.legacy) ? r : null;
  }
  function bestMp4(videoInfo) {
    const mp4s = (videoInfo.variants || []).filter((v) => v.content_type === 'video/mp4' && v.url);
    if (!mp4s.length) return null;
    mp4s.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    return mp4s[0].url;
  }
  const SKIP_KEYS = new Set(['quoted_tweet_results', 'retweeted_status_result', 'quotedRefResult']);
  // [{ url: best mp4, hls: playlist (lists the captions), ms: length }]
  function clipsOf(tweet) {
    const out = [];
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 25) return;
      if (o !== tweet && o.__typename === 'Tweet') return; // another post's media
      if (o.video_info && o.video_info.variants) {
        const url = bestMp4(o.video_info);
        const list = o.video_info.variants.find((v) => /mpegurl/i.test(v.content_type || '') && v.url);
        if (url && !out.some((c) => c.url === url)) out.push({ url, hls: (list && list.url) || null, ms: o.video_info.duration_millis || 0 });
        return;
      }
      for (const k in o) if (!SKIP_KEYS.has(k)) walk(o[k], depth + 1);
    })(tweet, 0);
    return out;
  }
  function decodeEntities(s) {
    return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }
  function textOf(t) {
    const note = t.note_tweet && t.note_tweet.note_tweet_results && t.note_tweet.note_tweet_results.result;
    let text = note && note.text;
    if (!text) {
      const full = (t.details && t.details.full_text) || (t.legacy && t.legacy.full_text) || '';
      const range = (t.details && t.details.display_text_range) || (t.legacy && t.legacy.display_text_range);
      text = range ? Array.from(full).slice(range[0], range[1]).join('') : full;
    }
    const urls = [].concat(
      (t.legacy && t.legacy.entities && t.legacy.entities.urls) || [],
      t.url_entities || [],
      (note && note.entity_set && note.entity_set.urls) || []
    );
    for (const u of urls) {
      if (u && u.url && (u.expanded_url || u.display_url)) {
        text = text.split(u.url).join(u.expanded_url || u.display_url);
      }
    }
    text = text.replace(/\s*https:\/\/t\.co\/\w+\s*$/, ''); // trailing media link
    return decodeEntities(text).trim();
  }
  function mediaOf(t) {
    const list = t.media_entities2 ||
      (t.legacy && t.legacy.extended_entities && t.legacy.extended_entities.media) ||
      (t.legacy && t.legacy.entities && t.legacy.entities.media) || [];
    const out = [];
    for (const m of list) {
      if (!m || !m.media_url_https) continue;
      const w = m.original_info && m.original_info.width;
      const h = m.original_info && m.original_info.height;
      if (m.type === 'photo') out.push({ type: 'photo', url: m.media_url_https, w, h });
      else if (m.video_info) out.push({ type: m.type || 'video', url: bestMp4(m.video_info), thumb: m.media_url_https, w, h });
    }
    return out;
  }
  function verifiedOf(u) {
    const v = u.verification || {};
    const type = v.verified_type || (u.legacy && u.legacy.verified_type);
    if (type === 'Business') return 'gold';
    if (type === 'Government') return 'gray';
    if (v.is_blue_verified || u.is_blue_verified) return 'blue';
    return null;
  }
  function postOf(t) {
    const u = unwrapUser(t.core && t.core.user_results) || {};
    // X sends counts in t.counts (newer responses) or t.legacy (older ones),
    // and a response can carry some fields in one and the rest in the other.
    const cs = [t.counts, t.legacy].filter(Boolean);
    // An edited post: X shows the counts from before the edit added in.
    const pc = t.previous_counts || {};
    const c = new Proxy({}, {
      get: (_, k) => {
        for (const o of cs) if (o[k] != null) return typeof o[k] === 'number' && typeof pc[k] === 'number' ? o[k] + pc[k] : o[k];
        return undefined;
      },
    });
    const created = (t.details && t.details.created_at_ms) ||
      (t.legacy && t.legacy.created_at ? Date.parse(t.legacy.created_at) : null);
    return {
      text: textOf(t),
      createdAt: created || null,
      author: {
        name: (u.core && u.core.name) || (u.legacy && u.legacy.name) || '',
        screen: (u.core && u.core.screen_name) || (u.legacy && u.legacy.screen_name) || '',
        avatar: (u.avatar && u.avatar.image_url) || (u.legacy && u.legacy.profile_image_url_https) || '',
        verified: verifiedOf(u),
      },
      counts: {
        replies: c.reply_count ?? null,
        reposts: c.retweet_count ?? null,
        likes: c.favorite_count ?? null,
        quotes: c.quote_count ?? null,
        bookmarks: c.bookmark_count ?? null,
      },
      bookmarked: typeof c.bookmarked === 'boolean' ? c.bookmarked : null,
      media: mediaOf(t),
    };
  }
  // One record per post: { views, videos, clips, quoted, paid, post }
  function recordOf(t) {
    const rec = {};
    const c = t.views && t.views.count;
    if (c != null && c !== '') rec.views = Number(c);
    const vids = clipsOf(t);
    if (vids.length) rec.videos = vids.map((c) => c.url);
    if (vids.some((c) => c.hls)) rec.clips = vids.filter((c) => c.hls);
    const q = unwrapTweet(t.quoted_tweet_results);
    if (q) rec.quoted = q.rest_id;
    const cd = t.content_disclosure && t.content_disclosure.advertising_disclosure;
    if (cd && cd.is_paid_promotion) rec.paid = true;
    if (t.counts || t.details || (t.legacy && t.legacy.full_text)) rec.post = postOf(t);
    return rec;
  }
  function collect(json) {
    const found = {};
    (function walk(o, depth) {
      if (!o || typeof o !== 'object' || depth > 60) return;
      if (typeof o.rest_id === 'string' && (o.__typename === 'Tweet' || o.views || o.__isTweetResult)) {
        const rec = recordOf(o);
        if (Object.keys(rec).length) found[o.rest_id] = Object.assign(found[o.rest_id] || {}, rec);
      }
      for (const k in o) walk(o[k], depth + 1);
    })(json, 0);
    return found;
  }
  function emit(json) {
    try {
      const data = collect(json);
      if (Object.keys(data).length) window.postMessage({ __xUtility: 'tweets', data }, ORIGIN);
    } catch { /* ignore */ }
  }

  // ---------------------------------------------------------------- ads
  function entryId(e) { return String(e.entryId || e.entry_id || ''); }
  function hasPromoted(c) { return !!(c && (c.promotedMetadata || c.promoted_metadata)); }
  function isPromotedEntry(e) {
    if (!e || typeof e !== 'object') return false;
    if (/^promoted/i.test(entryId(e))) return true;
    const c = e.content || e.item || {};
    const ic = c.itemContent || c.item_content || (c.item && (c.item.itemContent || c.item.item_content));
    return hasPromoted(ic) || hasPromoted(c);
  }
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
          } else walk(it);
        }
        return;
      }
      for (const k in o) walk(o[k]);
    })(node);
    return removed;
  }
  // Returns modified JSON, or null if unchanged.
  function handle(json) {
    emit(json);
    if (settings().hideAds && stripAds(json) > 0) return json;
    return null;
  }

  // ---------------------------------------------------------------- learning X's own requests
  // Query ids, variables and auth headers rotate with X's deploys, so they are
  // learned from X's own requests. The values below are only a starting point.
  const net = {
    headers: null,
    // Relay "provider" flags X sends with every query. A query that X hasn't
    // made yet in this tab (e.g. bookmarks) borrows them from the others.
    flags: {},
    base: 'https://api.x.com',
    ops: {
      AboutAccountQuery: { id: 'ysRHzREnu4E91WyHK0TzZw', vars: { __relay_internal__pv__xclientsfeaturesappviewerisloggedinrelayprovider: true } },
      BookmarkTimeline: { id: 'CA40p6C8NWX5FBoB_fkV8Q', vars: { count: 20 } },
      TweetResultByRestId: { id: 'xBkKE4nKrQakPeV3-kd3Kg', vars: {} },
    },
  };
  const GQL_RE = /^(https:\/\/[^/]+)(?:\/i\/api)?\/graphql\/([^/?]+)\/([A-Za-z_]+)/;
  function plainHeaders(h) {
    if (!h) return {};
    const out = {};
    if (typeof h.forEach === 'function' && !Array.isArray(h)) h.forEach((v, k) => { out[k.toLowerCase()] = v; });
    else if (Array.isArray(h)) h.forEach(([k, v]) => { out[String(k).toLowerCase()] = v; });
    else for (const k in h) out[k.toLowerCase()] = h[k];
    return out;
  }
  function noteRequest(url, headers) {
    const m = GQL_RE.exec(url);
    if (!m) return;
    const h = plainHeaders(headers);
    if (h.authorization) {
      delete h['x-client-transaction-id'];
      delete h['content-length'];
      net.headers = h;
      net.base = m[1];
    }
    try {
      const vars = JSON.parse(new URL(url).searchParams.get('variables') || 'null');
      if (vars && typeof vars === 'object') {
        net.ops[m[3]] = { id: m[2], vars, learned: true };
        for (const k in vars) if (k.startsWith('__relay_internal__pv__')) net.flags[k] = vars[k];
      }
    } catch { /* POST bodies etc. */ }
  }
  function csrf() {
    const m = document.cookie.match(/(?:^|;\s*)ct0=([^;]+)/);
    return m ? m[1] : '';
  }
  async function waitForHeaders() {
    for (let i = 0; i < 50 && !net.headers; i++) await new Promise((r) => setTimeout(r, 200));
    if (!net.headers) throw new Error('not-ready');
  }
  async function gql(op, vars) {
    await waitForHeaders();
    const known = net.ops[op];
    const v = { ...(known.learned ? {} : net.flags), ...(known.vars || {}), ...vars };
    const headers = { ...net.headers, 'x-csrf-token': csrf() || net.headers['x-csrf-token'] };
    const send = () => origFetch.call(window,
      `${net.base}/graphql/${known.id}/${op}?variables=${encodeURIComponent(JSON.stringify(v))}`,
      { headers, credentials: 'include' });
    let res = await send();
    if (res.status === 422) {
      // A flag X added since; fill in whatever it says is missing, once.
      const body = await res.clone().json().catch(() => null);
      let added = false;
      for (const e of (body && body.errors) || []) {
        const name = e.path && e.path[0] === 'variable' && e.path[1];
        if (name && !(name in v)) { v[name] = false; added = true; }
      }
      if (added) res = await send();
    }
    const rate = {
      remaining: Number(res.headers.get('x-rate-limit-remaining')),
      reset: Number(res.headers.get('x-rate-limit-reset')) * 1000 || 0,
    };
    if (res.status === 429) return { rateLimited: true, rate };
    if (!res.ok) throw new Error('http-' + res.status);
    return { json: await res.json(), rate };
  }

  async function aboutAccount(screenName) {
    const r = await gql('AboutAccountQuery', { screenName });
    if (r.rateLimited) return { rateLimited: true, rate: r.rate };
    const u = r.json && r.json.data && r.json.data.user_result_by_screen_name && r.json.data.user_result_by_screen_name.result;
    const about = (u && u.about_profile) || {};
    return { country: about.account_based_in || null, rate: r.rate };
  }

  async function bookmarksPage(cursor) {
    const vars = {};
    if (cursor) vars.cursor = cursor;
    const r = await gql('BookmarkTimeline', vars);
    if (r.rateLimited) return { rateLimited: true, rate: r.rate };
    const tl = r.json && r.json.data && r.json.data.bookmark_timeline_v2 && r.json.data.bookmark_timeline_v2.timeline;
    const posts = [];
    let next = null;
    for (const ins of (tl && tl.instructions) || []) {
      for (const e of ins.entries || []) {
        const c = e.content || {};
        if (c.cursor_type === 'Bottom' || c.cursorType === 'Bottom') { next = c.value; continue; }
        const ic = c.itemContent || c.item_content;
        const t = ic && unwrapTweet(ic.tweet_results);
        if (!t) continue;
        const rec = recordOf(t);
        if (rec.post) posts.push({ id: t.rest_id, views: rec.views ?? null, ...rec.post });
      }
    }
    emit(r.json);
    return { posts, next };
  }

  // One post with its full counts. Profile timelines send some posts without
  // bookmark_count; this fills it in. The answer goes through emit() like any
  // other response X gets.
  async function tweetById(restId) {
    const r = await gql('TweetResultByRestId', { restId });
    if (r.rateLimited) return { rateLimited: true, rate: r.rate };
    emit(r.json);
    return { ok: true, rate: r.rate };
  }

  // Requests from content.js
  window.addEventListener('message', async (e) => {
    if (e.source !== window || !e.data || !e.data.__xUtilityReq) return;
    const { __xUtilityReq: type, rid, args } = e.data;
    let result = null;
    let error = null;
    try {
      if (type === 'country') result = await aboutAccount(args.screenName);
      else if (type === 'bookmarks') result = await bookmarksPage(args.cursor);
      else if (type === 'tweet') result = await tweetById(args.id);
    } catch (err) {
      error = String((err && err.message) || err);
    }
    window.postMessage({ __xUtilityRes: rid, result, error }, ORIGIN);
  });

  // ---------------------------------------------------------------- fetch
  const API_RE = /\/i\/api\/|api\.x\.com\/|\/graphql\//;
  const origFetch = window.fetch;
  window.fetch = async function (...args) {
    const input = args[0];
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    if (API_RE.test(url)) {
      try { noteRequest(url, (args[1] && args[1].headers) || (input && input.headers)); } catch { /* ignore */ }
    }
    const res = await origFetch.apply(this, args);
    try {
      if (!API_RE.test(url) || !res.ok) return res;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('json')) return res;
      const text = await res.clone().text();
      const changed = handle(JSON.parse(text));
      if (!changed) return res;
      const out = new Response(JSON.stringify(changed), { status: res.status, statusText: res.statusText, headers: res.headers });
      Object.defineProperty(out, 'url', { value: res.url });
      return out;
    } catch {
      return res;
    }
  };

  // ---------------------------------------------------------------- XMLHttpRequest
  const XHR = XMLHttpRequest.prototype;
  const origOpen = XHR.open;
  const origSetHeader = XHR.setRequestHeader;
  const origSend = XHR.send;
  const textDesc = Object.getOwnPropertyDescriptor(XHR, 'responseText');
  const respDesc = Object.getOwnPropertyDescriptor(XHR, 'response');

  XHR.setRequestHeader = function (k, v) {
    if (this.__xuHeaders) this.__xuHeaders[k] = v;
    return origSetHeader.apply(this, arguments);
  };
  XHR.send = function () {
    if (this.__xuUrl) { try { noteRequest(this.__xuUrl, this.__xuHeaders); } catch { /* ignore */ } }
    return origSend.apply(this, arguments);
  };
  XHR.open = function (method, url) {
    const xhr = this;
    if (API_RE.test(String(url)) && textDesc && respDesc) {
      xhr.__xuUrl = new URL(String(url), location.href).href;
      xhr.__xuHeaders = {};
      let done = false;
      let modified = null;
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
        get() { process(); return modified ? JSON.stringify(modified) : textDesc.get.call(xhr); },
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

  // ---------------------------------------------------------------- server-rendered first screen
  // Pulls every `value:"{...}"` JSON string out of a streamed inline script.
  function payloadsIn(src) {
    const out = [];
    const re = /value:"\{/g;
    let m;
    while ((m = re.exec(src))) {
      let i = m.index + 7;
      let s = '';
      while (i < src.length) {
        const ch = src[i];
        if (ch === '\\') { s += ch + src[i + 1]; i += 2; continue; }
        if (ch === '"') break;
        s += ch;
        i++;
      }
      re.lastIndex = i;
      try {
        const str = JSON.parse('"' + s.replace(/\\x([0-9a-fA-F]{2})/g, '\\u00$1').replace(/\\'/g, "'") + '"');
        out.push(JSON.parse(str));
      } catch { /* incomplete or not JSON */ }
    }
    return out;
  }
  const pending = new Set();
  const done = new WeakSet();
  function flush() {
    for (const s of pending) {
      const complete = !s.isConnected || s.nextSibling || document.readyState !== 'loading';
      if (!complete) continue;
      pending.delete(s);
      if (done.has(s)) continue;
      done.add(s);
      const src = s.textContent || '';
      if (src.indexOf('rest_id') < 0) continue;
      for (const json of payloadsIn(src)) emit(json);
    }
    if (pending.size) setTimeout(flush, 30);
  }
  const ssr = new MutationObserver((records) => {
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeName === 'SCRIPT' && !n.src) pending.add(n);
      }
    }
    if (pending.size) setTimeout(flush, 0);
  });
  ssr.observe(document, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => { flush(); setTimeout(() => ssr.disconnect(), 3000); }, { once: true });
})();
