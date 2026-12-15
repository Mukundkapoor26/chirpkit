// node render.js <out.mp4> [stills: comma list of seconds]
const { chromium } = require('/Users/mukundkapoor/Documents/getyoutubetext/node_modules/playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const [out, stills] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: 'dark' });
  p.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  await p.goto('http://localhost:4321/launch/', { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const meta = await p.evaluate(() => window.META);
  fs.writeFileSync(out.replace(/\.mp4$/, '') + '.cues.json', JSON.stringify(meta.CUES, null, 1));
  if (stills) {
    for (const s of stills.split(',')) {
      await p.evaluate((t) => window.render(t), Number(s));
      await p.waitForTimeout(60);
      await p.screenshot({ path: `${out}-${s}.jpg`, type: 'jpeg', quality: 85 });
    }
    await b.close(); return;
  }
  const n = Math.round(meta.DURATION * meta.FPS);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(meta.FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '15', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < n; f++) {
    await p.evaluate((t) => window.render(t), f / meta.FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 150 === 0) console.log('frame', f, '/', n);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await b.close();
})();
