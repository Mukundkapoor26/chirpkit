// Chirpkit: video transcripts (isolated world).
// X writes captions for many videos and lists them in the video's own playlist.
//   1. For videos on screen, read that playlist to see if captions exist.
//   2. On click, load the captions and show them in a panel beside the feed.
//      The line being spoken is lit, and clicking a line jumps the video there.
(() => {
  'use strict';
  const XU = window.XU;
  const { el } = XU;
  const HOST = 'https://video.twimg.com/';

  // ---------------------------------------------------------------- which videos have captions
  /** playlist url -> { state: 'wait' | 'none' | 'ok', at, tracks } */
  const known = new Map();
  const waiting = [];
  let active = 0;
  const RECHECK = 5 * 60000; // X adds captions a little after a video is posted

  function attr(line, name) {
    const m = new RegExp(`(?:^|[:,])${name}=(?:"([^"]*)"|([^,]*))`).exec(line);
    return m ? (m[1] != null ? m[1] : m[2]) : '';
  }
  async function getText(url) {
    if (!url.startsWith(HOST)) throw new Error('unexpected host');
    const r = await fetch(url, { credentials: 'omit' });
    if (!r.ok) throw new Error('http-' + r.status);
    return r.text();
  }
  function tracksIn(playlist, base) {
    return playlist.split('\n')
      .filter((l) => l.startsWith('#EXT-X-MEDIA:') && attr(l, 'TYPE') === 'SUBTITLES' && attr(l, 'URI'))
      .map((l) => ({
        url: new URL(attr(l, 'URI'), base).href,
        lang: attr(l, 'LANGUAGE'),
        name: attr(l, 'NAME'),
        auto: /auto-generated/i.test(l),
      }));
  }
  function check(url) {
    const k = known.get(url);
    if (k && (k.state !== 'none' || Date.now() - k.at < RECHECK)) return;
    known.set(url, { state: 'wait', at: Date.now(), tracks: [] });
    waiting.push(url);
    pump();
  }
  async function pump() {
    if (active >= 3 || !waiting.length) return;
    active++;
    const url = waiting.pop(); // newest first: that's what's on screen
    try {
      const tracks = tracksIn(await getText(url), url);
      known.set(url, { state: tracks.length ? 'ok' : 'none', at: Date.now(), tracks });
      if (tracks.length) XU.changed();
    } catch {
      known.set(url, { state: 'none', at: Date.now(), tracks: [] });
    }
    active--;
    pump();
  }
  // The post's videos that have captions (or the quoted post's, when it has no
  // video of its own). `look` allows asking X's video server about new ones.
  XU.transcriptsFor = (id, look) => {
    const t = id && XU.tweets.get(id);
    if (!t) return [];
    let owner = id;
    let clips = t.clips || [];
    if (!clips.length && t.quoted) { owner = t.quoted; clips = (XU.tweets.get(owner) || {}).clips || []; }
    if (look) clips.forEach((c) => check(c.hls));
    return clips.map((c, i) => ({ ...c, owner, n: i + 1, tracks: (known.get(c.hls) || {}).tracks || [] })).filter((c) => c.tracks.length);
  };

  // ---------------------------------------------------------------- captions -> lines
  function seconds(s) {
    return s.trim().split(':').reduce((a, p) => a * 60 + parseFloat(p.replace(',', '.')), 0);
  }
  const decoder = document.createElement('textarea');
  function parseVtt(vtt) {
    const out = [];
    for (const chunk of vtt.replace(/\r/g, '').split(/\n{2,}/)) {
      const rows = chunk.split('\n');
      const at = rows.findIndex((r) => r.includes('-->'));
      if (at < 0) continue;
      const [a, b] = rows[at].split('-->');
      decoder.innerHTML = rows.slice(at + 1).join(' ').replace(/<[^>]*>/g, ''); // word timings and styling
      const text = decoder.value.replace(/\s+/g, ' ').trim();
      if (text) out.push({ start: seconds(a), end: seconds(b.trim().split(/\s/)[0]), text });
    }
    return out;
  }
  const lineCache = new Map();
  async function loadLines(track) {
    if (lineCache.has(track.url)) return lineCache.get(track.url);
    const list = await getText(track.url);
    const files = list.split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#');
    const parts = await Promise.all(files.map((f) => getText(new URL(f, track.url).href)));
    const seen = new Set(); // a line that spans two files is in both
    const lines = parts.flatMap(parseVtt).filter((c) => {
      const k = c.start + c.text;
      return seen.has(k) ? false : seen.add(k);
    }).sort((a, b) => a.start - b.start);
    if (!lines.length) throw new Error('empty');
    lineCache.set(track.url, lines);
    return lines;
  }
  // Captions come in two-second scraps. Join them into paragraphs that break at
  // a pause or between sentences. X often leaves the full stop out, so a line
  // that starts with a capital counts as a new sentence too.
  function paragraphs(lines) {
    const out = [];
    let cur = null;
    let size = 0;
    lines.forEach((c, i) => {
      const prev = lines[i - 1];
      const ended = prev && (/[.?!…。？！]["'”’)]?$/.test(prev.text) || (/^\p{Lu}/u.test(c.text) && !/^I\b/.test(c.text)));
      const gap = prev ? c.start - prev.end : 0;
      if (!cur || gap > 2 || (ended && (size > 140 || gap > 0.9)) || (size > 320 && gap > 0.3) || size > 460) {
        cur = { start: c.start, lines: [] };
        size = 0;
        out.push(cur);
      }
      cur.lines.push(c);
      size += c.text.length + 1;
    });
    return out;
  }
  const joiner = (lang) => (/^(ja|zh)/.test(lang) ? '' : ' ');
  function clock(s) {
    s = Math.floor(s);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
  }
  function srtTime(s) {
    const ms = Math.round(s * 1000);
    const p = (n, w) => String(n).padStart(w, '0');
    return `${p(Math.floor(ms / 3600000), 2)}:${p(Math.floor(ms / 60000) % 60, 2)}:${p(Math.floor(ms / 1000) % 60, 2)},${p(ms % 1000, 3)}`;
  }
  const toText = (lines, lang, times) => paragraphs(lines)
    .map((p) => (times ? `[${clock(p.start)}] ` : '') + p.lines.map((c) => c.text).join(joiner(lang))).join('\n\n');
  const toSrt = (lines) => lines.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join('\n');
  function languageName(code) {
    try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code; } catch { return code; }
  }

  // ---------------------------------------------------------------- panel
  const PREF = 'xu-transcript-times';
  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .panel { --bg: #fff; --fg: #0f1419; --muted: #536471; --line: #e6eaed; --soft: #f3f5f6; --lit: rgba(29,155,240,.16); --btn: #0f1419; --btn-fg: #fff;
      --shadow: 0 12px 40px rgba(15,20,25,.14);
      position: fixed; z-index: 2147483000; top: 12px; bottom: 12px; display: flex; flex-direction: column; overflow: hidden;
      background: var(--bg); color: var(--fg); border: 1px solid var(--line); border-radius: 20px; box-shadow: var(--shadow);
      font: 15px/1.35 var(--font, -apple-system), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased; animation: in .22s cubic-bezier(.2,.8,.2,1); }
    .panel.dark { --bg: #000; --fg: #e7e9ea; --muted: #8b98a5; --line: #2f3336; --soft: #16181c; --lit: rgba(29,155,240,.32); --btn: #eff3f4; --btn-fg: #0f1419;
      --shadow: 0 12px 48px rgba(0,0,0,.7); }
    @keyframes in { from { opacity: 0; transform: translateX(16px); } }
    @media (prefers-reduced-motion: reduce) { .panel { animation: none; } }
    button { font: inherit; color: inherit; cursor: pointer; }
    button:focus-visible, .body:focus-visible { outline: 2px solid #1d9bf0; outline-offset: 2px; }
    .body:focus-visible { outline-offset: -2px; }

    .top { display: flex; align-items: center; gap: 12px; padding: 16px 12px 14px 20px; }
    .who { width: 40px; height: 40px; flex: none; border-radius: 50%; background: var(--soft); object-fit: cover; }
    .head { flex: 1; min-width: 0; }
    .title { font-size: 17px; font-weight: 800; letter-spacing: -.015em; }
    .meta { margin-top: 1px; font-size: 13px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .close { flex: none; align-self: flex-start; width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 50%; background: transparent; }
    .close:hover { background: var(--soft); }
    .close svg { width: 18px; height: 18px; fill: currentColor; }

    .picks { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 20px 14px; }
    .picks[hidden] { display: none; }
    .picks i { width: 1px; height: 18px; margin: 6px 4px; background: var(--line); }
    .picks button { height: 30px; padding: 0 12px; border: 1px solid var(--line); border-radius: 999px; background: transparent; font-size: 13px; font-weight: 600; color: var(--muted); }
    .picks button:hover { background: var(--soft); }
    .picks button[aria-pressed="true"] { background: var(--btn); border-color: var(--btn); color: var(--btn-fg); }

    .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 16px 20px 28px; border-top: 1px solid var(--line);
      scrollbar-width: thin; scrollbar-color: var(--line) transparent; }
    .para { display: grid; grid-template-columns: 1fr; }
    .para + .para { margin-top: 16px; }
    .times .para { grid-template-columns: auto 1fr; column-gap: 14px; }
    .time { display: none; align-self: start; min-width: 40px; margin-top: 2px; padding: 0; border: 0; background: none; text-align: start;
      font-size: 13px; line-height: 21px; font-weight: 600; color: #1d9bf0; font-variant-numeric: tabular-nums; }
    .times .time { display: block; }
    .time:hover { text-decoration: underline; }
    p { margin: 0; font-size: 16px; line-height: 25px; letter-spacing: -.003em; overflow-wrap: anywhere; }
    .say { cursor: pointer; border-radius: 5px; padding: 2px 3px; margin: 0 -3px; -webkit-box-decoration-break: clone; box-decoration-break: clone; transition: background .15s; }
    .say:hover { background: var(--soft); }
    .say.lit { background: var(--lit); }

    .note { display: flex; flex-direction: column; align-items: center; gap: 14px; padding: 64px 24px; text-align: center; color: var(--muted); }
    .bone { height: 12px; border-radius: 6px; background: var(--soft); margin: 13px 0; animation: pulse 1.2s ease-in-out infinite alternate; }
    @keyframes pulse { to { opacity: .45; } }

    .bar { display: flex; align-items: center; gap: 8px; padding: 12px 16px 12px 20px; border-top: 1px solid var(--line); }
    .sw { display: inline-flex; align-items: center; gap: 9px; margin-inline-end: auto; padding: 0; border: 0; background: none; font-size: 14px; font-weight: 600; }
    .sw i { position: relative; width: 34px; height: 20px; border-radius: 10px; background: var(--line); transition: background .18s; }
    .sw i::after { content: ""; position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform .2s cubic-bezier(.3,.7,.4,1); }
    .sw[aria-checked="true"] i { background: #1d9bf0; }
    .sw[aria-checked="true"] i::after { transform: translateX(14px); }
    .btn { height: 36px; padding: 0 14px; border: 1px solid var(--line); border-radius: 999px; background: transparent; font-size: 14px; font-weight: 700; }
    .btn:hover { background: var(--soft); }
    .btn.main { min-width: 78px; background: var(--btn); border-color: var(--btn); color: var(--btn-fg); }
    .btn.main:hover { opacity: .88; }
    .btn:disabled, .sw:disabled { opacity: .45; cursor: default; }
  `;

  function pageIsDark() {
    for (const n of [document.body, document.documentElement]) {
      const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?/.exec(getComputedStyle(n).backgroundColor);
      if (m && m[4] !== '0') return (Number(m[1]) + Number(m[2]) + Number(m[3])) / 3 < 128;
    }
    return matchMedia('(prefers-color-scheme: dark)').matches;
  }

  let panel = null; // the one open panel
  XU.closeTranscript = () => { if (panel) panel.close(); };

  XU.openTranscript = function openTranscript(id, from) {
    const again = panel && panel.id === id;
    XU.closeTranscript();
    if (again) return; // the button toggles
    const clips = XU.transcriptsFor(id);
    if (!clips.length) return;
    let clip = clips[0];
    let track = clip.tracks[0];
    let lines = null;
    let says = []; // one <span> per caption line
    let lit = -1;
    let handsOff = 0; // don't auto-scroll until then: the reader is scrolling
    let times = localStorage.getItem(PREF) !== '0';

    const host = el('div');
    host.setAttribute('data-xu-transcript-panel', '');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <section class="panel" role="complementary" aria-label="Video transcript">
        <div class="top">
          <img class="who" alt="">
          <div class="head"><div class="title">Transcript</div><div class="meta"></div></div>
          <button class="close" aria-label="Close transcript"><svg viewBox="0 0 24 24"><path d="M10.59 12L4.54 5.96l1.42-1.42L12 10.59l6.04-6.05 1.42 1.42L13.41 12l6.05 6.04-1.42 1.42L12 13.41l-6.04 6.05-1.42-1.42L10.59 12z"/></svg></button>
        </div>
        <div class="picks" hidden></div>
        <div class="body" tabindex="0"></div>
        <div class="bar">
          <button class="sw" role="switch"><i></i>Timestamps</button>
          <button class="btn" data-save="txt" title="Download as text">TXT</button>
          <button class="btn" data-save="srt" title="Download as subtitles">SRT</button>
          <button class="btn main" data-copy>Copy</button>
        </div>
      </section>`;
    const $ = (s) => root.querySelector(s);
    const box = $('.panel');
    const body = $('.body');

    // Match X: its font, its light or dark theme, and its right-hand column.
    const font = getComputedStyle(document.body).fontFamily;
    if (font) box.style.setProperty('--font', font);
    function dress() { box.classList.toggle('dark', pageIsDark()); }
    let feedRight = 0;
    function place() {
      const col = from && from.isConnected && from.closest('article, [role="article"]');
      if (col) feedRight = col.getBoundingClientRect().right;
      const room = innerWidth - feedRight - 36;
      const beside = feedRight && room >= 340;
      const w = beside ? Math.min(420, room) : Math.min(400, innerWidth - 24);
      box.style.width = w + 'px';
      box.style.left = (beside ? feedRight + 20 : innerWidth - w - 12) + 'px';
    }

    const post = (XU.tweets.get(clip.owner) || {}).post || {};
    const author = post.author || {};
    const who = $('.who');
    if (author.avatar) who.src = author.avatar; else who.remove();

    function meta() {
      const words = lines ? (joiner(track.lang) ? toText(lines, track.lang).split(/\s+/).length : 0) : 0;
      $('.meta').textContent = [
        author.screen && '@' + author.screen,
        clip.ms && clock(clip.ms / 1000),
        words && `${words.toLocaleString()} words`,
        track.auto && 'Auto captions',
      ].filter(Boolean).join(' · ');
      $('.meta').title = track.auto ? 'Written automatically by X, so names and some words can be wrong.' : '';
    }
    function pick(label, on, fn) {
      const b = el('button', null, label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(on));
      b.onclick = fn;
      return b;
    }
    function picks() {
      const out = [];
      if (clips.length > 1) clips.forEach((c) => out.push(pick(`Video ${c.n}`, c === clip, () => { clip = c; track = c.tracks[0]; show(); })));
      if (out.length && clip.tracks.length > 1) out.push(el('i'));
      if (clip.tracks.length > 1) clip.tracks.forEach((t) => out.push(pick(languageName(t.lang) || t.name, t === track, () => { track = t; show(); })));
      $('.picks').replaceChildren(...out);
      $('.picks').hidden = !out.length;
    }
    function ready(on) { root.querySelectorAll('.bar button').forEach((b) => { b.disabled = !on; }); }

    async function show() {
      const want = track;
      lines = null; says = []; lit = -1;
      picks(); meta(); ready(false);
      body.replaceChildren(...[92, 100, 84, 96, 60].map((w) => { const b = el('div', 'bone'); b.style.width = w + '%'; return b; }));
      let got;
      try { got = await loadLines(want); } catch { got = null; }
      if (want !== track || !host.isConnected) return;
      if (!got) {
        const note = el('div', 'note', 'Couldn\'t load this transcript.');
        const b = el('button', 'btn', 'Try again');
        b.onclick = show;
        note.appendChild(b);
        body.replaceChildren(note);
        return;
      }
      lines = got;
      body.replaceChildren(...paragraphs(lines).map((p) => {
        const row = el('div', 'para');
        const time = el('button', 'time', clock(p.start));
        time.type = 'button';
        time.setAttribute('aria-label', `Play from ${clock(p.start)}`);
        time.onclick = () => seek(p.start);
        const text = el('p');
        text.dir = 'auto';
        text.lang = track.lang;
        p.lines.forEach((c, i) => {
          if (i) text.append(joiner(track.lang));
          const s = el('span', 'say', c.text);
          s.onclick = () => { if (!String(root.getSelection ? root.getSelection() : getSelection())) seek(c.start); };
          says.push(s);
          text.appendChild(s);
        });
        row.append(time, text);
        return row;
      }));
      body.scrollTop = 0;
      meta(); ready(true); follow();
    }

    // ---- following the video
    // The feed drops and rebuilds posts as it scrolls, so look the video up
    // each time: in this post first, then anywhere (X's full-screen viewer).
    function video() {
      const fits = (v) => clip.ms && Math.abs(v.duration - clip.ms / 1000) < 0.6;
      const btn = document.querySelector(`[data-xu-transcript][data-xu-id="${id}"]`);
      const art = btn && (btn.closest('[role="article"][data-href]') || btn.closest('article'));
      const near = art ? [...art.querySelectorAll('video')] : [];
      const all = [...document.querySelectorAll('video')].filter(fits);
      return all.find((v) => !v.paused) || near.find(fits) || all[0] || null;
    }
    function seek(t) {
      const v = video();
      if (!v) { XU.toast('Scroll back to the video to jump to this line'); return; }
      v.currentTime = t + 0.01;
      v.play().catch(() => {});
      handsOff = 0;
      follow();
    }
    function follow() {
      if (!lines) return;
      const v = video();
      let at = -1;
      if (v && (v.currentTime > 0 || !v.paused)) for (let i = 0; i < lines.length && lines[i].start <= v.currentTime; i++) at = i;
      if (at === lit) return;
      if (says[lit]) says[lit].classList.remove('lit');
      lit = at;
      const s = says[at];
      if (!s) return;
      s.classList.add('lit');
      if (Date.now() < handsOff) return;
      const r = s.getBoundingClientRect();
      const b = body.getBoundingClientRect();
      if (r.top < b.top + 24 || r.bottom > b.top + b.height * 0.6) {
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
        body.scrollTo({ top: body.scrollTop + r.top - b.top - b.height * 0.3, behavior: calm ? 'auto' : 'smooth' });
      }
    }
    for (const ev of ['wheel', 'touchmove', 'pointerdown', 'keydown']) body.addEventListener(ev, () => { handsOff = Date.now() + 5000; }, { passive: true });

    // ---- copy and download
    function showTimes() {
      box.classList.toggle('times', times);
      $('.sw').setAttribute('aria-checked', String(times));
    }
    $('.sw').onclick = () => { times = !times; localStorage.setItem(PREF, times ? '1' : '0'); showTimes(); };
    $('[data-copy]').onclick = async (e) => {
      const b = e.currentTarget;
      try {
        await navigator.clipboard.writeText(toText(lines, track.lang, times));
        b.textContent = 'Copied';
        setTimeout(() => { b.textContent = 'Copy'; }, 1500);
      } catch { XU.toast('Copy failed. Use TXT instead.'); }
    };
    root.querySelectorAll('[data-save]').forEach((b) => {
      b.onclick = () => {
        const ext = b.dataset.save;
        const url = URL.createObjectURL(new Blob([ext === 'srt' ? toSrt(lines) : toText(lines, track.lang, times) + '\n'], { type: 'text/plain;charset=utf-8' }));
        const a = el('a');
        a.href = url;
        a.download = `${(author.screen || 'x').replace(/\W/g, '')}_${clip.owner}${clips.length > 1 ? '_' + clip.n : ''}.${ext}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        XU.toast('Transcript saved');
      };
    });

    // ---- open and close
    // X listens for single keys (j, k, l…) on the page; keep the panel's own.
    box.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    const onKey = (e) => {
      if (e.key !== 'Escape' || document.querySelector('[role="dialog"]')) return;
      e.stopPropagation();
      close();
    };
    const timer = setInterval(() => { if (!document.hidden) { follow(); dress(); } }, 200);
    function close() {
      clearInterval(timer);
      removeEventListener('keydown', onKey, true);
      removeEventListener('resize', place);
      host.remove();
      if (panel && panel.host === host) panel = null;
    }
    addEventListener('keydown', onKey, true);
    addEventListener('resize', place);
    $('.close').onclick = close;
    panel = { id, host, close };

    dress(); place(); showTimes();
    document.documentElement.appendChild(host);
    show();
  };

  XU.onChange((s) => { if (!s.transcript) XU.closeTranscript(); });
})();
