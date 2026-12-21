import { defineConfig } from 'vite';

// The folder the site is served from. Change this (use '/' for a domain of its own) if the address changes.
const BASE = '/anandha-krishnan-portfolio/';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? BASE : '/',
  build: { rollupOptions: { input: ['index.html', 'privacy.html', '404.html'] } },
}));
