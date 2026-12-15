const { chromium } = require('/Users/mukundkapoor/Documents/getyoutubetext/node_modules/playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  const p = await ctx.newPage();
  await p.addInitScript(() => { window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }; });
  await p.goto('http://localhost:4321/', { waitUntil: 'networkidle' });
  await p.addStyleTag({ content: `
    .feats .card .demo{height:auto!important;padding:0!important;overflow:visible!important}
    .feats .card .demo::after{display:none!important}
    .scene{border-radius:18px!important;border-bottom:1px solid var(--x-line)!important}
    .pc .xl{display:none!important} .cur{display:none!important}
    .xtoast{transition:none!important} [data-demo=download] .xtoast{top:auto!important;bottom:62px!important} .fold{transition:none!important}` });
  await p.evaluate(() => {
    const q = (d, s) => document.querySelector(`[data-demo=${d}] ${s}`);
    const vw = q('views', '[data-t=views]'); vw.classList.add('on', 'hl'); vw.querySelector('.n').textContent = '9.3M';
    q('paid', '[data-t=fold]').classList.add('shut'); q('paid', '[data-t=show]').textContent = 'Show';
    const dl = q('download', '[data-t=dl]'); dl.className = 'a ok'; dl.innerHTML = '<svg><use href="#i-check"/></svg>'; q('download', '.xtoast').classList.add('on');
    const flags = [...document.querySelectorAll('[data-demo=country] .flag')]; flags.forEach((f) => f.classList.add('on'));
  });
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    const sc = document.querySelector('[data-demo=country] .scene'); const tip = sc.querySelector('.tip'); sc.style.paddingTop = '52px'; const f = document.querySelectorAll('[data-demo=country] .flag')[0];
    tip.textContent = 'Account based in ' + f.dataset.c; tip.classList.add('on');
    const s = sc.getBoundingClientRect(), r = f.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(s.width - tip.offsetWidth - 8, r.left - s.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    tip.style.top = (r.top - s.top - tip.offsetHeight - 10) + 'px';
  });
  await p.waitForTimeout(500);
  for (const d of ['views', 'paid', 'download', 'country']) await p.locator(`[data-demo=${d}] .scene`).screenshot({ path: `${OUT}/${d}.png`, omitBackground: true });
  await p.locator('[data-demo=image] .pc').screenshot({ path: `${OUT}/card.png`, omitBackground: true });

  // the real popup, as it ships
  const pp = await ctx.newPage();
  await pp.setViewportSize({ width: 340, height: 600 });
  await pp.addInitScript(() => {
    const D = { views: true, bookmarks: true, hideAds: true, hidePaid: true, download: true, card: true, country: true };
    window.chrome = { runtime: { getManifest: () => ({ version: '1.2.0' }), sendMessage() {}, onMessage: { addListener() {} } },
      storage: { sync: { get: (d, cb) => cb ? cb(D) : Promise.resolve(D), set() {} }, local: { get: (d, cb) => cb ? cb({}) : Promise.resolve({}), set() {} }, onChanged: { addListener() {} } },
      tabs: { query: (q, cb) => cb ? cb([{ id: 1, url: 'https://x.com/home' }]) : Promise.resolve([{ id: 1, url: 'https://x.com/home' }]), sendMessage() {} } };
  });
  await pp.goto('http://localhost:4321/_ext/popup/popup.html');
  await pp.waitForTimeout(500);
  await pp.evaluate(() => {
    document.querySelectorAll('input[data-key]').forEach((i) => { i.checked = true; });
    const v = document.getElementById('ver'); if (v) v.textContent = 'v1.2.0';
    const h = document.getElementById('exportHint'); if (h) h.textContent = '';
  });
  const h = await pp.evaluate(() => Math.ceil(document.querySelector('footer').getBoundingClientRect().bottom));
  await pp.screenshot({ path: `${OUT}/popup.png`, clip: { x: 0, y: 0, width: 340, height: h } });
  await b.close();
})();
