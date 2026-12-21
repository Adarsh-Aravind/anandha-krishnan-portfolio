// Everything printed on the box, the envelopes and the pages is drawn here.
import * as THREE from 'three';

export const C = {
  ink: '#2b0a1d',
  magenta: '#d4145a',
  magentaDeep: '#a30d45',
  pink: '#ff9dc4',
  turmeric: '#ffc62b',
  leaf: '#0a5c3c',
  leafLight: '#17845a',
  turquoise: '#66d9c6',
  white: '#fff8f2',
  orange: '#ff7a2f',
};
const FONT = '"Anek Malayalam Variable", "Anek Malayalam", sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function toTexture(c, { repeat = false, color = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ---- icons ----------------------------------------------------------------
// Line icons on a 32 grid, printed on the box, the badges and the labels.
const ICONS = {
  megaphone: 'M6 13v6h4l11 6V7L10 13zM10 19l2 7h3l-1.6-5M25 12.5a5 5 0 0 1 0 7',
  chart: 'M5 27h22M9 22v-6M15 22v-11M21 22V6',
  mail: 'M4 8h24v17H4zM4 9l12 9 12-9',
  target: 'M27 16a11 11 0 1 1-11-11M21.5 16a5.500 5.500 0 1 1-5.500-5.500M16 16L27 5M22.500 5.500V9.500H26.500',
  chat: 'M5 7h22v15H15l-6 5v-5H5zM11 14.500h.010M16 14.500h.010M21 14.500h.010',
  truck: 'M3 9h16v13H3zM19 14h5l5 4v4H19M9 25a2.500 2.500 0 1 0 0-.010M23 25a2.500 2.500 0 1 0 0-.010',
  bolt: 'M18 3L7 18h8l-2 11 12-16h-8z',
  rupee: 'M9 6h14M9 12h14M9 6h4c9 0 9 12 0 12H9l10 9',
};
function icon(g, name, x, y, size, color, weight = 2.6, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(size / 32, size / 32);
  g.translate(-16, -16);
  g.strokeStyle = color;
  g.lineWidth = weight;
  g.lineCap = g.lineJoin = 'round';
  g.stroke(new Path2D(ICONS[name]));
  g.restore();
}
const PRINTS = [['megaphone', 'turmeric'], ['chart', 'white'], ['mail', 'pink'], ['target', 'turmeric'], ['chat', 'white'], ['truck', 'pink']];

// ---- box print ------------------------------------------------------------
export function lidTop() {
  const [c, g] = canvas(2048, 1446);
  g.fillStyle = C.magenta;
  g.fillRect(0, 0, c.width, c.height);
  const cols = 6, rows = 4;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const [name, color] = PRINTS[(i + j * 2) % PRINTS.length];
      icon(g, name, ((i + 0.5) * c.width) / cols, ((j + 0.5) * c.height) / rows, 190, C[color], 2.8);
    }
  }
  return toTexture(c);
}

export function sideStrip(aspect) {
  const h = 256;
  const [c, g] = canvas(Math.round(h * aspect), h);
  g.fillStyle = C.magenta;
  g.fillRect(0, 0, c.width, h);
  g.fillStyle = C.turmeric;
  g.fillRect(0, h - 34, c.width, 34);
  const count = Math.round(c.width / 215);
  for (let i = 0; i < count; i++) {
    const [name, color] = PRINTS[i % PRINTS.length];
    icon(g, name, (i + 0.5) * (c.width / count), 112, 124, C[color], 2.8);
  }
  return toTexture(c);
}

// ---- paper goods ----------------------------------------------------------
export function envelopeFront() {
  const [c, g] = canvas(512, 333);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 333);
  g.fillStyle = C.magenta;
  g.beginPath();
  g.roundRect(400, 28, 82, 100, 6);
  g.fill();
  icon(g, 'megaphone', 441, 78, 62, C.turmeric, 3);
  g.fillStyle = C.ink;
  [[190, 178, 190], [190, 210, 230], [190, 242, 140]].forEach(([x, y, w]) => {
    g.beginPath();
    g.roundRect(x, y, w, 11, 5);
    g.fill();
  });
  return toTexture(c);
}

export function envelopeBack() {
  const [c, g] = canvas(512, 333);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 512, 333);
  g.strokeStyle = 'rgba(43,10,29,.28)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(0, 333); g.lineTo(215, 160);
  g.moveTo(512, 333); g.lineTo(297, 160);
  g.stroke();
  g.fillStyle = 'rgba(43,10,29,.07)';
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(256, 205); g.lineTo(512, 0);
  g.fill();
  g.beginPath();
  g.moveTo(0, 0); g.lineTo(256, 205); g.lineTo(512, 0);
  g.stroke();
  return toTexture(c);
}

// Slides: the page number and one simple chart shape each. The shapes carry no real figures.
export function pageFace(n, kept) {
  const [c, g] = canvas(640, 360);
  const pal = [C.turquoise, C.pink, C.white, C.orange];
  const bg = kept ? C.magenta : pal[n % 4];
  const fg = kept ? C.turmeric : C.ink;
  g.fillStyle = bg;
  g.fillRect(0, 0, 640, 360);
  g.fillStyle = g.strokeStyle = fg;
  g.font = `800 190px ${FONT}`;
  g.fontStretch = 'extra-condensed';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(String(n), 36, 182);
  for (let i = 0; i < 4; i++) g.fillRect(38, 222 + i * 28, [150, 170, 140, 90][i], 11);
  g.save();
  g.translate(270, 44);
  g.lineCap = g.lineJoin = 'round';
  const kind = n % 5;
  if (kind === 1) [80, 130, 110, 190, 250].forEach((h, i) => g.fillRect(i * 66, 272 - h, 46, h));
  if (kind === 2) [330, 250, 160, 80].forEach((w, i) => g.fillRect((330 - w) / 2, i * 70, w, 54));
  if (kind === 3) {
    g.lineWidth = 58;
    g.lineCap = 'butt';
    [[-1.57, 1.5, 1], [1.6, 3.4, 0.55], [3.5, 4.6, 0.3]].forEach(([a, b, o]) => {
      g.globalAlpha = o;
      g.beginPath();
      g.arc(165, 136, 102, a, b);
      g.stroke();
    });
  }
  if (kind === 4) {
    g.lineWidth = 16;
    g.stroke(new Path2D('M8 250L90 170L170 200L250 90L320 20M262 20H320V78'));
  }
  if (kind === 0) {
    g.lineWidth = 10;
    g.strokeRect(6, 6, 318, 260);
    g.stroke(new Path2D('M165 6V266M6 136H324'));
    [[85, 70], [240, 200], [250, 62]].forEach(([x, y]) => {
      g.beginPath();
      g.arc(x, y, 24, 0, 7);
      g.fill();
    });
  }
  g.restore();
  return toTexture(c);
}

export function phoneScreen() {
  const [c, g] = canvas(512, 1080);
  g.fillStyle = C.turmeric;
  g.fillRect(0, 0, 512, 1080);
  g.fillStyle = C.magenta;
  g.fillRect(0, 0, 512, 190);
  g.fillStyle = C.ink;
  g.beginPath();
  g.roundRect(196, 26, 120, 34, 17);
  g.fill();
  // A conversation that ends in a sale
  [[36, 250, 330, 120, C.white], [146, 400, 330, 90, C.magenta], [36, 520, 270, 90, C.white], [146, 640, 330, 150, C.magenta]].forEach(([x, y, w, h, col], i) => {
    g.fillStyle = col;
    g.beginPath();
    g.roundRect(x, y, w, h, 34);
    g.fill();
    g.fillStyle = i % 2 ? C.pink : C.ink;
    for (let k = 0; k * 34 + 60 < h; k++) g.fillRect(x + 34, y + 36 + k * 34, w - (k % 2 ? 150 : 70), 13);
  });
  g.fillStyle = C.leaf;
  g.beginPath();
  g.roundRect(36, 890, 440, 130, 40);
  g.fill();
  icon(g, 'rupee', 256, 955, 84, C.white, 3.4);
  return toTexture(c);
}

export function label(bg, fg, kind) {
  const [c, g] = canvas(768, 384);
  g.fillStyle = bg;
  g.fillRect(0, 0, 768, 384);
  g.fillStyle = fg;
  if (kind === 'bolt') icon(g, 'bolt', 384, 192, 270, fg, 3);
  for (let i = 0; i < 8; i++) {
    if (kind === 'stripes') g.fillRect(i * 96 + 24, 34, 48, 316);
    if (kind === 'dots') {
      g.beginPath();
      g.arc(i * 96 + 48, i % 2 ? 250 : 134, 40, 0, 7);
      g.fill();
    }
  }
  g.fillRect(0, 0, 768, 34);
  g.fillRect(0, 350, 768, 34);
  return toTexture(c);
}

// ---- small things ---------------------------------------------------------
export const BADGES = [['megaphone', 'turmeric', 'magentaDeep'], ['chart', 'turquoise', 'ink'], ['chat', 'white', 'magenta'], ['target', 'orange', 'white'], ['mail', 'pink', 'magentaDeep']];
export function badgeFace([name, bg, fg]) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = C[bg];
  g.fillRect(0, 0, 256, 256);
  icon(g, name, 128, 128, 158, C[fg], 3);
  return toTexture(c);
}

export function coinFace() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#f2b01e';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#a86a06';
  g.lineWidth = 9;
  g.beginPath();
  g.arc(128, 128, 106, 0, 7);
  g.stroke();
  icon(g, 'rupee', 128, 128, 142, '#a86a06', 3.6);
  return toTexture(c);
}

// Brown card with a strip of tape
export function parcelFace() {
  const [c, g] = canvas(128, 128);
  g.fillStyle = '#c98f55';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = C.turquoise;
  g.fillRect(48, 0, 32, 128);
  return toTexture(c);
}

// Greyscale noise for bump maps.
export function noise(size = 256, strength = 60, cell = 1) {
  const [c, g] = canvas(size, size);
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = Math.sin(Math.floor(x / cell) * 127.1 + Math.floor(y / cell) * 311.7) * 43758.5453;
      const v = 128 + (n - Math.floor(n) - 0.5) * strength;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, { repeat: true, color: false });
}
