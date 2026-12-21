// Exercises the small interactions. node scripts/check-touches.mjs [url]
// Run it against the dev server: it swaps in a pretend form service to test the sending states.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5178';
const dir = 'lab/touch';
fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const run = async (name, opts, steps, before) => {
  const c = await b.newContext(opts);
  const p = await c.newPage();
  p.setDefaultTimeout(6000);
  const errs = [], out = {};
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && errs.push(m.text().slice(0, 200)));
  // Never let a test open a real email app.
  await p.addInitScript(() => { HTMLAnchorElement.prototype.click = function () { window.opened = this.href; }; });
  await before?.(p, out);
  await p.goto(url);
  await p.waitForSelector('html.ready, html.no3d');
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  p.shot = (n) => p.screenshot({ path: `${dir}/${name}-${n}.png` });
  p.to = (sel, block = 'center', wait = 900) => p.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b }), [sel, block]).then(() => p.waitForTimeout(wait));
  p.act = (act, f, wait = 900) => p.evaluate(([a, f]) => { const e = document.querySelector(`[data-act="${a}"]`); scrollTo(0, e.getBoundingClientRect().top + scrollY + f * innerHeight); }, [act, f]).then(() => p.waitForTimeout(wait));
  try { await steps(p, out); } catch (e) { out.FAILED = String(e).slice(0, 400); }
  out.overflow = await p.evaluate(() => document.documentElement.scrollWidth) - (await p.viewportSize().width);
  console.log(name, { ...out, errs });
  await c.close();
};
const barOn = (p) => p.evaluate(() => document.querySelector('.bar').classList.contains('on'));

const walk = async (p, out) => {
  await p.waitForTimeout(500);
  out.barAtTop = await barOn(p);
  // Count up: read the number while it runs, then after.
  await p.act('mail', 0, 260);
  out.counting = await p.textContent('#feastale [data-count]');
  await p.waitForTimeout(1500);
  out.counted = await p.textContent('#feastale [data-count]');
  out.barInWork = await barOn(p);
  await p.shot('1-mail');
  const box = await p.locator('.bar .btn').boundingBox();
  await p.mouse.move(box.x + 30, box.y + box.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(110);
  out.squeeze = await p.locator('.bar .btn').evaluate((e) => getComputedStyle(e).scale);
  await p.mouse.move(5, 5);
  await p.mouse.up();
  await p.act('bag', 0.2);
  await p.shot('4-bag');
  for (const [a, f] of [['pages', 0.4], ['phone', 0.3], ['open', 0.3]]) {
    await p.act(a, f);
    await p.shot(`5-${a}`);
  }
  await p.act('play', 0.05);
  out.barInPlay = await barOn(p);
  // Tabs
  await p.to('.tabs', 'center', 1800);
  await p.shot('6-tabs');
  out.eighty = await p.textContent('.tabs [data-count]');
  const pill = () => p.evaluate(() => { const a = document.querySelector('.tabs__pill').getBoundingClientRect(), b = document.querySelector('[aria-selected=true]').getBoundingClientRect(); return Math.round(Math.abs(a.left - b.left) + Math.abs(a.width - b.width)); });
  out.pillOff = [await pill()];
  for (const t of ['Tools', 'Certificates', 'Campus']) {
    await p.getByRole('tab', { name: t }).click();
    await p.waitForTimeout(650);
    out.pillOff.push(await pill());
    await p.shot(`7-${t}`);
  }
  await p.keyboard.press('ArrowRight');
  out.arrow = await p.textContent('[aria-selected=true]');
  out.panelsOn = await p.locator('.panel:visible').count();
  // Form
  await p.act('close', 0);
  await p.shot('8-form');
  out.barAtForm = await barOn(p);
};
const fill = async (p) => {
  await p.fill('#f-name', 'Test Visitor');
  await p.fill('#f-email', 'visitor@example.com');
  if (!(await p.inputValue('#f-message'))) await p.fill('#f-message', 'This is only a test message.');
};
const state = (p) => p.evaluate(() => [document.querySelector('.send').dataset.state || 'idle', document.querySelector('.send__text').textContent, document.querySelector('.form__note').textContent].join(' | '));
const mailForm = async (p, out) => {
  await p.click('.send');
  out.badFields = await p.locator('.field.bad').count();
  out.focus = await p.evaluate(() => document.activeElement.id);
  await p.waitForTimeout(400);
  await p.shot('9-errors');
  await p.fill('#f-email', 'visitor@');
  out.halfEmailTick = await p.locator('.field.ok #f-email').count();
  await fill(p);
  await p.waitForTimeout(500);
  out.ticks = await p.locator('.field.ok').count();
  await p.click('.send');
  await p.waitForTimeout(700);
  out.sent = await state(p);
  out.mailto = decodeURIComponent(await p.evaluate(() => window.opened ?? 'none'));
  await p.shot('10-sent');
};
const desk = { viewport: { width: 1440, height: 900 } };
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

await Promise.all([
  run('desk', desk, async (p, o) => { await walk(p, o); await mailForm(p, o); }),
  run('phone', phone, async (p, o) => { await walk(p, o); await mailForm(p, o); }),
  run('service', desk, async (p, out) => {
    await p.act('close', 0);
    await fill(p);
    await p.click('.send');
    await p.waitForTimeout(300);
    out.failed = await state(p);
    await p.click('.send');
    await p.waitForTimeout(250);
    out.busy = await state(p);
    await p.shot('busy');
    await p.waitForTimeout(1300);
    out.done = await state(p);
    await p.shot('done');
  }, async (p, out) => {
    let n = 0;
    await p.route('**/src/links.js*', async (r) => { const a = await r.fetch(); r.fulfill({ response: a, body: (await a.text()).replace("FORM_ENDPOINT = ''", "FORM_ENDPOINT = '/pretend-form'") }); });
    await p.route('**/pretend-form', async (r) => { if (++n === 1) return r.fulfill({ status: 500, body: '' }); out.payload = r.request().postData(); await new Promise((d) => setTimeout(d, 900)); r.fulfill({ status: 200, body: '{}' }); });
  }),
  run('shimmer', desk, async (p, out) => {
    await p.to('.research__links');
    await p.locator('.research__links .btn').click();
    await p.waitForSelector('.pdf__page--wait');
    await p.waitForTimeout(350);
    await p.shot('pdf-wait');
    await p.waitForSelector('.pdf__page.is-drawn', { timeout: 15000 });
    await p.waitForTimeout(300);
    out.waitGone = (await p.locator('.pdf__page--wait').count()) === 0;
    await p.shot('pdf-drawn');
  }, async (p) => {
    await p.route('**/*.pdf', async (r) => { await new Promise((d) => setTimeout(d, 1500)); r.continue(); });
    // Slow 3D so the first screen's shimmer can be seen
    await p.route('**/src/scene/stage.js*', async (r) => { await p.screenshot({ path: `${dir}/shimmer-hero.png` }).catch(() => {}); r.continue(); });
  }),
  run('calm', { ...desk, reducedMotion: 'reduce' }, async (p, out) => {
    await p.act('mail', 0, 400);
    out.count = await p.textContent('#feastale [data-count]');
    out.hidden = await p.evaluate(() => [...document.querySelectorAll('#feastale .copy > *')].filter((e) => getComputedStyle(e).opacity !== '1').length);
  }),
]);
await b.close();
