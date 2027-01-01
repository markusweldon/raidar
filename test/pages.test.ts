import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { image } from '../pipeline/og.ts';
import { findingUrl, shareable } from '../pipeline/findings.ts';
import { atom, pages, render, sitemap } from '../pipeline/pages.ts';
import { loadAll } from '../pipeline/validate.ts';

const data = loadAll(), site = 'https://raidar.dev';
const template = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
const list = pages(data), html = new Map(list.map((p) => [p.path, render(template, p, site)]));

test('every attack, replay and product has one page, and the findings, the defences, the flaws and the data have one each', () => {
  assert.equal(list.length, data[0].length + data[1].length + data[2].length * 2 + shareable(data[0]).length + 4);
  assert.equal(html.size, list.length);
});

test('every replay has a picture for the home page', () => {
  for (const r of data[2]) assert.ok(existsSync(new URL(`../site/public/scenes/${r.id}.webp`, import.meta.url)), r.id);
});

test('an attack page opens with its replay or, where there is none, with how it went', () => {
  for (const c of data[0]) {
    const page = html.get(`/attacks/${c.slug}`)!, replay = data[2].find((r) => r.campaign === c.id);
    assert.ok(replay ? page.includes(`id="shot" data-id="${replay.id}" href="/watch/${replay.id}"`) : page.includes('class="route"'), c.id);
  }
});

test('every findings chart has one square for each attack', () => {
  const charts = html.get('/findings')!.split('class="squares"').slice(1).map((s) => s.slice(0, s.indexOf('</div>')));
  assert.equal(charts.length, 6);
  for (const s of charts) assert.equal(new Set([...s.matchAll(/href="([^"]+)"/g)].map((m) => m[1])).size, data[0].length);
  for (const s of charts) assert.equal(s.match(/<a /g)?.length, data[0].length);
});

test('every finding has its own page, and a picture that counts every attack once', async () => {
  for (const f of shareable(data[0])) {
    const page = list.find((p) => p.path === findingUrl(f))!;
    assert.ok(html.get('/findings')!.includes(`href="${findingUrl(f)}"`), f.id);
    assert.ok(f.hours?.length || f.groups!.flatMap((g) => g.found).length === data[0].length, f.id);
    assert.equal((await image(page)).toString('latin1', 1, 4), 'PNG');
  }
});

test('links between pages all lead somewhere', () => {
  for (const [path, page] of html) {
    for (const [, to] of page.matchAll(/href="(\/(?:(?:attacks|replays|watch|software)\/|findings|defences|flaws|data(?=["#]))[^"#]*)"/g)) assert.ok(html.has(to!), `${path} links to ${to}`);
  }
});

test('a page has its own title, address, image and source', () => {
  for (const [path, page] of html) {
    assert.equal(page.match(/<title>/g)?.length, 1, path);
    assert.equal(page.match(/<h1/g)?.length, 1, path);
    assert.equal(page.match(/name="viewport"/g)?.length, 1, path);
    assert.ok(page.includes(`<link rel="canonical" href="${site}${path}">`), path);
    assert.ok(page.includes(`${site}/og/`), path);
    assert.match(page, /<main[\s\S]*https:\/\/[\s\S]*<\/main>/, path);
  }
});

test('the feed and sitemap list the pages', () => {
  const feed = atom(data, site), map = sitemap(list, site);
  assert.equal(feed.match(/<entry>/g)?.length, data[0].length + data[2].length + 2);
  for (const p of list) assert.ok(map.includes(`<loc>${site}${p.path}</loc>`));
});

test('a preview image is a 1200 by 630 PNG', async () => {
  const png = await image(list[0]!);
  assert.equal(png.toString('latin1', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});
