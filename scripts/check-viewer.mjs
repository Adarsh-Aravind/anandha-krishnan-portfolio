// Exercises the PDF viewer. node scripts/check-viewer.mjs [url]
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5178';
fs.mkdirSync('lab/viewer', { recursive: true });
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const run = async (name, opts, steps) => {
  const c = await b.newContext(opts);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 200)));
  await p.goto(url);
  await p.waitForSelector('html.ready');
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.evaluate(() => document.querySelector('.research__links').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(1500); // let the text finish sliding in
  const out = {};
  try { await steps(p, out); } catch (e) { out.FAILED = String(e).slice(0, 300); }
  console.log(name, { ...out, errs });
};
const drawn = (p, n) => p.waitForFunction((n) => {
  const c = document.querySelectorAll('.pdf__page')[n]?.querySelector('canvas');
  if (!c) return false;
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < d.length; i += 404) if (d[i + 3] && d[i] < 90) return true;
}, n, { timeout: 12000 });
const count = (p) => p.textContent('.pdf__count');
const paper = '.research__links .btn', cert = '.research__links a:not(.btn)';
await Promise.all([
  run('desktop', { viewport: { width: 1440, height: 900 } }, async (p, o) => {
    const y = await p.evaluate(() => scrollY);
    await p.click(paper);
    await drawn(p, 0);
    await p.waitForTimeout(500);
    o.count = await count(p);
    o.text = await p.evaluate(() => document.querySelector('.pdf__text').textContent.includes('ABSTRACT'));
    await p.screenshot({ path: 'lab/viewer/desk.png' });
    // Selectable text must sit on the printed text
    o.textAligned = await p.evaluate(() => { const s = [...document.querySelectorAll('.pdf__text span')].find((x) => x.textContent.includes('ABSTRACT')).getBoundingClientRect(), g = document.querySelector('.pdf__page').getBoundingClientRect(); return [((s.left + s.width / 2 - g.left) / g.width).toFixed(3), ((s.top - g.top) / g.height).toFixed(3)]; });
    await p.keyboard.press('End');
    await p.waitForFunction(() => document.querySelector('.pdf__count').textContent === 'Page 6 of 6');
    await drawn(p, 5);
    o.last = await count(p);
    await p.keyboard.press('+'); await p.click('[data-do=in]');
    await p.waitForTimeout(700);
    o.afterZoom = [await count(p), await p.evaluate(() => Math.round(document.querySelector('.pdf__page').offsetWidth))];
    await p.screenshot({ path: 'lab/viewer/zoom.png' });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-do=save]')]);
    o.download = dl.suggestedFilename();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(200);
    o.closed = await p.evaluate(() => !document.querySelector('.pdf').open && document.activeElement.matches('.research__links .btn'));
    o.scrollKept = (await p.evaluate(() => scrollY)) === y;
    await p.focus(cert); await p.keyboard.press('Enter');
    await drawn(p, 0); await p.waitForTimeout(400);
    o.cert = [await p.textContent('#pdf-title'), await count(p)];
    await p.screenshot({ path: 'lab/viewer/cert.png' });
    await p.click('[data-do=close]');
    // It is a window: the page shows around it, stays put, and a click outside closes it
    await p.click(paper); await drawn(p, 0);
    const held = await p.evaluate(() => scrollY);
    await p.mouse.move(60, 450); await p.mouse.wheel(0, 600); await p.waitForTimeout(300);
    o.pageHeldStill = (await p.evaluate(() => scrollY)) === held;
    await p.mouse.click(60, 450);
    o.outsideCloses = await p.evaluate(() => !document.querySelector('.pdf').open);
    // Close while loading, then open again
    await p.click(paper); await p.keyboard.press('Escape'); await p.click(paper);
    await drawn(p, 0);
    o.reopened = await p.evaluate(() => document.querySelectorAll('.pdf__page').length);
  }),
  ...[['phone', 390, 844], ['sideways', 844, 390]].map(([n, width, height]) => run(n, { viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }, async (p, o) => {
    await p.screenshot({ path: `lab/viewer/${n}-section.png` });
    await p.tap(paper);
    await drawn(p, 0); await p.waitForTimeout(500);
    await p.screenshot({ path: `lab/viewer/${n}.png` });
    o.fits = await p.evaluate(() => { const s = document.querySelector('.pdf__scroll'); return s.scrollWidth <= s.clientWidth; });
    o.count = await count(p);
    o.window = await p.evaluate(() => { const r = document.querySelector('.pdf').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); });
    await p.tap('[data-do=close]');
    o.closed = await p.evaluate(() => !document.querySelector('.pdf').open);
  })),
  run('missing file (errors expected)', { viewport: { width: 1000, height: 700 } }, async (p, o) => {
    await p.route('**/predictive*.pdf', (r) => r.fulfill({ status: 404, body: 'no' }));
    await p.click(paper);
    await p.waitForSelector('.pdf__note a');
    o.note = await p.textContent('.pdf__note');
  }),
]);
await b.close();
