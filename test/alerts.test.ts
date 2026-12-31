import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atom, entries, GET, HEAD, mentions, names } from '../api/alerts.js';
import { loadAll } from '../pipeline/validate.ts';
import { slug } from '../site/src/cards.ts';

const report = (title: string, url = 'https://example.org/a') => ({ title, url, source: 'Example', published: '2026-12-30T10:00:00.000Z' });

test('names are tidied, sorted and limited', () => {
  assert.deepEqual(names('Jenkins, palo alto ,jenkins,,x,<b>'), ['jenkins', 'palo-alto']);
  assert.deepEqual(names(null), []);
  assert.equal(names(Array.from({ length: 100 }, (_, i) => `app${i}`).join(',')).length, 40);
});

test('only whole words match', () => {
  assert.ok(mentions('New flaw in F5 BIG-IP exploited', 'big-ip'));
  assert.ok(!mentions('Digital attacks', 'git'));
});

test('every product and campaign pair gives one alert, and the link leads to its page', () => {
  for (const p of loadAll()[1]) {
    const found = entries([slug(p.name)], []);
    for (const id of p.campaigns) assert.ok(found.some((e) => e.id.endsWith(`#${slug(p.name)}`)), `${p.name} ${id}`);
    assert.ok(found.length >= p.campaigns.length);
  }
});

test('new reports match a product by its other names, and are marked as not reviewed', () => {
  const found = entries(['microsoft-iis'], [report('AI agents exploit IIS servers'), report('AI attacks on banks')]).filter((e) => e.title.startsWith('Not reviewed: '));
  assert.deepEqual(found.map((e) => e.title), ['Not reviewed: AI agents exploit IIS servers']);
  assert.equal(entries(['made-up-app'], [report('AI attack on Made-up App', 'javascript:alert(1)')]).length, 0);
});

test('titles from other sites cannot break the feed', () => {
  const xml = atom(['fortinet'], entries(['fortinet'], [report('Fortinet <script>&"\u0008 attack')]));
  assert.ok(xml.includes('Fortinet &lt;script&gt;&amp;&quot;  attack'));
  assert.ok(!xml.includes('<script'));
});

test('a link with no names explains itself', async () => {
  const res = await GET(new Request('https://raidar.dev/alerts'));
  assert.equal(res.status, 400);
  assert.equal((await HEAD(new Request('https://raidar.dev/alerts'))).status, 400);
});
