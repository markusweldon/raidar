import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { image } from '../pipeline/og.ts';
import { board, cover } from '../pipeline/defences.ts';
import { findingUrl, shareable } from '../pipeline/findings.ts';
import { atom, pages, render, sitemap } from '../pipeline/pages.ts';
import { outcomes } from '../site/src/stops.js';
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

test('every drawing of the findings has each attack once', () => {
  const plots = html.get('/findings')!.match(/<svg [^>]*class="plot[\s\S]*?<\/svg>/g)!;
  assert.equal(plots.length, 6);
  for (const s of plots) {
    const links = [...s.matchAll(/href="(\/attacks\/[^"]+)"/g)].map((m) => m[1]);
    assert.equal(links.length, data[0].length);
    assert.equal(new Set(links).size, data[0].length);
  }
});

test('the defence switches agree with the numbers on the page', () => {
  const { attacks, layers } = board(data[0]), n = cover(data[0]), helped = (on: (k: number) => boolean) => outcomes(layers, layers.map((_, k) => on(k)), attacks.length).filter((o) => o !== 'none').length;
  assert.equal(attacks.length, n.known);
  assert.equal(helped(() => false), 0);
  assert.equal(helped((k) => k < 5), n.fits);
  assert.equal(helped(() => true), n.known);
  assert.deepEqual(outcomes([{ 0: 'less' }, { 0: 'out', 1: 'less' }], [true, true], 3), ['out', 'less', 'none']);
});

test('the opening screen of each attack offers the show before the details', () => {
  for (const r of data[2]) {
    const page = html.get(`/watch/${r.id}`)!;
    assert.ok(page.indexOf('id="begin"') < page.indexOf('class="brief"'), r.id);
    if (r.relive.mine) assert.match(r.relive.mine.name, /^Your /);
  }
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
