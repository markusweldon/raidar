/** npm run collect -- [--out out] [--previous published/feed.json] */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { merge, readSource, type Feed, type FeedItem, type Source } from './feed.ts';

const MAX_BYTES = 12_000_000;
const { values } = parseArgs({ options: { out: { type: 'string', default: 'out' }, previous: { type: 'string' } } });

async function download(url: string): Promise<string> {
  const res = await fetch(url, { signal: AbortSignal.timeout(25_000), headers: { 'user-agent': 'raidar-feed-check', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.byteLength;
    if (size > MAX_BYTES) throw new Error('too large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(text.slice(0, 5000))) throw new Error('not a feed');
  return text;
}

const now = new Date();
const sources: Source[] = JSON.parse(await readFile(new URL('../data/sources.json', import.meta.url), 'utf8'));
const results = await Promise.all(
  sources.map(async (source) => {
    try {
      return { name: source.name, ok: true, items: readSource(source, await download(source.url), now) };
    } catch (e) {
      return { name: source.name, ok: false, error: (e instanceof Error ? e.message : 'failed').slice(0, 80), items: [] };
    }
  }),
);

let previous: FeedItem[] = [];
if (values.previous) {
  try {
    const old: Feed = JSON.parse(await readFile(values.previous, 'utf8'));
    if (old.version === 1 && Array.isArray(old.items)) previous = old.items;
  } catch {
    console.log('No earlier feed to join with.');
  }
}

const failed = results.filter((r) => !r.ok);
for (const f of failed) console.log(`::warning title=${f.name}::${f.error}`);
// If most sources fail, the problem is ours. Publishing would claim a check that didn't happen.
if (failed.length > sources.length / 2) {
  console.error(`${failed.length} of ${sources.length} sources failed; nothing written.`);
  process.exit(1);
}

const feed: Feed = {
  version: 1,
  checkedAt: now.toISOString(),
  sources: results.map(({ name, ok, error }) => ({ name, ok, ...(error ? { error } : {}) })),
  items: merge(results.flatMap((r) => r.items), previous, sources, now),
};
await mkdir(values.out, { recursive: true });
await writeFile(join(values.out, 'feed.json'), `${JSON.stringify(feed, null, 1)}\n`);
console.log(`${sources.length - failed.length} of ${sources.length} sources read, ${feed.items.length} links.`);
