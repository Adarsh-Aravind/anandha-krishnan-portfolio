import { LINKS } from './links.js';
import { openPdf } from './viewer.js';
import { reveal, revealAll } from './touches.js';

const $ = (s, r = document) => r.querySelector(s);
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => v * v * (3 - 2 * v);

// ---- links to work samples -------------------------------------------------
for (const el of document.querySelectorAll('[data-link]')) {
  const href = LINKS[el.dataset.link];
  if (!href) continue;
  const a = document.createElement('a');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.append(...el.childNodes);
  el.replaceWith(a);
}

// PDFs on this site open in the viewer. Without script, or with a modifier key, they are plain links.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href$=".pdf"]');
  if (!a || a.closest('dialog') || a.origin !== location.origin || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  openPdf(a.href, a.dataset.title || a.textContent);
});

// ---- header ----------------------------------------------------------------
const plan = $('#plan');
const toggle = $('.plan-toggle');
const setPlan = (open) => {
  plan.classList.toggle('open', open);
  toggle.setAttribute('aria-expanded', open);
};
toggle.addEventListener('click', () => setPlan(!plan.classList.contains('open')));
plan.addEventListener('click', (e) => e.target.closest('a') && setPlan(false));
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && plan.classList.contains('open')) {
    setPlan(false);
    toggle.focus();
  }
});
document.addEventListener('pointerdown', (e) => !e.target.closest('.top') && setPlan(false));

const copyBtn = $('#copy');
copyBtn.addEventListener('click', async () => {
  const address = $('.contact__addr span');
  try {
    await navigator.clipboard.writeText(address.textContent);
    copyBtn.textContent = 'Copied';
  } catch {
    getSelection().selectAllChildren(address);
    copyBtn.textContent = 'Selected, press copy';
  }
  setTimeout(() => (copyBtn.textContent = 'Copy address'), 2200);
});

// ---- the name, one letter at a time ------------------------------------------
const h1 = $('.hero h1');
const letters = [];
for (const word of h1.children) {
  const text = word.textContent;
  word.setAttribute('aria-hidden', 'true');
  word.replaceChildren(
    ...text.split(/(\s)/).filter(Boolean).flatMap((part) =>
      part === ' ' ? [' '] : [...part].map((c) => {
        const el = document.createElement('i');
        el.textContent = c;
        el.style.setProperty('--n', letters.length);
        letters.push({ el, lift: 0 });
        return el;
      }),
    ),
  );
}
h1.setAttribute('aria-label', 'Anandha Krishnan U');
h1.classList.add('split');

// ---- layout ----------------------------------------------------------------
const acts = {};
let vh = innerHeight;
let factsTop = 0; // where Back of the box starts, inside the cover
function measure() {
  vh = $('.hero').offsetHeight;
  for (const el of document.querySelectorAll('[data-act]')) {
    acts[el.dataset.act] = { el, top: el.getBoundingClientRect().top + scrollY, h: el.offsetHeight };
  }
  factsTop = $('#facts').getBoundingClientRect().top + scrollY;
}

const ORDER = ['hero', 'open', 'mail', 'pages', 'bag', 'phone', 'play'];
const PINK = ['#ff9dc4', '#7a0f42'];
const YELLOW = ['#ffc62b', '#7d4300'];
const LEAF = ['#0a5c3c', '#011a10'];
// [ground, shadow] for each act
const GROUND = { hero: PINK, open: PINK, mail: YELLOW, pages: YELLOW, bag: ['#66d9c6', '#0b4f48'], phone: PINK, play: LEAF, close: PINK };
const NAV = { hero: '', open: 'about', mail: 'feastale', pages: 'feastale', bag: 'blinkit', phone: 'eva', play: 'play' };

const mix = (a, b, k) => {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = n(a);
  const y = n(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * k)).join(',')})`;
};

const NAMES = {
  badge: 'A campaign badge. Marketing.',
  cog: 'A cog. Operations.',
  coin: 'A sale, made over the counter.',
  parcel: 'An order, ready to go.',
  envelope: 'One of about 70 outreach contacts.',
  page: 'A page of strategy.',
  phone: 'Eva Mobiles, Aroor.',
  bag: 'Blinkit, Goa.',
  carton: 'Milk, from the store in Goa.',
  can: 'A tin, from the store in Goa.',
  tomato: 'A tomato. Throw it gently.',
  packet: 'Biscuits, from the store in Goa.',
};

// ---- 3D --------------------------------------------------------------------
async function start3D() {
  await Promise.race([
    document.fonts.load('800 80px "Anek Malayalam Variable"', 'Anandha 14'),
    new Promise((r) => setTimeout(r, 3500)),
  ]);
  const [{ Stage }, { Play }] = await Promise.all([import('./scene/stage.js'), import('./scene/play.js')]);
  const canvas = $('#stage');
  const tag = $('#tag');
  const shake = $('#shake');
  const tidy = $('#tidy');
  const stage = new Stage(canvas, { reduced });
  const play = new Play(stage);
  const pose = { pos: stage.items[0].pos.clone(), quat: stage.items[0].quat.clone(), scale: 1 };

  let sy = scrollY;
  let dirty = true;
  let last = performance.now();
  let currentNav = null;
  let mode = 'scroll'; // scroll | play | packing | packed | opening
  let tween = null;
  const lid = { v: 1, to: 1 };
  // On arrival the box opens itself. Skipped with reduced motion, or when landing further down.
  const intro = { t: 0, lid: 0, float: 0, done: false };
  if (reduced || sy > vh * 0.3) Object.assign(intro, { lid: 1, float: 1, done: true });
  const mouse = { x: 0, y: 0, on: false };

  const range = (a, b) => clamp01((sy - a) / (b - a));
  const step = (v) => (reduced ? Math.round(v) : v);
  const ZERO = { float: 0, mail: 0, mailBack: 0, pages: 0, cut: 0, pagesBack: 0, bag: 0, unpack: 0, phone: 0, spin: 0 };

  function scrollState() {
    const { mail, pages, bag, phone, play: pl, facts } = acts;
    if (sy >= facts.top) return ZERO;
    const inn = (act, a, b) => step(range(act.top + vh * a, act.top + vh * b));
    return {
      float: intro.float * (1 - step(range(vh * 0.04, vh * 0.8))),
      mail: inn(mail, -0.75, 0.55),
      mailBack: inn(pages, -0.95, -0.1),
      pages: inn(pages, -0.4, 0.3),
      cut: inn(pages, 0.5, 1.15),
      pagesBack: inn(bag, -0.95, -0.3),
      bag: inn(bag, -0.6, 0.1) * (1 - inn(phone, -0.95, -0.25)),
      unpack: inn(bag, -0.05, 0.95) * (1 - inn(phone, -1.15, -0.6)),
      phone: inn(phone, -0.6, 0.05) * (1 - inn(pl, -0.85, -0.3)),
      spin: reduced ? 0.06 : range(phone.top - vh * 0.6, phone.top + vh * 0.75),
    };
  }

  function placeCamera() {
    let from = 'hero';
    let to = 'hero';
    let k = 0;
    if (sy >= acts.facts.top) {
      from = to = 'close';
    } else {
      for (let i = 1; i < ORDER.length; i++) {
        const a = acts[ORDER[i]];
        if (sy < a.top - vh) break;
        from = ORDER[i - 1];
        to = ORDER[i];
        k = range(a.top - vh, to === 'play' ? a.top - vh * 0.12 : a.top);
      }
    }
    k = reduced ? Math.round(k) : smooth(k);
    stage.setCamera(from, to, k);
    // The ground changes colour quickly, in the middle of the move.
    const g = smooth(clamp01((k - 0.3) / 0.4));
    root.style.setProperty('--ground', mix(GROUND[from][0], GROUND[to][0], g));
    stage.shadowMat.color.set(mix(GROUND[from][1], GROUND[to][1], g));

    // Lighter shadows on the first screen, where things hang in the air.
    stage.shadowMat.opacity = from === 'hero' ? 0.15 + 0.19 * k : 0.34;

    const closing = sy >= acts.close.top - vh * 0.5;
    const covered = sy >= acts.facts.top - vh * 0.4;
    const nav = closing ? '' : !covered ? NAV[k > 0.5 ? to : from] : sy >= factsTop - vh * 0.4 ? 'facts' : 'research';
    root.classList.toggle('at-close', closing);
    if (nav !== currentNav) {
      currentNav = nav;
      for (const a of plan.querySelectorAll('a')) {
        if (a.dataset.for === nav) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    }
  }

  // Copy fades as its act arrives and leaves, so it never runs into the next one.
  const copies = [...document.querySelectorAll('.act')].map((el) => ({ act: el.dataset.act, el: el.querySelector('.act__pin') }));
  function fadeCopy() {
    for (const c of copies) {
      const a = acts[c.act];
      const arriving = (a.top - sy) / vh;
      const leaving = c.act === 'close' ? 0 : (sy - (a.top + a.h - vh)) / vh;
      const o = Math.min(1 - clamp01((arriving - 0.06) / 0.44), 1 - clamp01(leaving / (c.act === 'play' ? 1 : 0.28)));
      if (c.o !== o) c.el.style.opacity = c.o = o;
      if (o > 0.3) reveal(c.el);
    }
    const inFacts = sy > acts.facts.top + vh * 0.12 && sy < acts.close.top - vh * 0.1;
    root.classList.toggle('in-facts', inFacts);
  }

  function setMode(m) {
    mode = m;
    canvas.classList.toggle('is-live', m === 'play');
    if (m !== 'play') {
      canvas.classList.remove('can-grab', 'is-holding');
      tag.classList.remove('on');
    }
    tidy.textContent = m === 'packed' || m === 'opening' ? 'Tip it out again' : 'Put it all back';
    shake.disabled = m !== 'play';
  }

  // Send every item from wherever it is to wherever scroll wants it.
  function sendHome(duration, stagger, done) {
    for (const it of stage.items) {
      it.fromPos = it.pos.clone();
      it.fromQuat = it.quat.clone();
      it.fromScale = it.scale;
      it.delay = Math.random() * stagger;
    }
    tween = { t: 0, duration, stagger, done };
  }

  shake.addEventListener('click', () => {
    if (mode === 'play') play.burst(0.85);
    dirty = true;
  });
  tidy.addEventListener('click', () => {
    if (mode === 'play') {
      play.stop();
      setMode('packing');
      sendHome(reduced ? 0.01 : 0.75, reduced ? 0 : 0.7, () => {
        lid.to = 0;
        setMode('packed');
      });
    } else if (mode === 'packed') {
      lid.to = 1;
      setMode('opening');
    }
    dirty = true;
  });

  // ---- pointer ----
  const placeTag = (x, y) => {
    const w = tag.offsetWidth;
    const left = Math.min(innerWidth - w - 12, Math.max(12, x - w / 2));
    tag.style.transform = `translate(${left}px, ${Math.max(12, y - 92)}px)`;
  };
  const grab = (x, y, touch) => {
    const it = play.grab(x, y, touch);
    if (!it) return false;
    tag.textContent = NAMES[it.type];
    placeTag(x, y);
    tag.classList.add('on');
    canvas.classList.add('is-holding');
    return true;
  };
  const drop = () => {
    play.release();
    tag.classList.remove('on');
    canvas.classList.remove('is-holding');
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || e.pointerType === 'touch' || e.button !== 0) return;
    if (grab(e.clientX, e.clientY)) e.preventDefault();
  });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, on: true });
    stage.pointer.tx = (e.clientX / innerWidth) * 2 - 1;
    stage.pointer.ty = (e.clientY / innerHeight) * 2 - 1;
    if (mode !== 'play') return;
    if (play.held) {
      play.move(e.clientX, e.clientY);
      placeTag(e.clientX, e.clientY);
    } else if (e.target === canvas) {
      canvas.classList.toggle('can-grab', !!play.pick(e.clientX, e.clientY));
    }
  });
  addEventListener('pointerup', (e) => e.pointerType !== 'touch' && drop());
  addEventListener('blur', drop);
  // Touch: only block page scrolling when a finger lands on something.
  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (mode !== 'play' || e.touches.length > 1) return;
      const t = e.touches[0];
      if (grab(t.clientX, t.clientY, true)) e.preventDefault();
    },
    { passive: false },
  );
  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (!play.held) return;
      e.preventDefault();
      const t = e.touches[0];
      play.move(t.clientX, t.clientY);
      placeTag(t.clientX, t.clientY - 30);
    },
    { passive: false },
  );
  canvas.addEventListener('touchend', drop);
  canvas.addEventListener('touchcancel', drop);

  // ---- first screen ----
  document.documentElement.addEventListener('pointerleave', () => (mouse.on = false));
  function heroFrame(dt, now) {
    if (!intro.done) {
      intro.t += dt * (sy > vh * 0.1 ? 3 : 1);
      intro.lid = clamp01((intro.t - 0.55) / 1.15);
      intro.float = clamp01((intro.t - 0.85) / 1.5);
      if (intro.t > 1.05) h1.classList.add('hop');
      if (intro.float === 1) intro.done = true;
      dirty = true;
    }
    if (reduced || sy > vh * 0.85) return;
    stage.time = now / 1000;
    stage.pushFloats(mouse.on ? { x: (mouse.x / innerWidth) * 2 - 1, y: 1 - (mouse.y / vh) * 2 } : null, dt);
    dirty = true;
    // Letters near the mouse stretch up towards it.
    const reach = innerWidth * 0.13;
    for (const l of letters) {
      l.x ??= l.el.getBoundingClientRect().left + l.el.offsetWidth / 2;
      const near = mouse.on && mouse.y < vh * 0.5 ? Math.max(0, 1 - Math.abs(mouse.x - l.x) / reach) : 0;
      l.lift += (smooth(near) - l.lift) * (1 - Math.exp(-dt * 10));
      const v = l.lift < 0.002 ? '' : `1 ${(1 + l.lift * 0.2).toFixed(4)}`;
      if (l.v !== v) l.el.style.scale = l.v = v;
    }
  }

  // ---- loop ----
  const nearPlay = () => scrollY > acts.play.top - vh * 0.14 && scrollY < acts.facts.top;

  function updateItems(dt) {
    if (tween) {
      tween.t += dt;
      dirty = true;
    }
    if (!dirty) return;
    const s = scrollState();
    for (const it of stage.items) {
      stage.scrollPose(it, s, pose);
      if (tween) {
        const k = smooth(clamp01((tween.t - it.delay) / tween.duration));
        it.pos.lerpVectors(it.fromPos, pose.pos, k);
        it.pos.y += Math.sin(k * Math.PI) * 1.8;
        it.quat.slerpQuaternions(it.fromQuat, pose.quat, k);
        it.scale = it.fromScale + (pose.scale - it.fromScale) * k;
      } else {
        it.pos.copy(pose.pos);
        it.quat.copy(pose.quat);
        it.scale = pose.scale;
      }
    }
    if (tween && tween.t > tween.duration + tween.stagger) {
      const { done } = tween;
      tween = null;
      done?.();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (document.hidden || root.classList.contains('no3d')) return;

    const d = scrollY - sy;
    if (d) {
      sy = reduced || Math.abs(d) < 0.4 ? scrollY : sy + d * (1 - Math.exp(-dt * 11));
      dirty = true;
    }
    if (mode !== 'play' && !reduced) {
      const p = stage.pointer;
      const k = 1 - Math.exp(-dt * 5);
      const ex = p.tx - p.x;
      const ey = p.ty - p.y;
      if (Math.abs(ex) + Math.abs(ey) > 0.002) {
        p.x += ex * k;
        p.y += ey * k;
        dirty = true;
      }
    }

    if (mode === 'scroll') heroFrame(dt, now);
    if (sy > vh * 0.5) play.load();
    if (mode === 'scroll') {
      // Wait for the camera to arrive, so a jump past this act does not set it off,
      // and for the lid to finish opening, or it would stay over the box.
      if (intro.done && nearPlay() && Math.abs(scrollY - sy) < vh * 0.3 && play.world && !tween) {
        placeCamera();
        play.start(!reduced);
        setMode('play');
      }
    } else if (!nearPlay()) {
      play.stop();
      setMode('scroll');
      lid.v = lid.to = 1;
      tween = null;
      if (scrollY < acts.facts.top) sendHome(reduced ? 0.01 : 0.55, 0.15);
      dirty = true;
    }

    if (mode === 'play') {
      if (play.step(dt)) dirty = true;
    } else {
      updateItems(dt);
    }
    if (lid.v !== lid.to) {
      const gap = lid.to - lid.v;
      lid.v = reduced ? lid.to : lid.v + Math.sign(gap) * Math.min(Math.abs(gap), dt / 0.75);
      dirty = true;
      if (mode === 'opening' && lid.v === 1) setMode('scroll');
    }

    if (!dirty) return;
    dirty = false;
    placeCamera();
    fadeCopy();
    const { facts } = acts;
    if (sy > facts.top + 30 && sy < facts.top + facts.h - vh - 30) return; // fully covered
    let open = intro.lid;
    if (sy >= facts.top) open = 0;
    else if (mode === 'packed' || mode === 'opening') open = lid.v;
    stage.setLid(open);
    stage.writeItems();
    stage.render();
  }

  const refit = () => {
    measure();
    stage.resize();
    for (const l of letters) l.x = undefined;
    if (mode === 'play') {
      placeCamera();
      play.bounds();
    }
    dirty = true;
  };
  let rw = innerWidth;
  let rh = innerHeight;
  addEventListener('resize', () => {
    // Phone browsers resize when the address bar slides away. Ignore that.
    if (innerWidth === rw && Math.abs(innerHeight - rh) < 130 && matchMedia('(pointer: coarse)').matches) return;
    rw = innerWidth;
    rh = innerHeight;
    refit();
  });
  new ResizeObserver(() => {
    measure();
    dirty = true;
  }).observe($('main'));
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    root.classList.add('no3d');
    revealAll();
    for (const el of copies.map((c) => c.el)) el.style.opacity = '';
  });

  measure();
  setMode('scroll');
  requestAnimationFrame(frame);
  root.classList.add('ready');
  if (import.meta.env.DEV) window.__box = { stage, play, acts, mode: () => mode };
}

measure();
start3D().catch((err) => {
  console.error(err);
  root.classList.add('no3d');
  revealAll();
});
