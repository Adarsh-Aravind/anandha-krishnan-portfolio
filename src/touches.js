// The small interactions: the sticky bar, the message form, tabs, counting numbers and reveals.
import { FORM_ENDPOINT } from './links.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMAIL = 'anandakrishnan6934@gmail.com';
const TICK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>';

// ---- reveal and count up ---------------------------------------------------
root.classList.add('can-reveal');
function countUp(el) {
  const end = +el.dataset.count;
  if (reduced) return;
  el.style.minWidth = `${el.offsetWidth}px`;
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 1100);
    el.textContent = Math.round(end * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function reveal(el) {
  if (el.classList.contains('seen')) return;
  el.classList.add('seen');
  $$('[data-count]', el).forEach(countUp);
}
export const revealAll = () => $$('.reveal, .act__pin').forEach((el) => el.classList.add('seen'));
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (reveal(e.target), io.unobserve(e.target))), { rootMargin: '0px 0px -12% 0px' });
$$('.reveal').forEach((el) => io.observe(el));

// ---- sticky bar ------------------------------------------------------------
const bar = $('.bar');
const hero = $('#hero');
const play = $('#play');
const contact = $('#contact');
function placeBar() {
  const h = innerHeight;
  const past = hero.getBoundingClientRect().bottom < h * 0.45;
  const p = play.getBoundingClientRect();
  const playing = p.top < h * 0.6 && p.bottom > h * 0.35;
  const on = past && !playing && contact.getBoundingClientRect().top > h * 0.6;
  bar.classList.toggle('on', on);
  bar.inert = !on;
  root.classList.toggle('past-hero', past);
}
addEventListener('scroll', placeBar, { passive: true });
addEventListener('resize', placeBar);

// ---- the form --------------------------------------------------------------
const form = $('#write');
const send = $('.send');
const sendText = $('.send__text');
const note = $('.form__note');
const rules = {
  name: (v) => v.trim().length > 1,
  email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
  message: (v) => v.trim().length > 9,
};
function check(input) {
  const ok = rules[input.name](input.value);
  const box = input.closest('.field');
  box.classList.toggle('ok', ok);
  if (ok) {
    box.classList.remove('bad');
    input.removeAttribute('aria-invalid');
  }
  return ok;
}
const inputs = $$('input, textarea', form);
for (const input of inputs) {
  input.insertAdjacentHTML('afterend', TICK);
  input.addEventListener('input', () => {
    check(input);
    if (send.dataset.state) setSend('');
  });
}
function setSend(state, text = 'Send') {
  send.dataset.state = state;
  sendText.textContent = text;
  if (state !== 'done') note.textContent = '';
}
send.insertAdjacentHTML('beforeend', TICK);
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (send.dataset.state === 'busy') return;
  const bad = inputs.filter((i) => !check(i));
  for (const i of bad) {
    i.closest('.field').classList.add('bad');
    i.setAttribute('aria-invalid', 'true');
  }
  if (bad.length) return bad[0].focus();
  const { name, email, message: text } = Object.fromEntries(new FormData(form));
  if (!FORM_ENDPOINT) {
    // No form service is set up, so hand the message to the visitor's own email app and say exactly that.
    const link = document.createElement('a');
    link.href = `mailto:${EMAIL}?subject=${encodeURIComponent(`Message from ${name.trim()}`)}&body=${encodeURIComponent(`${text.trim()}\n\n${name.trim()}\n${email.trim()}`)}`;
    form.dataset.mailto = link.href;
    link.click();
    setSend('done', 'Opened in your email');
    note.textContent = 'Press send there to finish. If nothing opened, copy my address below.';
    return;
  }
  setSend('busy', 'Sending');
  try {
    const r = await fetch(FORM_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ name, email, message: text }) });
    if (!r.ok) throw new Error(r.status);
    setSend('done', 'Sent');
    note.textContent = 'Thank you. I’ll write back to the email you gave.';
  } catch {
    setSend('');
    note.textContent = 'That didn’t send. Please try again, or copy my address below.';
  }
});

// ---- sliding tabs ----------------------------------------------------------
const tabs = $('.tabs');
const panels = $$('.panel', tabs);
const list = document.createElement('div');
list.className = 'tabs__list';
list.setAttribute('role', 'tablist');
list.setAttribute('aria-label', 'Education and skills');
const pill = document.createElement('span');
pill.className = 'tabs__pill';
list.append(pill);
const buttons = panels.map((panel, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = `tab-${i}`;
  b.textContent = panel.dataset.tab;
  b.setAttribute('role', 'tab');
  b.setAttribute('aria-controls', (panel.id = `panel-${i}`));
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', b.id);
  panel.tabIndex = 0;
  b.addEventListener('click', () => pick(i));
  list.append(b);
  return b;
});
let current = 0;
function movePill() {
  const b = buttons[current];
  pill.style.width = `${b.offsetWidth}px`;
  pill.style.transform = `translateX(${b.offsetLeft}px)`;
}
function pick(i, focus) {
  tabs.style.setProperty('--dir', i >= current ? 1 : -1);
  current = i;
  buttons.forEach((b, k) => {
    b.setAttribute('aria-selected', k === i);
    b.tabIndex = k === i ? 0 : -1;
    panels[k].classList.toggle('on', k === i);
    panels[k].inert = k !== i;
  });
  movePill();
  if (focus) buttons[i].focus();
}
list.addEventListener('keydown', (e) => {
  const n = buttons.length;
  const to = { ArrowRight: (current + 1) % n, ArrowLeft: (current + n - 1) % n, Home: 0, End: n - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  pick(to, true);
});
tabs.prepend(list);
tabs.classList.add('live');
pick(0);
new ResizeObserver(movePill).observe(list);

placeBar();
