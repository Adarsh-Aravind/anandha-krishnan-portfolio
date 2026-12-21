// Exercises the controls in a real browser. node scripts/check.mjs [url]
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const url = process.argv[2] ?? 'http://localhost:5178';
fs.mkdirSync('lab/check', { recursive: true });
fs.mkdirSync('public', { recursive: true });
const b = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chromium' }), args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const log = {};
const open = async (o, init) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...o });
  const p = await c.newPage();
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  p.on('console', (m) => m.type() === 'error' && p.errs.push(m.text().slice(0, 160)));
  if (init) await p.addInitScript(init);
  await p.goto(url);
  await p.waitForSelector('html.ready, html.no3d', { timeout: 30000 });
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  return p;
};
const toPlay = async (p) => {
  await p.evaluate(() => scrollTo(0, document.querySelector('#eva').offsetTop));
  await p.waitForFunction(() => __box.play.world);
  await p.evaluate(() => scrollTo(0, document.querySelector('#play').offsetTop + 50));
  await p.waitForFunction(() => __box.mode() === 'play');
  await p.waitForTimeout(3200);
};
// Where a given item is on screen
const where = (p, type) => p.evaluate((type) => {
  const { stage, play } = __box;
  for (const it of stage.items.filter((i) => i.type === type)) {
    const v = it.pos.clone().project(stage.camera);
    const x = ((v.x + 1) / 2) * stage.w, y = ((1 - v.y) / 2) * stage.h;
    if (document.elementFromPoint(x, y)?.id === 'stage' && play.pick(x, y)?.item === it) return { x, y, i: it.i, world: it.pos.toArray() };
  }
}, type);
const posOf = (p, type, i) => p.evaluate(([t, i]) => __box.stage.items.find((x) => x.type === t && x.i === i).pos.toArray(), [type, i]);
const dist = (a, b) => +Math.hypot(...a.map((v, k) => v - b[k])).toFixed(2);

// Going to Play before the opening animation has finished must not leave the lid over the box.
async function early() {
  const p = await open();
  await p.evaluate(() => scrollTo(0, document.querySelector('#play').offsetTop + 50));
  await p.waitForFunction(() => __box.mode() === 'play');
  await p.waitForTimeout(500);
  log.lidGoneWhenEarly = await p.evaluate(() => !__box.stage.lid.visible);
}

async function mouse() {
  const p = await open();
  await toPlay(p);
  const m = await where(p, 'badge');
  await p.mouse.move(m.x, m.y);
  await p.mouse.down();
  await p.mouse.move(m.x + 60, m.y + 40, { steps: 6 });
  await p.waitForTimeout(250);
  log.tag = await p.textContent('#tag');
  await p.screenshot({ path: 'lab/check/holding.png' });
  await p.mouse.move(m.x + 420, m.y + 60, { steps: 5 });
  await p.mouse.up();
  await p.waitForTimeout(1200);
  log.thrown = dist(await posOf(p, 'badge', m.i), m.world);
  // Nothing may leave the visible floor, even after a lot of shaking
  for (let i = 0; i < 4; i++) {
    await p.click('#shake');
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(3000);
  log.offscreen = await p.evaluate(() => __box.stage.items.filter((it) => {
    const v = it.pos.clone().project(__box.stage.camera);
    return Math.abs(v.x) > 1.02 || Math.abs(v.y) > 1.02 || it.pos.y < -0.5;
  }).length);
  const y0 = await p.evaluate(() => scrollY);
  await p.focus('#tidy');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => __box.mode() === 'packed', null, { timeout: 5000 });
  await p.waitForTimeout(1000);
  log.tidied = await p.evaluate(() => Math.max(...__box.stage.items.map((it) => it.pos.distanceTo(it.home.p))).toFixed(3));
  log.labelAfter = await p.textContent('#tidy');
  await p.screenshot({ path: 'lab/check/packed.png' });
  await p.click('#tidy');
  await p.waitForFunction(() => __box.mode() === 'play', null, { timeout: 5000 });
  log.tippedAgain = true;
  log.scrollKept = (await p.evaluate(() => scrollY)) === y0;
  // Leave upwards mid-mess, and everything should return
  await p.evaluate(() => scrollTo(0, document.querySelector('#about').offsetTop));
  await p.waitForTimeout(1600);
  log.backHome = await p.evaluate(() => Math.max(...__box.stage.items.map((it) => it.pos.distanceTo(it.home.p))).toFixed(3));
  log.errs = p.errs;
}
async function touch() {
  const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await toPlay(p);
  const cdp = await p.context().newCDPSession(p);
  const drag = async (x, y, dx, dy) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] });
      await p.waitForTimeout(16);
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(700);
  };
  const m = await where(p, 'coin');
  const y0 = await p.evaluate(() => scrollY);
  await drag(m.x, m.y, 40, 120);
  log.touchMoved = dist(await posOf(p, 'coin', m.i), m.world);
  log.touchKeptScroll = Math.abs((await p.evaluate(() => scrollY)) - y0) < 2;
  const empty = await p.evaluate(() => {
    for (let y = 700; y > 250; y -= 10) for (let x = 20; x < 380; x += 20) if (document.elementFromPoint(x, y)?.id === 'stage' && !__box.play.pick(x, y, true)) return { x, y };
  });
  await drag(empty.x, empty.y, 0, -150);
  log.touchEmptyScrolls = (await p.evaluate(() => scrollY)) - y0 > 50;
  await p.click('.plan-toggle');
  await p.waitForTimeout(200);
  await p.screenshot({ path: 'lab/check/plan-phone.png' });
  await p.click('.plan a[data-for=facts]');
  await p.waitForTimeout(900);
  log.planJump = await p.evaluate(() => Math.abs(document.querySelector('#facts').getBoundingClientRect().top) < 3);
  log.touchErrs = p.errs;
}
async function fallback() {
  const p = await open({}, () => { HTMLCanvasElement.prototype.getContext = () => null; });
  log.no3d = await p.evaluate(() => document.documentElement.className);
  await p.screenshot({ path: 'lab/check/no3d.png', fullPage: true });
}
async function posters() {
  const p = await open({ viewport: { width: 1200, height: 630 } });
  await p.addStyleTag({ content: '.plan,.top__mail{display:none!important}.hero h1{top:6.2rem!important}' });
  await p.waitForTimeout(3200); // the box opens itself first
  await p.screenshot({ path: 'public/og.jpg', type: 'jpeg', quality: 88 });
  const q = await open({ viewport: { width: 1600, height: 1000 } });
  await q.addStyleTag({ content: '.top,h1{display:none!important}html,#ground{background:transparent!important}' });
  await q.waitForTimeout(3200);
  await q.screenshot({ path: 'lab/check/poster.png', omitBackground: true });
}
async function sideways() {
  const p = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  let i = 0;
  for (const id of ['hero', 'about', 'feastale', 'blinkit', 'play', 'contact']) {
    await p.evaluate((id) => scrollTo(0, document.getElementById(id).offsetTop + 60), id);
    await p.waitForTimeout(id === 'play' ? 2200 : 800);
    await p.screenshot({ path: `lab/check/land${i++}.png` });
  }
}
const res = await Promise.allSettled([early(), mouse(), touch(), fallback(), posters(), sideways()]);
res.forEach((r, i) => r.status === 'rejected' && (log['FAILED ' + i] = String(r.reason).slice(0, 400)));
console.log(log);
await b.close();
