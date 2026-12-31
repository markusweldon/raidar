/**
 * GET /alerts?for=jenkins,fortinet - an Atom feed of attacks that involve the software named.
 * There is no account and nothing is stored: the link itself says what to watch.
 * Reviewed attacks come from data/. New reports come from the hourly list and are labelled as not reviewed.
 */
import campaigns from '../data/campaigns.json' with { type: 'json' };
import products from '../data/products.json' with { type: 'json' };

const FEED = 'https://raw.githubusercontent.com/markusweldon/raidar/data/feed.json';
const SITE = 'https://raidar.dev', MAX_NAMES = 40, MAX_LENGTH = 40;

export const slug = (/** @type {string} */ s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Report titles come from other sites. Control characters would break the XML, so they go too.
const esc = (/** @type {string} */ s) => s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The names in a link: tidied, no repeats, sorted so the same picks always give the same feed. */
export function names(/** @type {string | null} */ list) {
  return [...new Set((list ?? '').split(',', 200).map((n) => slug(n.slice(0, MAX_LENGTH))).filter((n) => n.length > 1))].sort().slice(0, MAX_NAMES);
}

/** Whether some text mentions a name as whole words: "big-ip" is in "F5 BIG-IP flaw" but "git" isn't in "digital". */
export const mentions = (/** @type {string} */ text, /** @type {string} */ name) => `-${slug(text)}-`.includes(`-${slug(name)}-`);

/** @param {string[]} watch @param {{ title: string, url: string, source: string, published: string }[]} reports */
export function entries(watch, reports) {
  const found = [];
  for (const p of products) {
    if (!watch.some((w) => w === slug(p.name) || [p.name, ...(p.names ?? [])].some((n) => mentions(n, w)))) continue;
    for (const id of p.campaigns) {
      const c = campaigns.find((x) => x.id === id);
      if (c) found.push({ id: `${SITE}/attacks/${c.slug}#${slug(p.name)}`, url: `${SITE}/software/${slug(p.name)}`, date: `${c.added}T00:00:00Z`, title: `${p.name}: ${c.title}`, text: `${p.status}. Do this first: ${p.action} The attack: ${c.summary}` });
    }
  }
  // A watched product goes by several names in headlines.
  const words = watch.flatMap((w) => { const p = products.find((x) => slug(x.name) === w); return p ? [p.name, ...(p.names ?? [])] : [w]; });
  for (const r of reports) {
    if (typeof r?.title !== 'string' || !/^https:\/\//.test(r.url) || Number.isNaN(Date.parse(r.published)) || !words.some((w) => mentions(r.title, w))) continue;
    found.push({ id: r.url, url: r.url, date: new Date(r.published).toISOString(), title: `Not reviewed: ${r.title}`, text: `A new report from ${r.source}. We matched it by its title and haven’t read it yet.` });
  }
  return found.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)).slice(0, 60);
}

/** @param {string[]} watch @param {ReturnType<typeof entries>} list */
export function atom(watch, list) {
  const self = `${SITE}/alerts?for=${watch.join(',')}`;
  const called = watch.map((w) => products.find((p) => slug(p.name) === w)?.name ?? w.replaceAll('-', ' ')).join(', ');
  // Always one entry, so a new follower can see that it works.
  const all = [...list, { id: `${self}#ready`, url: `${SITE}/#affected`, date: '2026-12-30T00:00:00.000Z', title: 'Your Raidar alerts are on', text: `Watching: ${called}. No news here doesn’t mean you’re safe. It means no report we’ve seen names it.` }];
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${esc(self)}</id>
  <title>${esc(`Raidar alerts: ${called}`)}</title>
  <author><name>Raidar</name></author>
  <link rel="self" href="${esc(self)}"/>
  <link href="${SITE}/#affected"/>
  <updated>${all.map((e) => e.date).sort().at(-1)}</updated>
${all.map((e) => `  <entry><id>${esc(e.id)}</id><title>${esc(e.title)}</title><link href="${esc(e.url)}"/><updated>${e.date}</updated><summary>${esc(e.text)}</summary></entry>`).join('\n')}
</feed>
`;
}

/** The hourly list of new reports, or null if it can't be read. Nobody has reviewed these. */
export async function latest() {
  try {
    const res = await fetch(FEED, { signal: AbortSignal.timeout(5000) });
    const { items } = /** @type {any} */ (await res.json());
    return Array.isArray(items) ? items : [];
  } catch {
    return null; // the reviewed attacks still go out
  }
}

export async function GET(/** @type {Request} */ request) {
  const watch = names(new URL(request.url, SITE).searchParams.get('for'));
  if (!watch.length) return new Response(`Add the software to watch, like this: ${SITE}/alerts?for=jenkins,fortinet\n`, { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const reports = await latest();
  return new Response(atom(watch, entries(watch, reports ?? [])), {
    headers: { 'Content-Type': 'application/atom+xml; charset=utf-8', 'Cache-Control': `public, max-age=0, s-maxage=${reports ? 900 : 60}` },
  });
}

/** Some feed apps check that the link works before they read it. */
export async function HEAD(/** @type {Request} */ request) {
  const { status, headers } = await GET(request);
  return new Response(null, { status, headers });
}
