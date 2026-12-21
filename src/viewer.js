// A small PDF viewer in the site's own style. The PDF library only loads when it is first opened.
const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="${d}"/></svg>`;
const ZOOMS = [1, 1.25, 1.5, 2, 2.75];

let lib;
function loadLib() {
  lib ??= Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker')]).then(([pdfjs, { default: PdfWorker }]) => {
    pdfjs.GlobalWorkerOptions.workerPort = new PdfWorker();
    return pdfjs;
  });
  lib.catch(() => (lib = null));
  return lib;
}

const dlg = document.createElement('dialog');
dlg.className = 'pdf';
dlg.setAttribute('aria-labelledby', 'pdf-title');
dlg.innerHTML = `
  <div class="pdf__bar">
    <p class="pdf__name"><strong id="pdf-title"></strong><span class="pdf__count"></span></p>
    <div class="pdf__tools">
      <button type="button" data-do="out" aria-label="Zoom out">${icon('M5 12h14')}</button>
      <button type="button" data-do="in" aria-label="Zoom in">${icon('M12 5v14M5 12h14')}</button>
      <a data-do="save" download aria-label="Download the PDF">${icon('M12 4v11M7 10.5l5 5 5-5M5 20h14')}</a>
      <button type="button" data-do="close" aria-label="Close">${icon('M6 6l12 12M18 6L6 18')}</button>
    </div>
  </div>
  <div class="pdf__scroll" tabindex="0" role="region" aria-label="Pages"><div class="pdf__pages"></div><p class="pdf__note" role="status"></p></div>`;
document.body.append(dlg);
const $ = (s) => dlg.querySelector(s);
const scroller = $('.pdf__scroll');
const list = $('.pdf__pages');
const note = $('.pdf__note');
const count = $('.pdf__count');
const outBtn = $('[data-do=out]');
const inBtn = $('[data-do=in]');

let pdfjs;
let task = null; // the open document
let pages = [];
let zoom = 0;
let token = 0;

const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      const p = pages.find((x) => x.el === e.target);
      if (!p) continue;
      p.near = e.isIntersecting;
      if (p.near) draw(p);
    }
  },
  { root: scroller, rootMargin: '60% 0px' },
);

function layout() {
  if (!pages.length) return;
  // Keep the reader's place when the page size changes.
  const keepY = (scroller.scrollTop + scroller.clientHeight / 2) / scroller.scrollHeight;
  const room = scroller.clientWidth - (scroller.clientWidth < 600 ? 16 : 56);
  const width = Math.min(room, 880) * ZOOMS[zoom];
  for (const p of pages) {
    p.scale = width / p.size.width;
    p.el.style.width = `${width}px`;
    p.el.style.height = `${p.size.height * p.scale}px`;
    p.el.style.setProperty('--total-scale-factor', p.scale);
  }
  if (keepY > 0 && scroller.scrollTop > 0) scroller.scrollTop = keepY * scroller.scrollHeight - scroller.clientHeight / 2;
  scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  outBtn.disabled = zoom === 0;
  inBtn.disabled = zoom === ZOOMS.length - 1;
  for (const p of pages) if (p.near) draw(p);
}

async function draw(p) {
  if (p.drawn === p.scale) return;
  p.drawn = p.scale;
  p.job?.cancel();
  // Sharp on dense screens, but never a canvas so big that a phone drops it.
  const { width, height } = p.size;
  const sharp = Math.min(p.scale * Math.min(devicePixelRatio || 1, 2.5), Math.sqrt(12e6 / (width * height)));
  const canvas = document.createElement('canvas');
  const viewport = p.page.getViewport({ scale: sharp });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  try {
    p.job = p.page.render({ canvas, viewport });
    await p.job.promise;
    p.el.querySelector('canvas')?.remove();
    p.el.prepend(canvas);
    p.el.classList.add('is-drawn');
    if (!p.text) {
      // Real text over the picture, so it can be selected and read aloud.
      p.text = document.createElement('div');
      p.text.className = 'pdf__text';
      p.el.append(p.text);
      await new pdfjs.TextLayer({ textContentSource: p.page.streamTextContent(), container: p.text, viewport: p.page.getViewport({ scale: p.scale }) }).render();
    }
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') console.error(err);
  }
}

function showCount() {
  if (!pages.length) return;
  const mid = scroller.scrollTop + scroller.clientHeight / 2;
  let n = pages.findIndex((p) => p.el.offsetTop + p.el.offsetHeight > mid);
  if (n < 0) n = pages.length - 1;
  count.textContent = pages.length > 1 ? `Page ${n + 1} of ${pages.length}` : '1 page';
}

function clear() {
  token++;
  seen.disconnect();
  for (const p of pages) p.job?.cancel();
  pages = [];
  list.replaceChildren();
  task?.destroy();
  task = null;
}

export async function openPdf(href, title) {
  clear();
  const mine = token;
  zoom = 0;
  $('#pdf-title').textContent = title;
  $('[data-do=save]').href = href;
  count.textContent = '';
  note.textContent = 'Opening…';
  note.classList.add('quiet');
  list.innerHTML = '<div class="pdf__page pdf__page--wait"></div>'; // a shimmering sheet until the real pages arrive
  if (!dlg.open) dlg.showModal();
  document.documentElement.classList.add('pdf-open'); // the page behind stays put
  scroller.focus({ preventScroll: true });
  try {
    pdfjs = await loadLib();
    if (mine !== token) return;
    task = pdfjs.getDocument({ url: href });
    const doc = await task.promise;
    const got = await Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1)));
    if (mine !== token) return;
    list.replaceChildren();
    pages = got.map((page, i) => {
      const el = document.createElement('div');
      el.className = 'pdf__page';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', `Page ${i + 1}`);
      list.append(el);
      return { page, el, size: page.getViewport({ scale: 1 }) };
    });
    note.textContent = '';
    scroller.scrollTop = 0;
    layout();
    showCount();
    pages.forEach((p) => seen.observe(p.el));
  } catch (err) {
    if (mine !== token) return;
    console.error(err);
    list.replaceChildren();
    note.classList.remove('quiet');
    note.innerHTML = 'This didn’t open here. <a target="_blank" rel="noopener">Open the file instead</a>.';
    note.querySelector('a').href = href;
  }
}

const setZoom = (z) => {
  const next = Math.max(0, Math.min(ZOOMS.length - 1, z));
  if (next === zoom || !pages.length) return;
  zoom = next;
  layout();
  showCount();
};
const outside = (e) => {
  const r = dlg.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};
dlg.addEventListener('click', (e) => {
  if (e.target === dlg && outside(e)) dlg.close();
  const act = e.target.closest('[data-do]')?.dataset.do;
  if (act === 'close') dlg.close();
  if (act === 'in') setZoom(zoom + 1);
  if (act === 'out') setZoom(zoom - 1);
});
dlg.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey) return;
  if (e.key === '+' || e.key === '=') setZoom(zoom + 1);
  if (e.key === '-') setZoom(zoom - 1);
});
dlg.addEventListener('close', () => {
  document.documentElement.classList.remove('pdf-open');
  clear();
});
scroller.addEventListener('scroll', showCount, { passive: true });
new ResizeObserver(() => dlg.open && layout()).observe(scroller);
