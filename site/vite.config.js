import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { headers } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
// Link previews need full addresses. Set SITE_URL for a custom domain; Vercel fills in the other.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = (process.env.SITE_URL ?? (host ? `https://${host}` : 'http://localhost:4173')).replace(/\/$/, '');

export default defineConfig({
  root: import.meta.dirname,
  base: process.env.BASE ?? '/',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
  // The preview server sends the live site's headers, so a blocked script or font shows up here first.
  preview: { headers: Object.fromEntries(headers[0].headers.map((h) => [h.key, h.value])) },
  plugins: [{ name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE%', site) }],
});
