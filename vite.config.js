import fs from 'node:fs';
import { defineConfig } from 'vite';

// The folder the site is served from. Change this (use '/' for a domain of its own) if the address changes.
const BASE = '/anandha-krishnan-portfolio/';

const look = {
  name: 'look',
  transformIndexHtml: () => [{ tag: 'script', children: fs.readFileSync('src/look-head.js', 'utf8'), injectTo: 'head-prepend' }],
};

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  plugins: [look],
  build: { rollupOptions: { input: ['index.html', 'privacy.html', '404.html'] } },
}));
