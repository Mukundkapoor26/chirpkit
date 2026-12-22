// Chirpkit: draws into X's pages (isolated world).
//   - views counter in each post's action bar (X's own classes and bar-chart icon)
//   - media download, transcript and save-as-image buttons next to Share
//   - hides ads and, if chosen, paid partnerships
//   - "Account based in" flag next to the author's @handle
(() => {
  'use strict';
  const XU = window.XU;
  const { el, icon, ICONS, formatCount } = XU;

  // ---------------------------------------------------------------- finding a post
  function articleOf(group) {
    return group.closest('[role="article"][data-href]');
  }
  // { id, user } for the post that owns this action bar.
  function postFor(group) {
    const art = articleOf(group);
    if (art) {
      const h = art.getAttribute('data-href');
      return { id: XU.idFromHref(h), user: XU.screenFromHref(h) };
    }
    // The focused post on a /status/ page has no data-href wrapper. Its id is
    // the one in the address bar: links inside it can belong to a quoted post.
    if (XU.idFromHref(location.pathname)) {
      return { id: XU.idFromHref(location.pathname), user: XU.screenFromHref(location.pathname) };
    }
    const box = group.closest('article') || group.parentElement;
    if (box) {
      for (const a of box.querySelectorAll('a[href*="/status/"]')) {
        if (a.closest('[role="article"][data-href]')) continue; // a quoted post
        if (!a.querySelector('time')) continue; // the post's own date link, not a quote or a card
        const h = a.getAttribute('href');
        if (XU.idFromHref(h)) return { id: XU.idFromHref(h), user: XU.screenFromHref(h) };
      }
    }
    return { id: XU.idFromHref(location.pathname), user: XU.screenFromHref(location.pathname) };
  }
  // On an opened post X still puts "N views" in the bar's aria-label.
  function viewsFromAria(group) {
    const m = (group.getAttribute('aria-label') || '').match(/([\d,.\s]+)\s+views?\b/i);
    return m ? Number(m[1].replace(/[^\d]/g, '')) : null;
  }
  // Full-size photo: X serves the original with name=orig.
  function photoUrl(u) {
    const m = /^(https:\/\/pbs\.twimg\.com\/media\/[\w-]+)\.(jpg|jpeg|png|webp)$/.exec(u || '');
    return m ? `${m[1]}?format=${m[2] === 'jpeg' ? 'jpg' : m[2]}&name=orig` : null;
  }
  function ownMedia(t) {
    if (!t) return [];
    const photos = ((t.post && t.post.media) || []).filter((m) => m.type === 'photo').map((m) => photoUrl(m.url)).filter(Boolean);
    return [...(t.videos || []), ...photos];
  }
  // Videos and photos of the post, or of the post it quotes when it has none.
  function mediaFor(id) {
    const t = id && XU.tweets.get(id);
    if (!t) return [];
    const own = ownMedia(t);
    if (own.length) return own;
    return ownMedia(t.quoted && XU.tweets.get(t.quoted));
  }
  function downloadLabel(urls) {
    const vids = urls.filter((u) => u.includes('video.twimg.com')).length;
    const pics = urls.length - vids;
    if (!pics) return vids > 1 ? 'Download videos' : 'Download video';
    if (!vids) return pics > 1 ? `Download ${pics} photos` : 'Download photo';
    return 'Download media';
  }

  // ---------------------------------------------------------------- buttons, built from X's own classes
  function buildViews(group) {
    const replySlot = group.querySelector('[data-engagement-action="reply"]');
    const replyBtn = replySlot && replySlot.querySelector('button');
    const slot = el('div', replySlot ? replySlot.className : 'min-w-0 flex-1');
    slot.setAttribute('data-engagement-action', 'xu-views');
    const btn = el('button', (replyBtn && replyBtn.className) || 'group x-engagement-button transition-colors hover:text-brand text-secondary');
    btn.type = 'button';
    const pillSrc = replyBtn && replyBtn.querySelector('.x-engagement-pill');
    const pill = el('span', (pillSrc && pillSrc.className) || 'x-engagement-pill h-9 px-2.5 [&>:first-child]:size-[18.75px] before:bg-brand/10');
    pill.appendChild(icon(ICONS.views));
    const wrap = el('span', 'inline-flex overflow-hidden');
    const inner = el('span', 'inline-flex tabular-nums text-subtext2 ps-1');
    const count = el('span', 'x-animated-count-visual');
    count.dir = 'ltr';
    inner.appendChild(count);
    wrap.appendChild(inner);
    pill.appendChild(wrap);
    btn.appendChild(pill);
    slot.appendChild(btn);
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
    return slot;
  }

  function buildIconButton(group, attr, label, path, onClick) {
    const ref = group.querySelector('button[aria-label="Share"]') || group.querySelector('button[aria-label="Bookmark"]');
    const btn = el('button', (ref && ref.className) || 'group x-engagement-button transition-colors hover:text-brand text-secondary');
    btn.type = 'button';
    btn.setAttribute(attr, '');
    btn.setAttribute('aria-label', label);
    btn.title = label;
    const pillSrc = ref && ref.querySelector('.x-engagement-pill');
    const pill = el('span', (pillSrc && pillSrc.className) || 'x-engagement-pill h-9 [&>:first-child]:size-[18.75px] before:bg-brand/10 w-9 justify-center px-0');
    pill.appendChild(icon(path));
    btn.appendChild(pill);
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); onClick(btn); });
    return btn;
  }
  function placeBeforeShare(group, node) {
    const share = group.querySelector('button[aria-label="Share"]');
    if (share && share.parentElement) share.parentElement.insertBefore(node, share);
    else (group.lastElementChild || group).appendChild(node);
  }

  function onDownload(btn) {
    const id = btn.getAttribute('data-xu-id');
    const user = btn.getAttribute('data-xu-user') || 'x';
    const urls = mediaFor(id);
    if (!urls.length) return;
    try {
      chrome.runtime.sendMessage({ type: 'x-utility-download', id, user, urls });
    } catch {
      urls.forEach((u) => window.open(u, '_blank', 'noopener'));
    }
    const path = btn.querySelector('path');
    path.setAttribute('d', ICONS.check);
    setTimeout(() => path.setAttribute('d', ICONS.download), 1800);
  }

  function onCard(btn) {
    const id = btn.getAttribute('data-xu-id');
    const t = XU.tweets.get(id);
    if (t && t.post && XU.openCard) XU.openCard(id);
  }

  function onTranscript(btn) {
    XU.openTranscript(btn.getAttribute('data-xu-id'), btn);
  }

  // ---------------------------------------------------------------- bookmark count
  // X's bookmark button is an icon-only pill. The count goes inside it, in the
  // same markup X uses for the like count, and follows the button when you
  // bookmark or unbookmark.
  const BM_ICON_ONLY = ['w-9', 'justify-center', 'px-0'];
  function bookmarkCount(group, t, on, id) {
    const btn = group.querySelector('[data-engagement-action="bookmark"] button') ||
      group.querySelector('button[aria-label="Bookmark"], button[aria-label="Bookmarked"], button[aria-label="Remove Bookmark"]');
    if (!btn) return;
    const pill = btn.querySelector('.x-engagement-pill');
    if (!pill) return;
    const own = pill.querySelector(':scope > [data-xu-bm]');
    // X already shows a number here (some opened posts do): leave it alone.
    const native = !own && pill.querySelector('.x-animated-count-visual');
    const base = t && t.post && t.post.counts && t.post.counts.bookmarks;
    // A post that arrived without its bookmark count: ask X for it once.
    if (on && !native && typeof base !== 'number') fetchCounts(id);
    if (!on || native || typeof base !== 'number') {
      if (own) {
        own.remove();
        pill.classList.add(...BM_ICON_ONLY);
        pill.classList.remove('px-2.5');
        btn.removeAttribute('title');
      }
      return;
    }
    const pressed = btn.getAttribute('aria-pressed') === 'true' || /^(Bookmarked|Remove)/.test(btn.getAttribute('aria-label') || '');
    // What the count already includes: X's own flag, else the state when first seen.
    if (!btn.hasAttribute('data-xu-bm-base')) {
      const was = t.post.bookmarked;
      btn.setAttribute('data-xu-bm-base', String(typeof was === 'boolean' ? was : pressed));
    }
    const wasIn = btn.getAttribute('data-xu-bm-base') === 'true';
    const n = Math.max(0, base + (pressed ? 1 : 0) - (wasIn ? 1 : 0));
    let wrap = own;
    if (!wrap) {
      wrap = el('span', 'inline-flex overflow-hidden');
      wrap.setAttribute('data-xu-bm', '');
      const inner = el('span', 'inline-flex tabular-nums text-subtext2 ps-1');
      const count = el('span', 'x-animated-count-visual');
      count.dir = 'ltr';
      inner.appendChild(count);
      wrap.appendChild(inner);
      pill.appendChild(wrap);
    }
    if (pill.classList.contains('w-9')) {
      pill.classList.remove(...BM_ICON_ONLY);
      pill.classList.add('px-2.5');
    }
    const count = wrap.querySelector('.x-animated-count-visual');
    const text = n ? formatCount(n) : '';
    if (count.textContent !== text) count.textContent = text;
    const title = `${n.toLocaleString()} Bookmarks`;
    if (btn.title !== title) btn.title = title;
  }

  // Posts that arrived without their bookmark count, or without their text and
  // media (only the counts read from the page), fetched one at a time, once each.
  const countAsked = new Set();
  const countQueue = [];
  let countRunning = false, countPausedUntil = 0;
  const COUNT_LIMIT = 150; // per tab: the query is cheap, but stay well under X's limits
  // Complete: the post's full record (text and media) and its bookmark count.
  function hasCount(id) {
    const t = XU.tweets.get(id);
    return !!(t && t.post && t.post.text != null && t.post.counts && typeof t.post.counts.bookmarks === 'number');
  }
  function fetchCounts(id) {
    if (!id || countAsked.has(id) || countAsked.size >= COUNT_LIMIT) return;
    countAsked.add(id);
    // Give the page reader (props.js) a moment first: it usually has the number.
    setTimeout(() => { if (!hasCount(id)) { countQueue.push(id); runCounts(); } }, 1500);
  }
  async function runCounts() {
    if (countRunning) return;
    countRunning = true;
    try {
      while (countQueue.length) {
        const wait = countPausedUntil - Date.now();
        if (wait > 0) { await new Promise((r) => setTimeout(r, Math.min(wait, 60000))); continue; }
        // Most recently queued first: that's what's on screen now.
        const id = countQueue.pop();
        if (hasCount(id)) continue;
        try {
          const r = await XU.rpc('tweet', { id });
          if (r && r.rateLimited) {
            countPausedUntil = (r.rate && r.rate.reset) || Date.now() + 15 * 60000;
            countQueue.push(id);
            continue;
          }
          if (r && r.rate && !isNaN(r.rate.remaining) && r.rate.remaining <= 20) {
            countPausedUntil = r.rate.reset || Date.now() + 15 * 60000;
          }
        } catch (err) {
          if (String(err.message) === 'not-ready') countQueue.push(id);
          else if (/http-4/.test(String(err.message))) break; // the query moved: stop asking
          await new Promise((r) => setTimeout(r, 2000));
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    } finally {
      countRunning = false;
    }
  }

  // ---------------------------------------------------------------- per action bar
  // The like slot: X's own marker, or the bar's child that holds the Like button
  // (other extensions and X experiments sometimes drop the marker).
  function likeSlot(group) {
    const marked = group.querySelector(':scope > [data-engagement-action="like"]') || group.querySelector('[data-engagement-action="like"]');
    if (marked) return marked;
    for (const b of group.querySelectorAll('button[aria-label], [data-testid="like"], [data-testid="unlike"]')) {
      const a = b.getAttribute('aria-label') || '';
      if (!/(^|\.\s)(Like|Unlike|Liked)$|\bLikes?\.\s/.test(a) && !/like/.test(b.getAttribute('data-testid') || '')) continue;
      let n = b;
      while (n && n.parentElement !== group) n = n.parentElement;
      if (n) return n;
    }
    return null;
  }
  function processGroup(group) {
    const like = likeSlot(group);
    if (!like) return;
    const s = XU.settings;
    const { id, user } = postFor(group);
    const t = id && XU.tweets.get(id);

    // Views
    let viewsSlot = group.querySelector(':scope > [data-engagement-action="xu-views"]');
    let views = t && typeof t.views === 'number' ? t.views : null;
    if (views == null) views = viewsFromAria(group);
    // An opened post already shows "N Views" under its text, so it gets no button.
    const focused = !articleOf(group) && !!XU.idFromHref(location.pathname);
    if (s.views && views != null && !focused) {
      if (!viewsSlot) { viewsSlot = buildViews(group); like.after(viewsSlot); }
      else if (viewsSlot.previousElementSibling !== like) like.after(viewsSlot);
      const text = formatCount(views);
      const count = viewsSlot.querySelector('.x-animated-count-visual');
      if (count.textContent !== text) count.textContent = text;
      const btn = viewsSlot.querySelector('button');
      const label = `${views.toLocaleString()} Views`;
      if (btn.getAttribute('aria-label') !== label) { btn.setAttribute('aria-label', label); btn.title = label; }
    } else if (viewsSlot) viewsSlot.remove();

    // Bookmarks
    bookmarkCount(group, t, s.bookmarks, id);
    // No full record yet (text, photos, videos): ask X for this post once.
    if (id && (s.download || s.transcript || s.card) && !(t && t.post && t.post.text != null)) fetchCounts(id);

    // Download
    let dl = group.querySelector('[data-xu-download]');
    const media = s.download ? mediaFor(id) : [];
    if (media.length) {
      const label = downloadLabel(media);
      if (!dl) { dl = buildIconButton(group, 'data-xu-download', label, ICONS.download, onDownload); placeBeforeShare(group, dl); }
      if (dl.getAttribute('aria-label') !== label) { dl.setAttribute('aria-label', label); dl.title = label; }
      dl.setAttribute('data-xu-id', id);
      if (user) dl.setAttribute('data-xu-user', user);
    } else if (dl) dl.remove();

    // Transcript, only on videos X has captions for
    let tr = group.querySelector('[data-xu-transcript]');
    if (s.transcript && XU.transcriptsFor(id, inView(group)).length) {
      if (!tr) {
        tr = buildIconButton(group, 'data-xu-transcript', 'Transcript', ICONS.transcript, onTranscript);
        const next = group.querySelector('[data-xu-download], [data-xu-card]');
        if (next) next.before(tr); else placeBeforeShare(group, tr);
      }
      tr.setAttribute('data-xu-id', id);
    } else if (tr) tr.remove();

    // Save as image
    let card = group.querySelector('[data-xu-card]');
    if (s.card && t && t.post && t.post.text != null) {
      if (!card) { card = buildIconButton(group, 'data-xu-card', 'Save as image', ICONS.image, onCard); placeBeforeShare(group, card); }
      card.setAttribute('data-xu-id', id);
    } else if (card) card.remove();

    // Country flag next to the author's @handle
    if (s.country) {
      const art = articleOf(group) || group.closest('article');
      const screen = (t && t.post && t.post.author && t.post.author.screen) || user;
      if (art && screen) placeFlag(art, screen);
    }
  }

  // ---------------------------------------------------------------- hiding ads / paid partnerships
  // X's feed is a virtual list that reserves each post's height, so a post
  // can't simply be display:none'd (that leaves a blank hole). Instead it is
  // collapsed into a thin strip, which the list re-measures, with a Show button.
  const revealed = new Set();
  const STRIP_TEXT = { ad: 'Ad hidden', paid: 'Paid partnership hidden' };
  function postKey(art) {
    return XU.idFromHref(art.getAttribute('data-href')) || art.getAttribute('aria-labelledby') || '';
  }
  function collapse(art, kind) {
    const key = postKey(art);
    if (art.getAttribute('data-xu-collapsed') !== kind) art.setAttribute('data-xu-collapsed', kind);
    let strip = art.querySelector(':scope > [data-xu-strip]');
    if (!strip) {
      strip = el('div');
      strip.setAttribute('data-xu-strip', '');
      const label = el('span');
      const btn = el('button');
      btn.type = 'button';
      strip.append(label, btn);
      // Clicks here must not open the post.
      strip.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const k = postKey(art);
        if (revealed.has(k)) revealed.delete(k); else revealed.add(k);
        collapse(art, art.getAttribute('data-xu-collapsed'));
      });
      art.prepend(strip);
    }
    const open = revealed.has(key);
    art.toggleAttribute('data-xu-revealed', open);
    const label = strip.firstChild;
    const btn = strip.lastChild;
    if (label.textContent !== STRIP_TEXT[kind]) label.textContent = STRIP_TEXT[kind];
    const action = open ? 'Hide' : 'Show';
    if (btn.textContent !== action) btn.textContent = action;
  }
  function uncollapse(art) {
    art.removeAttribute('data-xu-collapsed');
    art.removeAttribute('data-xu-revealed');
    const strip = art.querySelector(':scope > [data-xu-strip]');
    if (strip) strip.remove();
  }

  // Every post lists "<id>-promoted" in aria-labelledby, but only an ad renders
  // an element with that id (the small "Ad" label).
  function isAd(art) {
    const ids = (art.getAttribute('aria-labelledby') || '').split(/\s+/).filter((i) => /-promoted$/.test(i));
    return ids.some((i) => { const n = document.getElementById(i); return n && art.contains(n); });
  }
  function hideCollapsibles() {
    const focal = XU.idFromHref(location.pathname);
    const s = XU.settings;
    const ads = new Set();
    if (s.hideAds) {
      for (const label of document.querySelectorAll('[id$="-promoted"]')) {
        const art = label.closest('[role="article"]');
        if (art && isAd(art)) ads.add(art);
      }
    }
    for (const art of document.querySelectorAll('[role="article"][data-href], [data-xu-collapsed]')) {
      const id = XU.idFromHref(art.getAttribute('data-href'));
      const kind = ads.has(art) ? 'ad'
        : s.hidePaid && id && id !== focal && (XU.tweets.get(id) || {}).paid ? 'paid'
          : null;
      if (kind) collapse(art, kind);
      else if (art.hasAttribute('data-xu-collapsed')) uncollapse(art);
    }
    for (const art of ads) if (!art.hasAttribute('data-xu-collapsed')) collapse(art, 'ad');
  }

  // ---------------------------------------------------------------- "Account based in" flags
  const COUNTRY_KEY = 'xu-country-cache';
  const DAY = 86400000;
  let countryCache = {}; // screen(lowercase) -> { c: country|null, t: time }
  let cacheLoaded = false;
  try {
    chrome.storage.local.get(COUNTRY_KEY, (r) => { countryCache = (r && r[COUNTRY_KEY]) || {}; cacheLoaded = true; scheduleScan(); });
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'local' && ch[COUNTRY_KEY]) { countryCache = { ...countryCache, ...(ch[COUNTRY_KEY].newValue || {}) }; scheduleScan(); }
    });
  } catch { cacheLoaded = true; }
  let saveTimer = null;
  function saveCache() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      // Keep the cache small: drop entries older than 30 days.
      const now = Date.now();
      for (const k in countryCache) if (now - countryCache[k].t > 30 * DAY) delete countryCache[k];
      try { chrome.storage.local.set({ [COUNTRY_KEY]: countryCache }); } catch { /* ignore */ }
    }, 800);
  }
  function cached(screen) {
    const e = countryCache[screen.toLowerCase()];
    if (!e) return undefined;
    const ttl = e.c ? 30 * DAY : 3 * DAY;
    return Date.now() - e.t < ttl ? e : undefined;
  }

  // X allows 50 lookups per 15 minutes, so look up only what's on screen,
  // one at a time, and keep a reserve for X's own "About this account" page.
  const queue = [];
  const queued = new Set();
  let pausedUntil = 0;
  let running = false;
  const RESERVE = 3;
  // Spend lookups only on authors still on screen when their turn comes.
  function onScreen(screen) {
    for (const a of document.querySelectorAll(`[role="article"] a[href="/${CSS.escape(screen)}" i]`)) {
      const r = a.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) return true;
    }
    return false;
  }
  function enqueue(screen) {
    const k = screen.toLowerCase();
    if (queued.has(k)) return;
    queued.add(k);
    queue.push(screen);
    runQueue();
  }
  async function runQueue() {
    if (running) return;
    running = true;
    try {
      while (queue.length && XU.settings.country) {
        const wait = pausedUntil - Date.now();
        if (wait > 0) { await new Promise((r) => setTimeout(r, Math.min(wait, 60000))); continue; }
        // Most recently queued first: that's what's on screen now.
        const screen = queue.pop();
        const k = screen.toLowerCase();
        queued.delete(k);
        if (cached(screen) || !onScreen(screen)) continue;
        try {
          const r = await XU.rpc('country', { screenName: screen });
          if (r && r.rateLimited) {
            pausedUntil = (r.rate && r.rate.reset) || Date.now() + 15 * 60000;
            queue.push(screen); queued.add(k);
            continue;
          }
          countryCache[k] = { c: (r && r.country) || null, t: Date.now() };
          saveCache();
          scheduleScan();
          if (r && r.rate && !isNaN(r.rate.remaining) && r.rate.remaining <= RESERVE) {
            pausedUntil = r.rate.reset || Date.now() + 15 * 60000;
          }
        } catch (err) {
          if (String(err.message) === 'not-ready') { queue.push(screen); queued.add(k); }
          await new Promise((r) => setTimeout(r, 3000));
        }
        await new Promise((r) => setTimeout(r, 500));
      }
    } finally {
      running = false;
    }
  }

  function inView(node) {
    const r = node.getBoundingClientRect();
    return r.bottom > -200 && r.top < innerHeight + 400;
  }
  function placeFlag(art, screen) {
    let flag = art.querySelector(':scope [data-xu-flag]');
    if (flag && flag.closest('[role="article"]') !== art) flag = null;
    const entry = cacheLoaded ? cached(screen) : undefined;
    if (entry === undefined) {
      if (cacheLoaded && inView(art)) enqueue(screen);
      return;
    }
    if (!entry.c) { if (flag) flag.remove(); return; }
    if (flag && flag.getAttribute('data-xu-flag') === entry.c) return;
    const lower = '@' + screen.toLowerCase();
    const handle = [...art.querySelectorAll(`a[href="/${CSS.escape(screen)}" i]`)]
      .find((a) => a.closest('[role="article"]') === art && a.textContent.trim().toLowerCase() === lower);
    if (!handle) return;
    if (!flag) {
      flag = el('span', null);
      Object.assign(flag.style, { marginInlineStart: '4px', fontSize: '0.95em', lineHeight: '1', flex: 'none', cursor: 'default' });
      handle.after(flag);
    }
    flag.setAttribute('data-xu-flag', entry.c);
    flag.textContent = XU.flagFor(entry.c);
    flag.title = `Account based in ${entry.c}`;
  }

  // ---------------------------------------------------------------- scanning
  let queuedScan = false;
  // After Chirpkit is updated or removed, this copy of the script is cut off
  // from the extension; it stops so it never fights the new copy.
  function alive() { try { return !!chrome.runtime.id; } catch { return false; } }
  function scheduleScan() {
    if (queuedScan || !started) return;
    if (!alive()) { if (observer) observer.disconnect(); return; }
    queuedScan = true;
    requestAnimationFrame(() => {
      queuedScan = false;
      for (const g of document.querySelectorAll('[role="group"]')) processGroup(g);
      hideCollapsibles();
      if (!XU.settings.country) document.querySelectorAll('[data-xu-flag]').forEach((f) => f.remove());
    });
  }
  XU.onData(scheduleScan);
  XU.onChange((s) => {
    scheduleScan();
  });
  let scrollTimer = null;
  addEventListener('scroll', () => { clearTimeout(scrollTimer); scrollTimer = setTimeout(scheduleScan, 250); }, { passive: true });

  // X renders the first screen on the server and then hydrates it. Writing into
  // that HTML before hydration finishes causes mismatches, so wait for load.
  let started = false;
  let observer = null;
  function start() {
    if (started) return;
    started = true;
    const style = document.createElement('style');
    style.textContent =
      '[data-xu-collapsed]:not([data-xu-revealed])>:not([data-xu-strip]){display:none!important}' +
      '[data-xu-strip]{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0;min-height:20px;' +
      'font-size:13px;line-height:18px;color:rgb(113,118,123);cursor:default}' +
      '[data-xu-strip] button{border:0;background:none;color:rgb(29,155,240);font:inherit;font-weight:700;' +
      'padding:4px 10px;margin:-4px -10px;border-radius:999px;cursor:pointer}' +
      '[data-xu-strip] button:hover{background:rgba(29,155,240,.1)}' +
      '[data-engagement-action="xu-views"] button{cursor:default}';
    (document.head || document.documentElement).appendChild(style);
    document.documentElement.setAttribute('data-x-utility', XU.VERSION);
    observer = new MutationObserver(scheduleScan);
    observer.observe(document.body || document.documentElement, { childList: true, subtree: true });
    scheduleScan();
  }
  if (document.readyState === 'complete') setTimeout(start, 300);
  else addEventListener('load', () => setTimeout(start, 300), { once: true });

  // ---------------------------------------------------------------- popup messages
  try {
    chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (msg && msg.type === 'xu-ping') { reply(true); return; }
      if (!msg || msg.type !== 'xu-export') return;
      if (!XU.exportBookmarks) { reply({ ok: false }); return; }
      XU.exportBookmarks(msg.format, msg.limit);
      reply({ ok: true });
    });
  } catch { /* ignore */ }
})();
