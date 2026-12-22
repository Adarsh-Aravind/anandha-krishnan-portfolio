// Draws the PNG icons from public/favicon.svg: node scripts/icons.mjs
import fs from 'node:fs';
import { chromium } from 'playwright-core';
const svg = fs.readFileSync('public/favicon.svg', 'utf8');
const full = svg.replace(/ rx="[\d.]+"/, ''); // phones round the corners themselves
const b = await chromium.launch({ executablePath: process.env.CHROME });
for (const [file, size, art] of [['favicon-32.png', 32, svg], ['apple-touch-icon.png', 180, full], ['icon-192.png', 192, full], ['icon-512.png', 512, full]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`);
  await p.screenshot({ path: `public/${file}`, omitBackground: true });
}
await b.close();
