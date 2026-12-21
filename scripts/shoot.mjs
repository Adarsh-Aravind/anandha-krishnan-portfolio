// Walks the page and saves screenshots.
// node scripts/shoot.mjs <out> <width> <height> [reduced|normal] [url] [act,act]
import fs from 'node:fs';
import { chromium } from 'playwright-core';

const [out = 'lab/desk', w = 1440, h = 900, red = 'normal', url = 'http://localhost:5178', only = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const phone = +w < 800;
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await b.newPage({
  viewport: { width: +w, height: +h },
  reducedMotion: red === 'reduced' ? 'reduce' : 'no-preference',
  hasTouch: phone,
  isMobile: phone,
});
const errs = new Set();
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.add(m.text().slice(0, 300)));
page.on('pageerror', (e) => errs.add('PAGEERROR ' + e.message));
await page.goto(url);
await page.waitForSelector('html.ready, html.no3d', { timeout: 30000 });
await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
await page.waitForTimeout(800);
const tops = await page.evaluate(() =>
  Object.fromEntries([...document.querySelectorAll('[data-act]')].map((e) => [e.dataset.act, e.getBoundingClientRect().top + scrollY])),
);
let stops = [
  ['hero', 0], ['hero', 0.45], ['open', 0], ['open', 0.6], ['mail', -0.4], ['mail', 0.7], ['pages', -0.4], ['pages', 0.4],
  ['pages', 1.25], ['bag', -0.4], ['bag', 0.2], ['bag', 1.1], ['phone', -0.4], ['phone', 0.3], ['play', -0.45], ['play', 0.05],
  ['play', 0.5], ['facts', -0.5], ['facts', 0], ['facts', 0.7], ['close', -0.4], ['close', 0],
];
if (only) stops = stops.filter(([a]) => only.split(',').includes(a));
let i = 0;
for (const [act, f] of stops) {
  await page.evaluate((y) => scrollTo(0, y), tops[act] + f * +h);
  await page.waitForTimeout(act === 'play' && f >= 0 ? 3000 : 1000);
  await page.screenshot({ path: `${out}/${String(i++).padStart(2, '0')}-${act}${f}.png` });
}
console.log({
  overflow: await page.evaluate(() => document.documentElement.scrollWidth) - w,
  errs: [...errs],
  gpu: await page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl2');
    const e = g?.getExtension('WEBGL_debug_renderer_info');
    return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL);
  }),
});
await b.close();
