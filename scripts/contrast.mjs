// Text contrast measured on rendered pixels: hides the text, samples what is behind it.
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5178';
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const run = async (w, h) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(url);
  await p.waitForSelector('html.ready');
  const lab = await b.newPage();
  const out = [];
  for (const id of ['hero', 'about', 'feastale', 'strategy', 'blinkit', 'eva', 'play', 'facts', 'contact']) {
    await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
    await p.evaluate((id) => scrollTo(0, document.getElementById(id).offsetTop + (id === 'hero' ? 0 : 60)), id);
    await p.waitForTimeout(id === 'play' ? 2600 : 900);
    const lines = await p.evaluate((id) => [...document.querySelectorAll(`#${id} :is(h1,h2,h3,p,dt,dd,li,button,.btn)`)].filter((e) => e.textContent.trim() && !e.querySelector('.btn')).map((e) => {
      const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect(), s = getComputedStyle(e);
      return { t: e.textContent.trim().slice(0, 34), x: q.x, y: q.y, w: q.width, h: q.height, c: s.color, big: parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700) };
    }).filter((q) => q.y > 0 && q.y + q.h < innerHeight), id);
    const st = await p.addStyleTag({ content: 'main :is(h1,h2,h3,p,dt,dd,li,button,a,span){color:transparent!important;text-decoration-color:transparent!important;transition:none!important}' });
    const png = (await p.screenshot()).toString('base64');
    await st.evaluate((e) => e.remove());
    out.push(...(await lab.evaluate(async ([png, lines, id]) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const L = (r) => { const f = r.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
      return lines.map((l) => {
        const ink = L(l.c.match(/[\d.]+/g).slice(0, 3).map(Number));
        const d = g.getImageData(l.x, l.y, Math.max(1, l.w), Math.max(1, l.h)).data, v = [];
        for (let i = 0; i < d.length; i += 28) { const b = L([d[i], d[i + 1], d[i + 2]]); v.push((Math.max(b, ink) + 0.05) / (Math.min(b, ink) + 0.05)); }
        v.sort((a, b) => a - b);
        return { id, t: l.t, worst: +v[Math.floor(v.length * 0.02)].toFixed(2), mid: +v[v.length >> 1].toFixed(2), need: l.big ? 3 : 4.5 };
      });
    }, [png, lines, id])));
  }
  console.log(w + 'x' + h, out.length, 'checked; below the limit:', out.filter((o) => o.worst < o.need));
};
await Promise.all([run(1440, 900), run(390, 844)]);
await b.close();
