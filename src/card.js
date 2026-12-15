// Chirpkit: "Save as image". Draws a clean card of a post on a canvas,
// shows a preview, and lets you copy it or download it as PNG.
(() => {
  'use strict';
  const XU = window.XU;

  const THEMES = {
    light: { bg: '#e9edf1', card: '#ffffff', fg: '#0f1419', muted: '#536471', line: '#eff3f4', link: '#1d9bf0', border: '#cfd9de' },
    dim: { bg: '#10171e', card: '#15202b', fg: '#f7f9f9', muted: '#8b98a5', line: '#38444d', link: '#1d9bf0', border: '#38444d' },
    dark: { bg: '#16181c', card: '#000000', fg: '#e7e9ea', muted: '#71767b', line: '#2f3336', link: '#1d9bf0', border: '#2f3336' },
  };
  const BADGE = { blue: '#1d9bf0', gold: '#e2b719', gray: '#829aab' };
  // X's own typeface is loaded on x.com, so the canvas can draw with it.
  const SANS = 'TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  const W = 600;       // card width (CSS px)
  const PAD = 36;      // card padding
  const FRAME = 44;    // background around the card
  const SCALE = 2;     // export at 2x

  const ICON_PATHS = {
    reply: 'M1.75 10a8 8 0 0 1 8-8h4.37a8.13 8.13 0 0 1 3.93 15.24L10 21.7V18h-.07a8 8 0 0 1-8.18-8m2 0a6 6 0 0 0 6.14 6H12v2.3l5.09-2.8A6.13 6.13 0 0 0 14.12 4H9.75a6 6 0 0 0-6 6',
    repost: 'M13.1 4q1.65-.01 2.71.06c.73.06 1.37.18 1.96.48a5 5 0 0 1 2.19 2.19 5 5 0 0 1 .48 1.96q.08 1.06.06 2.71v5.05l2.07-1.93 1.36 1.46-4.43 4.14-4.43-4.14 1.36-1.46 2.07 1.93V11.4c0-1.14 0-1.93-.05-2.55a3 3 0 0 0-.27-1.21 3 3 0 0 0-1.32-1.31 3 3 0 0 0-1.21-.28C15.03 6 14.24 6 13.1 6H11V4zM8.93 8.02 7.57 9.48 5.5 7.55v5.05c0 1.14 0 1.93.05 2.55.05.6.15.95.28 1.21a3 3 0 0 0 1.31 1.31c.26.14.61.23 1.22.28s1.4.05 2.54.05H13v2h-2.1q-1.64.02-2.7-.06a5 5 0 0 1-1.97-.48 5 5 0 0 1-2.18-2.19 5 5 0 0 1-.49-1.96q-.08-1.06-.06-2.7V7.54L1.43 9.48.07 8.02 4.5 3.88z',
    like: 'M17.06 3a5.7 5.7 0 0 1 4.81 3.16c.94 1.9.89 4.36-.54 6.98-1.42 2.61-4.2 5.4-8.83 8.09l-.5.29-.5-.3c-4.62-2.68-7.4-5.47-8.83-8.08S1.2 8.05 2.13 6.16a5.7 5.7 0 0 1 4.8-3.15c1.75-.09 3.56.6 5.07 2.15a6.6 6.6 0 0 1 5.06-2.15m-.1 2c-1.3-.06-2.86.55-4.15 2.3L12 8.4l-.81-1.1C9.9 5.55 8.35 4.94 7.04 5a3.7 3.7 0 0 0-3.12 2.05c-.6 1.2-.67 2.97.5 5.14 1.15 2.1 3.47 4.53 7.58 7 4.1-2.47 6.43-4.9 7.57-7 1.18-2.17 1.1-3.94.5-5.14A3.7 3.7 0 0 0 16.98 5',
    bookmark: 'M18.5 7c0-.72 0-1.2-.03-1.56a2 2 0 0 0-.13-.62 1.5 1.5 0 0 0-.66-.66c-.1-.05-.26-.1-.62-.13S16.22 4 15.5 4h-7c-.72 0-1.2 0-1.56.03s-.52.08-.62.13a1.5 1.5 0 0 0-.66.66c-.05.1-.1.26-.13.62-.03.37-.03.84-.03 1.56v11.33l6.5-3.46 6.5 3.46zm2 14.67L12 17.13l-8.5 4.54V7q-.01-1.03.04-1.72c.04-.48.12-.94.34-1.37a3.5 3.5 0 0 1 1.53-1.53c.43-.22.89-.3 1.37-.34q.7-.05 1.72-.04h7q1.02-.01 1.72.04c.48.04.94.12 1.37.34.66.34 1.2.87 1.53 1.53.22.43.3.89.34 1.37q.05.7.04 1.72z',
    share: 'M5 16c0 .72 0 1.2.03 1.56s.08.52.13.62q.23.43.66.66c.1.05.26.1.62.13.37.03.84.03 1.56.03h8c.72 0 1.2 0 1.56-.03s.52-.08.62-.13q.43-.23.66-.66c.05-.1.1-.26.13-.62.03-.37.03-.84.03-1.56v-2h2v2q.01 1.02-.04 1.72a4 4 0 0 1-.34 1.37 3.5 3.5 0 0 1-1.53 1.53c-.43.22-.89.3-1.37.34q-.7.05-1.72.04H8q-1.03.01-1.72-.04a4 4 0 0 1-1.37-.34 3.5 3.5 0 0 1-1.53-1.53 4 4 0 0 1-.34-1.37Q2.99 17.02 3 16v-2h2zM17.7 8.04l-1.4 1.42-3.3-3.3V16h-2V6.16l-3.3 3.3-1.4-1.42 5.7-5.7z',
  };
  const X_LOGO = 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z';
  ICON_PATHS.x = X_LOGO;
  function drawIcon(ctx, name, x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 24, size / 24);
    ctx.fillStyle = color;
    ctx.fill(new Path2D(ICON_PATHS[name]));
    ctx.restore();
  }
  async function fontsReady() {
    try {
      await Promise.race([
        Promise.all([document.fonts.load(font(400, 16)), document.fonts.load(font(700, 16))]),
        new Promise((r) => setTimeout(r, 800)),
      ]);
    } catch { /* system font is fine */ }
  }

  function font(weight, size) { return `${weight} ${size}px ${SANS}`; }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  function photoUrl(u, size) {
    if (!u) return '';
    const base = u.split('?')[0];
    const ext = (base.match(/\.(jpe?g|png|webp)$/i) || [, 'jpg'])[1];
    return `${base.replace(/\.(jpe?g|png|webp)$/i, '')}?format=${ext}&name=${size}`;
  }

  // Split text into lines that fit `maxW`, keeping explicit line breaks.
  function wrap(ctx, text, maxW) {
    const lines = [];
    for (const para of text.split('\n')) {
      if (!para.trim()) { lines.push(''); continue; }
      const words = para.split(/(\s+)/);
      let line = '';
      for (const w of words) {
        const test = line + w;
        if (ctx.measureText(test).width <= maxW || !line) {
          if (ctx.measureText(test).width > maxW && !line) {
            // A single word wider than the line: break it by characters.
            let chunk = '';
            for (const ch of Array.from(w)) {
              if (ctx.measureText(chunk + ch).width > maxW) { lines.push(chunk); chunk = ch; } else chunk += ch;
            }
            line = chunk;
          } else line = test;
        } else {
          lines.push(line.trimEnd());
          line = w.trimStart();
        }
      }
      lines.push(line.trimEnd());
    }
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }
  // Draw one line, colouring @mentions, #hashtags, $cashtags and links.
  function drawRich(ctx, line, x, y, theme) {
    for (const part of line.split(/(\s+)/)) {
      if (!part) continue;
      ctx.fillStyle = /^([@#$][\w]|https?:\/\/|www\.)/.test(part) ? theme.link : theme.fg;
      ctx.fillText(part, x, y);
      x += ctx.measureText(part).width;
    }
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function drawCover(ctx, img, x, y, w, h) {
    if (!img) { ctx.fillStyle = '#8884'; ctx.fillRect(x, y, w, h); return; }
    const s = Math.max(w / img.width, h / img.height);
    const sw = w / s;
    const sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function drawBadge(ctx, x, y, size, color) {
    // Scalloped verified badge with a check mark.
    const cx = x + size / 2;
    const cy = y + size / 2;
    const r = size / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const rr = r * (0.88 + 0.12 * Math.cos(a * 8));
      const px = cx + rr * Math.cos(a);
      const py = cy + rr * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = size * 0.12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.38, cy + r * 0.02);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.3);
    ctx.lineTo(cx + r * 0.4, cy - r * 0.28);
    ctx.stroke();
  }
  function drawPlay(ctx, cx, cy) {
    ctx.fillStyle = 'rgba(15,20,25,.75)';
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 14); ctx.lineTo(cx + 15, cy); ctx.lineTo(cx - 9, cy + 14); ctx.closePath(); ctx.fill();
  }
  function fmtShortDate(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString('en-US', sameYear ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function fmtDate(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    return `${time} · ${date}`;
  }

  // Lay out media like X does now. One item keeps its own shape. Several sit
  // side by side at their natural aspect ratio in one row, as many as fit at
  // a readable size; the rest become a "+N" badge on the last one.
  function mediaLayout(media, width) {
    const n = media.length;
    if (!n) return { h: 0, cells: [], more: 0 };
    const gap = 4;
    const aspect = (m) => (m.w && m.h ? Math.min(Math.max(m.w / m.h, 0.5), 2) : 16 / 9);
    if (n === 1) {
      const ratio = 1 / aspect(media[0]);
      const h = Math.round(Math.max(width * 0.3, Math.min(width * ratio, width * 1.6)));
      return { h, cells: [[0, 0, width, h]], more: 0 };
    }
    let k = Math.min(n, 4);
    const rowH = (c) => (width - gap * (c - 1)) / media.slice(0, c).reduce((a, m) => a + aspect(m), 0);
    while (k > 2 && rowH(k) < width * 0.62) k--;
    let h = rowH(k);
    const cap = width * 0.95;
    h = Math.round(Math.min(h, cap));
    // If capped, widen cells proportionally so the row still fills the width.
    const total = media.slice(0, k).reduce((a, m) => a + aspect(m), 0);
    const cells = [];
    let x = 0;
    media.slice(0, k).forEach((m, i) => {
      const w = i === k - 1 ? width - x : Math.round(((width - gap * (k - 1)) * aspect(m)) / total);
      cells.push([x, 0, w, h]);
      x += w + gap;
    });
    return { h, cells, more: n - k };
  }

  async function render(id, opts) {
    const rec = XU.tweets.get(id);
    const p = rec.post;
    const theme = THEMES[opts.theme] || THEMES.light;
    const inner = W - PAD * 2;
    await fontsReady();

    const media = p.media;
    const [avatar, ...mediaImgs] = await Promise.all([
      loadImage((p.author.avatar || '').replace(/_normal(\.\w+)$/, '_200x200$1')),
      ...media.slice(0, 4).map((m) => loadImage(m.type === 'photo' ? photoUrl(m.url, 'large') : photoUrl(m.thumb, 'large'))),
    ]);
    const qRec = rec.quoted && XU.tweets.get(rec.quoted);
    const q = qRec && qRec.post;
    const qAvatar = q ? await loadImage(q.author.avatar) : null;

    // Measure first.
    const m = document.createElement('canvas').getContext('2d');
    m.font = font(400, 22);
    const lines = p.text ? wrap(m, p.text, inner) : [];
    const LH = 31;
    const layout = mediaLayout(media, inner);
    let qLines = [];
    if (q) {
      m.font = font(400, 15);
      const all = wrap(m, (q.text || '').replace(/\s*(\.\.\.|…)\s*$/, ''), inner - 32);
      qLines = all.slice(0, 4);
      while (qLines.length && !qLines[qLines.length - 1].trim()) qLines.pop();
      if (all.length > qLines.length && qLines.length) qLines[qLines.length - 1] = qLines[qLines.length - 1].replace(/.{0,2}$/, '') + '…';
    }
    const qH = q ? 12 + 20 + (qLines.length ? 6 + qLines.length * 20 : 0) + 12 : 0;
    // X's post page: "time · date · N Views", a divider, then the action row.
    const actions = opts.stats ? [
      ['reply', p.counts.replies], ['repost', p.counts.reposts], ['like', p.counts.likes], ['bookmark', p.counts.bookmarks], ['share', null],
    ] : [];

    let h = PAD + 56;                                    // header
    if (lines.length) h += 22 + lines.length * LH - 4;   // text
    if (layout.h) h += 22 + layout.h;                    // media
    if (q) h += 16 + qH;                                 // quoted post
    h += 18 + 18;                                        // date line
    if (actions.length) h += 16 + 1 + 12 + 22 + 0;       // divider + action row
    h += PAD - (actions.length ? 4 : 0);

    const cw = W + FRAME * 2;
    const ch = h + FRAME * 2;
    const canvas = document.createElement('canvas');
    canvas.width = cw * SCALE;
    canvas.height = ch * SCALE;
    const ctx = canvas.getContext('2d');
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = 'alphabetic';

    // Background + card
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, cw, ch);
    ctx.save();
    ctx.shadowColor = opts.theme === 'light' ? 'rgba(15,20,25,.10)' : 'rgba(0,0,0,.45)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, FRAME, FRAME, W, h, 22);
    ctx.fillStyle = theme.card;
    ctx.fill();
    ctx.restore();
    if (opts.theme !== 'light') { roundRect(ctx, FRAME + 0.5, FRAME + 0.5, W - 1, h - 1, 22); ctx.strokeStyle = theme.line; ctx.lineWidth = 1; ctx.stroke(); }

    const x0 = FRAME + PAD;
    let y = FRAME + PAD;

    // Header: avatar, name, badge, handle
    ctx.save();
    ctx.beginPath(); ctx.arc(x0 + 28, y + 28, 28, 0, Math.PI * 2); ctx.clip();
    if (avatar) ctx.drawImage(avatar, x0, y, 56, 56); else { ctx.fillStyle = theme.line; ctx.fillRect(x0, y, 56, 56); }
    ctx.restore();
    // X logo, top right
    drawIcon(ctx, 'x', x0 + inner - 24, y + 16, 24, theme.fg);
    const nx = x0 + 68;
    ctx.font = font(700, 18);
    ctx.fillStyle = theme.fg;
    let name = p.author.name || p.author.screen;
    while (ctx.measureText(name).width > inner - 130 && name.length > 4) name = name.slice(0, -2);
    if (name !== (p.author.name || p.author.screen)) name += '…';
    ctx.fillText(name, nx, y + 23);
    if (p.author.verified) drawBadge(ctx, nx + ctx.measureText(name).width + 4, y + 8, 20, BADGE[p.author.verified]);
    ctx.font = font(400, 17);
    ctx.fillStyle = theme.muted;
    ctx.fillText('@' + p.author.screen, nx, y + 47);
    y += 56;

    // Text
    if (lines.length) {
      y += 22;
      ctx.font = font(400, 22);
      lines.forEach((line, i) => drawRich(ctx, line, x0, y + 22 + i * LH, theme));
      y += lines.length * LH - 4;
    }

    // Media
    if (layout.h) {
      y += 22;
      ctx.save();
      roundRect(ctx, x0, y, inner, layout.h, 16);
      ctx.clip();
      layout.cells.forEach(([cx, cy, w, hh], i) => {
        drawCover(ctx, mediaImgs[i], x0 + cx, y + cy, w, hh);
        if (media[i].type !== 'photo') drawPlay(ctx, x0 + cx + w / 2, y + cy + hh / 2);
        if (layout.more && i === layout.cells.length - 1) {
          const label = `+${layout.more}`;
          ctx.font = font(700, 15);
          const bw = ctx.measureText(label).width + 20;
          roundRect(ctx, x0 + cx + w - bw - 10, y + cy + hh - 38, bw, 28, 14);
          ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.fillText(label, x0 + cx + w - bw, y + cy + hh - 19);
        }
      });
      ctx.restore();
      roundRect(ctx, x0 + 0.5, y + 0.5, inner - 1, layout.h - 1, 16);
      ctx.strokeStyle = theme.border; ctx.lineWidth = 1; ctx.stroke();
      y += layout.h;
    }

    // Quoted post
    if (q) {
      y += 16;
      roundRect(ctx, x0 + 0.5, y + 0.5, inner - 1, qH - 1, 16);
      ctx.strokeStyle = theme.border; ctx.lineWidth = 1; ctx.stroke();
      const qx = x0 + 12;
      let qy = y + 12;
      ctx.save();
      ctx.beginPath(); ctx.arc(qx + 10, qy + 10, 10, 0, Math.PI * 2); ctx.clip();
      if (qAvatar) ctx.drawImage(qAvatar, qx, qy, 20, 20); else { ctx.fillStyle = theme.line; ctx.fillRect(qx, qy, 20, 20); }
      ctx.restore();
      ctx.font = font(700, 15); ctx.fillStyle = theme.fg;
      const qn = q.author.name || q.author.screen;
      ctx.fillText(qn, qx + 26, qy + 15);
      let hx = qx + 26 + ctx.measureText(qn).width + 3;
      if (q.author.verified) { drawBadge(ctx, hx, qy + 2, 17, BADGE[q.author.verified]); hx += 20; } else hx += 2;
      ctx.font = font(400, 15); ctx.fillStyle = theme.muted;
      const qd = fmtShortDate(q.createdAt);
      ctx.fillText('@' + q.author.screen + (qd ? ' · ' + qd : ''), hx, qy + 15);
      qy += 20;
      if (qLines.length) {
        qy += 6;
        ctx.font = font(400, 15);
        qLines.forEach((line, i) => drawRich(ctx, line, qx, qy + 15 + i * 20, theme));
      }
      y += qH;
    }

    // Date line: "1:47 AM · Dec 15, 2026 · 11.5K Views"
    y += 18;
    ctx.font = font(400, 15);
    ctx.fillStyle = theme.muted;
    let dx = x0;
    const when = fmtDate(p.createdAt);
    ctx.fillText(when, dx, y + 14);
    dx += ctx.measureText(when).width;
    if (opts.stats && rec.views) {
      const sep = when ? ' · ' : '';
      ctx.fillText(sep, dx, y + 14); dx += ctx.measureText(sep).width;
      ctx.font = font(700, 15); ctx.fillStyle = theme.fg;
      const v = XU.formatCount(rec.views);
      ctx.fillText(v, dx, y + 14); dx += ctx.measureText(v).width;
      ctx.font = font(400, 15); ctx.fillStyle = theme.muted;
      ctx.fillText(' Views', dx, y + 14);
    }
    y += 18;

    // Divider + X's action row
    if (actions.length) {
      y += 16;
      ctx.fillStyle = theme.line;
      ctx.fillRect(x0, y, inner, 1);
      y += 1 + 12;
      actions.forEach(([icon, n], i) => {
        const last = i === actions.length - 1;
        const ix = last ? x0 + inner - 22 : x0 + i * (inner - 22) / (actions.length - 1);
        drawIcon(ctx, icon, ix, y, 22, theme.muted);
        if (n != null && n > 0) {
          ctx.font = font(400, 14); ctx.fillStyle = theme.muted;
          ctx.fillText(XU.formatCount(n), ix + 28, y + 16);
        }
      });
      y += 22;
    }
    return canvas;
  }

  // ---------------------------------------------------------------- preview dialog
  const PREFS_KEY = 'xu-card-prefs';
  function prefs() {
    try { return { theme: 'dark', stats: true, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return { theme: 'dark', stats: true }; }
  }

  const CSS = `
    :host { all: initial; }
    .backdrop { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center;
      background: rgba(0,0,0,.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
      font: 15px/1.3 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #e7e9ea;
      animation: fade .15s ease-out; }
    @keyframes fade { from { opacity: 0 } }
    .panel { width: min(640px, calc(100vw - 32px)); max-height: calc(100vh - 32px); display: flex; flex-direction: column;
      background: #000; border: 1px solid #2f3336; border-radius: 20px; box-shadow: 0 24px 80px rgba(0,0,0,.6); overflow: hidden; }
    .top { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px 10px 20px; }
    .title { font-weight: 800; font-size: 17px; letter-spacing: -.01em; }
    .close { width: 34px; height: 34px; border-radius: 50%; border: 0; background: transparent; color: #e7e9ea; font-size: 22px; cursor: pointer; }
    .close:hover { background: #181919; }
    .preview { flex: 1; min-height: 0; overflow: auto; padding: 4px 20px; display: flex; justify-content: center; align-items: flex-start; }
    .preview img { flex: none; width: auto; height: auto; max-width: 100%; max-height: calc(100vh - 190px); border-radius: 14px; display: block; }
    .preview .spin { padding: 80px 0; color: #71767b; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 14px 20px 18px; border-top: 1px solid #2f3336; margin-top: 12px; }
    .seg { display: inline-flex; background: #16181c; border: 1px solid #2f3336; border-radius: 999px; padding: 3px; }
    .seg button { border: 0; background: transparent; color: #71767b; font: inherit; font-weight: 600; font-size: 14px;
      padding: 6px 14px; border-radius: 999px; cursor: pointer; }
    .seg button[aria-pressed="true"] { background: #e7e9ea; color: #0f1419; }
    .chk { display: inline-flex; align-items: center; gap: 8px; color: #e7e9ea; font-weight: 600; font-size: 14px; cursor: pointer; user-select: none; }
    .chk input { accent-color: #1d9bf0; width: 16px; height: 16px; margin: 0; }
    .grow { flex: 1; }
    .btn { border: 1px solid #536471; background: transparent; color: #e7e9ea; font: inherit; font-weight: 700; font-size: 15px;
      height: 38px; padding: 0 18px; border-radius: 999px; cursor: pointer; }
    .btn:hover { background: #181919; }
    .btn.primary { background: #eff3f4; color: #0f1419; border-color: #eff3f4; }
    .btn.primary:hover { background: #d7dbdc; }
    .btn:disabled { opacity: .5; cursor: default; }
  `;

  XU.openCard = async function openCard(id) {
    document.querySelectorAll('[data-xu-card-dialog]').forEach((n) => n.remove());
    const host = document.createElement('div');
    host.setAttribute('data-xu-card-dialog', '');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <div class="backdrop" part="backdrop">
        <div class="panel" role="dialog" aria-label="Save post as image">
          <div class="top"><span class="title">Save as image</span><button class="close" aria-label="Close">×</button></div>
          <div class="preview"><div class="spin">Drawing…</div></div>
          <div class="bar">
            <div class="seg" role="group" aria-label="Theme">
              <button data-theme="light">Light</button><button data-theme="dim">Dim</button><button data-theme="dark">Dark</button>
            </div>
            <label class="chk"><input type="checkbox" data-stats> Stats</label>
            <span class="grow"></span>
            <button class="btn" data-copy>Copy</button>
            <button class="btn primary" data-save>Download</button>
          </div>
        </div>
      </div>`;
    document.documentElement.appendChild(host);

    const $ = (s) => root.querySelector(s);
    const state = prefs();
    let canvas = null;
    const close = () => { host.remove(); removeEventListener('keydown', onKey, true); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    addEventListener('keydown', onKey, true);
    $('.close').onclick = close;
    $('.backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) close(); });

    async function draw() {
      root.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === state.theme)));
      $('[data-stats]').checked = state.stats;
      localStorage.setItem(PREFS_KEY, JSON.stringify(state));
      canvas = await render(id, state);
      const img = new Image();
      img.alt = 'Post preview';
      img.src = canvas.toDataURL('image/png');
      $('.preview').replaceChildren(img);
    }
    root.querySelectorAll('.seg button').forEach((b) => { b.onclick = () => { state.theme = b.dataset.theme; draw(); }; });
    $('[data-stats]').onchange = (e) => { state.stats = e.target.checked; draw(); };

    const blob = () => new Promise((r) => canvas.toBlob(r, 'image/png'));
    const user = (XU.tweets.get(id).post.author.screen || 'x').replace(/[^\w]/g, '');
    $('[data-save]').onclick = async () => {
      const url = URL.createObjectURL(await blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${user}_${id}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      XU.toast('Image saved');
      close();
    };
    $('[data-copy]').onclick = async () => {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]);
        $('[data-copy]').textContent = 'Copied';
        setTimeout(() => { const b = $('[data-copy]'); if (b) b.textContent = 'Copy'; }, 1500);
      } catch {
        XU.toast('Copy failed. Use Download instead.');
      }
    };
    try { await draw(); } catch (err) {
      $('.preview').replaceChildren(Object.assign(document.createElement('div'), { className: 'spin', textContent: 'Could not draw this post.' }));
    }
  };
})();
