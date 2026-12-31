import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { files } from '../api/_records.js';
import { GET as alerts } from '../api/alerts.js';
import * as mcp from '../api/mcp.js';
import { highlights } from '../pipeline/findings.ts';
import { home, image } from '../pipeline/og.ts';
import { atom, imagePath, llms, notFound, pages, render, robots, sitemap } from '../pipeline/pages.ts';
import { loadAll } from '../pipeline/validate.ts';
import { campaignCard, minutes, sceneCard } from './src/cards.ts';
import { flaws } from './src/flaws.js';
import { schedule } from './src/timeline.ts';

const text = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { headers } = JSON.parse(text('../vercel.json'));
// Link previews need full addresses. Set SITE_URL for a custom domain; Vercel fills in the other.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = (process.env.SITE_URL ?? (host ? `https://${host}` : 'http://localhost:4173')).replace(/\/$/, '');
const data = loadAll();
/** What the radar's beam reveals: real times and file names from JPCERT/CC's evidence list. */
const evidence = (replays) => replays.find((r) => r.id === 'five-hours-japan').evidence.items.map((e) => `${e.label} ${e.what.split(',')[0]}`);
/** The scene that plays live on the home page. The others get a picture. */
const FIRST = 'us-government-servers', length = (id) => minutes(schedule(data[2].find((r) => r.id === id)).total);

// On Vercel these addresses run the functions in api/. Here the local servers do.
const serve = ({ middlewares }) => { for (const [path, handlers] of Object.entries({ '/alerts': { GET: alerts }, '/mcp': mcp })) middlewares.use(path, async (req, res) => {
  const body = req.method === 'POST' ? Buffer.concat(await Array.fromAsync(req)) : undefined;
  const out = await (handlers[req.method] ?? (() => new Response(null, { status: 405 })))(new Request(new URL(req.originalUrl, site), { method: req.method, headers: req.headers, body }));
  res.writeHead(out.status, Object.fromEntries(out.headers)).end(await out.text());
}); };

const raidar = {
  name: 'raidar-pages',
  transformIndexHtml: (html) => html.replaceAll('%SITE%', site)
    .replace('%LOGO%', () => text('src/logo.svg').trim().replace('<svg ', '<svg aria-hidden="true" '))
    .replace('%LENGTH%', () => length(FIRST)).replace('%SCENES%', () => data[2].filter((r) => r.id !== FIRST).map((r) => sceneCard(r, data[0].find((c) => c.id === r.campaign), length(r.id))).join(''))
    .replaceAll('%COUNT%', data[0].length).replace('%FINDINGS%', () => highlights(data[0])).replace('%FLAWS%', flaws.length).replace('%CAMPAIGNS%', () => data[0].map((c) => campaignCard(c, data[2])).join('')),
  // Development: build the page that was asked for.
  configurePreviewServer: serve,
  configureServer(server) {
    serve(server);
    server.middlewares.use(async (req, res, next) => {
      const template = await server.transformIndexHtml('/', text('index.html'));
      const file = files[req.url.match(/^\/data\/v1\/([^?]+)/)?.[1]];
      if (file) return res.end(file);
      const page = pages(data).find((p) => p.path === req.url.split('?')[0]);
      if (!page) return next();
      res.setHeader('Content-Type', 'text/html').end(render(template, page, site));
    });
  },
  // Build: write them all, next to the finished index.html.
  generateBundle: {
    order: 'post',
    async handler(_, bundle) {
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
      const template = String(bundle['index.html'].source), list = pages(data);
      for (const p of list) {
        emit(`${p.path.slice(1)}.html`, render(template, p, site));
        emit(imagePath(p.path).slice(1), await image(p));
      }
      emit('og.png', await home(evidence(data[2])));
      emit('404.html', notFound(template));
      emit('sitemap.xml', sitemap(list, site));
      emit('robots.txt', robots(site));
      emit('feed.xml', atom(data, site));
      emit('llms.txt', llms(site));
      for (const [name, text] of Object.entries(files)) emit(`data/v1/${name}`, text);
    },
  },
};

export default defineConfig({
  root: import.meta.dirname,
  appType: 'mpa',
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0 },
  // The preview server sends the live site's headers, so a blocked script or font shows up here first.
  preview: { headers: Object.fromEntries(headers[0].headers.map((h) => [h.key, h.value])) },
  plugins: [raidar],
});
