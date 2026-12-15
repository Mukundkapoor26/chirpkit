// Chirpkit: export all bookmarks as CSV, Markdown or JSON.
// Pages through X's own bookmarks query (via inject.js) and saves a file.
(() => {
  'use strict';
  const XU = window.XU;
  let busy = false;
  let job = null; // { stop: 'save' | 'cancel' | null, wake: fn }

  // Progress pill with "Save now" and "Cancel" while an export runs.
  function progress() {
    const host = document.createElement('div');
    host.setAttribute('data-xu-export', '');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>
      .bar { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2147483646;
        display: flex; align-items: center; gap: 6px; padding: 6px 6px 6px 18px; border-radius: 999px;
        background: #0f1419; color: #fff; border: 1px solid #2f3336; box-shadow: 0 10px 40px rgba(0,0,0,.35);
        font: 600 15px/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        animation: up .18s ease-out; }
      @keyframes up { from { opacity: 0; transform: translate(-50%, 8px); } }
      .txt { margin-right: 8px; white-space: nowrap; font-variant-numeric: tabular-nums; }
      button { border: 0; height: 34px; padding: 0 14px; border-radius: 999px; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
      .save { background: #eff3f4; color: #0f1419; }
      .save:hover { background: #d7dbdc; }
      .cancel { background: transparent; color: #e7e9ea; }
      .cancel:hover { background: #ffffff1a; }
    </style><div class="bar" role="status"><span class="txt"></span>
      <button class="save">Save now</button><button class="cancel">Cancel</button></div>`;
    document.documentElement.appendChild(host);
    const txt = root.querySelector('.txt');
    const stop = (how) => { if (job && !job.stop) { job.stop = how; if (job.wake) job.wake(); } };
    root.querySelector('.save').onclick = () => stop('save');
    root.querySelector('.cancel').onclick = () => stop('cancel');
    return { set: (t) => { txt.textContent = t; }, remove: () => host.remove() };
  }
  function sleep(ms) {
    return new Promise((res) => {
      const t = setTimeout(res, ms);
      if (job) job.wake = () => { clearTimeout(t); res(); };
    });
  }

  function postUrl(p) { return `https://x.com/${p.author.screen}/status/${p.id}`; }
  function iso(ms) { return ms ? new Date(ms).toISOString() : ''; }
  function mediaUrls(p) {
    return (p.media || []).map((m) => (m.type === 'photo' ? `${m.url.split('?')[0]}?name=orig` : m.url || m.thumb)).filter(Boolean);
  }

  function toCSV(posts) {
    const cols = ['url', 'date', 'author_name', 'author_handle', 'text', 'replies', 'reposts', 'likes', 'quotes', 'bookmarks', 'views', 'media'];
    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = posts.map((p) => [
      postUrl(p), iso(p.createdAt), p.author.name, '@' + p.author.screen, p.text,
      p.counts.replies, p.counts.reposts, p.counts.likes, p.counts.quotes, p.counts.bookmarks, p.views,
      mediaUrls(p).join(' '),
    ].map(esc).join(','));
    return '﻿' + [cols.join(','), ...rows].join('\r\n'); // BOM so Excel reads UTF-8
  }

  function toMarkdown(posts) {
    const out = [`# X bookmarks`, '', `Exported ${new Date().toLocaleString()} · ${posts.length} posts`, ''];
    for (const p of posts) {
      const date = p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
      out.push(`## ${p.author.name} (@${p.author.screen})${date ? ` · ${date}` : ''}`, '');
      if (p.text) out.push(p.text.split('\n').map((l) => `> ${l}`).join('\n'), '');
      for (const u of mediaUrls(p)) out.push(/\.mp4/.test(u) ? `[Video](${u})` : `![](${u})`);
      if (mediaUrls(p).length) out.push('');
      const stats = [
        p.counts.replies != null && `${p.counts.replies} replies`,
        p.counts.reposts != null && `${p.counts.reposts} reposts`,
        p.counts.likes != null && `${p.counts.likes} likes`,
        p.views != null && `${p.views} views`,
      ].filter(Boolean).join(' · ');
      out.push(`[Open on X](${postUrl(p)})${stats ? ` · ${stats}` : ''}`, '', '---', '');
    }
    return out.join('\n');
  }

  function toJSON(posts) {
    return JSON.stringify(posts.map((p) => ({
      id: p.id,
      url: postUrl(p),
      created_at: iso(p.createdAt),
      author: { name: p.author.name, handle: p.author.screen, avatar: p.author.avatar, verified: p.author.verified },
      text: p.text,
      counts: { ...p.counts, views: p.views },
      media: (p.media || []).map((m) => ({ type: m.type, url: m.type === 'photo' ? `${m.url.split('?')[0]}?name=orig` : m.url, thumbnail: m.thumb || undefined })),
    })), null, 2);
  }

  function save(text, ext, mime) {
    const blob = new Blob([text], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `x-bookmarks-${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.documentElement.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  XU.exportBookmarks = async function exportBookmarks(format, limit) {
    if (busy) { XU.toast('Export already running…'); return; }
    busy = true;
    const max = Number(limit) > 0 ? Number(limit) : Infinity;
    job = { stop: null, wake: null };
    const ui = progress();
    const label = (n) => `Exporting bookmarks… ${n}${max !== Infinity ? ` / ${max}` : ''}`;
    const posts = [];
    const seen = new Set();
    let cursor = null;
    let emptyPages = 0;
    try {
      ui.set(label(0));
      for (let page = 0; page < 500 && posts.length < max && !job.stop; page++) {
        const r = await XU.rpc('bookmarks', { cursor });
        if (job.stop) break;
        if (r && r.rateLimited) {
          const wait = Math.max(5000, ((r.rate && r.rate.reset) || Date.now() + 60000) - Date.now());
          ui.set(`X needs a break. Continuing in ${Math.ceil(wait / 60000)} min… (${posts.length} so far)`);
          await sleep(wait);
          continue;
        }
        let added = 0;
        for (const p of (r && r.posts) || []) {
          if (seen.has(p.id) || posts.length >= max) continue;
          seen.add(p.id);
          posts.push(p);
          added++;
        }
        ui.set(label(posts.length));
        if (!r || !r.next || r.next === cursor) break;
        emptyPages = added ? 0 : emptyPages + 1;
        if (emptyPages >= 2) break;
        cursor = r.next;
        await sleep(350);
      }
      if (job.stop === 'cancel') { XU.toast('Export cancelled'); return; }
      if (!posts.length) { XU.toast('No bookmarks found.'); return; }
      if (format === 'md') save(toMarkdown(posts), 'md', 'text/markdown;charset=utf-8');
      else if (format === 'json') save(toJSON(posts), 'json', 'application/json');
      else save(toCSV(posts), 'csv', 'text/csv;charset=utf-8');
      XU.toast(`Saved ${posts.length} bookmarks`);
    } catch (err) {
      const msg = String(err && err.message);
      if (msg === 'not-ready') XU.toast('X is still loading. Try again in a moment.');
      else if (/http-4/.test(msg)) XU.toast('X refused the request. Open your Bookmarks page once, then try again.');
      else XU.toast(`Export failed (${msg}). ${posts.length ? 'Saving what was collected.' : ''}`);
      if (posts.length) save(format === 'json' ? toJSON(posts) : format === 'md' ? toMarkdown(posts) : toCSV(posts),
        format === 'json' ? 'json' : format === 'md' ? 'md' : 'csv', 'text/plain;charset=utf-8');
    } finally {
      ui.remove();
      job = null;
      busy = false;
    }
  };
})();
