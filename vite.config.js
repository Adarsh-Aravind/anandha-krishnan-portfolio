import fs from 'node:fs';
import { defineConfig } from 'vite';

// The public address of the site. Search data, share links, the sitemap and llms.txt all use it.
const SITE = 'https://adarsh-aravind.github.io/anandha-krishnan-portfolio/';
const BASE = new URL(SITE).pathname;

const read = (file) => fs.readFileSync(file, 'utf8');
const address = (text) => text.replaceAll('{{site}}', SITE);

const pages = {
  name: 'pages',
  transformIndexHtml: (html) => ({ html: address(html), tags: [{ tag: 'script', children: read('src/look-head.js'), injectTo: 'head-prepend' }] }),
  generateBundle() {
    for (const fileName of ['sitemap.xml', 'llms.txt']) this.emitFile({ type: 'asset', fileName, source: address(read(`src/search/${fileName}`)) });
  },
};

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  plugins: [pages],
  build: { rollupOptions: { input: ['index.html', 'privacy.html', '404.html'] } },
}));
