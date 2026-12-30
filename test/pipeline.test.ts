import assert from 'node:assert/strict';
import { test } from 'node:test';
import { merge, readSource, safeLink, type FeedItem, type Source } from '../pipeline/feed.ts';
import { isCandidate } from '../pipeline/match.ts';
import { parseFeed, plainText } from '../pipeline/parse.ts';

const now = new Date('2026-12-30T12:00:00Z');
const source: Source = { name: 'Example', url: 'https://example.com/rss', hosts: ['example.com'] };
const rss = (title: string, link = 'https://example.com/a', date = 'Tue, 29 Dec 2026 10:00:00 GMT') =>
  `<rss><channel><title>Feed</title><item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item></channel></rss>`;

test('reads RSS, CDATA and entities', () => {
  const [item] = parseFeed(rss('<![CDATA[AI agents &amp; the hackers&#8217; tools]]>'));
  assert.equal(item?.title, 'AI agents & the hackers’ tools');
  assert.equal(item?.link, 'https://example.com/a');
});

test('reads Atom and prefers the alternate link', () => {
  const [item] = parseFeed('<feed><entry><title type="html">AI attack</title><link rel="self" href="https://example.com/x.xml"/><link rel="alternate" href="https://example.com/x?a=1&amp;b=2"/><published>2026-12-22T06:57:00Z</published></entry></feed>');
  assert.equal(item?.link, 'https://example.com/x?a=1&b=2');
  assert.equal(item?.date, '2026-12-22T06:57:00Z');
});

test('titles come out as plain text, even when markup is double-encoded', () => {
  assert.equal(plainText('&amp;lt;img src=x onerror=alert(1)&amp;gt;AI attack'), 'AI attack');
  assert.equal(plainText('AI\u202e attack\u0000'), 'AI attack');
});

test('a feed that never closes its tags ends cleanly', () => {
  assert.deepEqual(parseFeed('<rss><item><title>AI attack'), []);
});

test('only https links on the source’s own site are kept', () => {
  assert.equal(safeLink('https://example.com/a?utm_source=x&id=2#top', ['example.com']), 'https://example.com/a?id=2');
  for (const bad of ['http://example.com/a', 'javascript:alert(1)', 'https://evil.test/a', 'https://example.com.evil.test/', 'https://user@example.com/', 'https://example.com:8443/', 'nope'])
    assert.equal(safeLink(bad, ['example.com']), null, bad);
});

test('picks attacks that use AI, not product news', () => {
  for (const yes of ['AI Agents Targeting Aerospace & Defense Suppliers', 'How Infostealer Credentials Fuel ARTEX Attacks', 'Graph in the Shell: Reverse Engineering ARTEX', 'Threat actors use LLMs to write malware']) assert.ok(isCandidate(yes), yes);
  for (const no of ['Webinar: stopping AI attacks', 'Announcing our AI attack detection', 'Green Agent is now generally available: stop AI attacks', 'Patch Tuesday, December 2026', 'Ransomware group returns', 'Aid workers hit by phishing campaign']) assert.ok(!isCandidate(no), no);
});

test('drops old, future and undated items', () => {
  const read = (date: string) => readSource(source, rss('AI attack', undefined, date), now).length;
  assert.equal(read('Tue, 29 Dec 2026 10:00:00 GMT'), 1);
  assert.equal(read('Tue, 29 Sep 2026 10:00:00 GMT'), 0);
  assert.equal(read('Fri, 29 Jan 2027 10:00:00 GMT'), 0);
  assert.equal(read('soon'), 0);
});

test('merging keeps earlier links once, and drops sources we no longer read', () => {
  const item = (url: string, published: string, from = 'Example'): FeedItem => ({ title: 'AI attack', url, source: from, published, status: 'unreviewed' });
  const a = item('https://example.com/a', '2026-12-29T00:00:00.000Z');
  const b = item('https://example.com/b', '2026-12-30T00:00:00.000Z');
  const gone = item('https://example.com/c', '2026-12-30T00:00:00.000Z', 'Removed');
  assert.deepEqual(merge([a], [a, b, gone], [source], now).map((i) => i.url), ['https://example.com/b', 'https://example.com/a']);
});
