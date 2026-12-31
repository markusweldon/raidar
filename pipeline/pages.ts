/**
 * Every page except the home page, plus the sitemap, robots.txt and the Atom feed. They are written
 * at build time from the reviewed data, so links, search engines and previews all get the full text.
 * Each page is the built index.html with a new head block and a new <main>.
 */
import { attackUrl, brief, campaignCard, claims, facts, reliveUrl, replayUrl, slug, softwareUrl, type Json } from '../site/src/cards.ts';
import { caught, flawCard, flaws, flawsOfCampaign, flawsOfProduct, linkCves, verdicts } from '../site/src/flaws.ts';
import { STAGE } from './stage.ts';

export interface Page { path: string; title: string; description: string; main: string; card: { kicker: string; figure?: string; big: string; line: string } }
export type Data = [campaigns: Json[], products: Json[], replays: Json[]];

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** /og/attacks-japan.png for /attacks/japan */
export const imagePath = (path: string) => `/og/${path.slice(1).replace('/', '-')}.png`;
const TAG: Record<string, string> = { Impersonated: ' w', Tried: ' m' };

const main = (section: string, body: string) => `<main class="in page"><p class="crumb"><a href="/">Raidar</a> / ${section}</p>${body}</main>`;
const list = (heading: string, items: string[]) => (items.length ? `<section><h2>${heading}</h2>${items.join('')}</section>` : '');
const link = (url: string, title: string, text: string, tag = '') => `<article class="card row"><header><h3><a href="${url}">${title}</a></h3>${tag}</header><p>${text}</p></article>`;
const status = (p: Json) => `<span class="tag${TAG[p.status] ?? ''}">${p.status}</span>`;
const RECEIPTS = '<a href="https://cverdict.dev/receipts">CVErdict’s full record</a>';
const used = (list_: Json[]) => (list_.length ? `<section><h2>Flaws used, and what CVErdict said</h2><p class="lead">CVErdict is our sister site. It works out which flaws matter. <a href="/flaws">See every flaw on Raidar</a>.</p>${list_.map((f) => flawCard(f)).join('')}</section>` : '');

/** Every flaw in one place, best evidence first, with misses and gaps shown too. */
function flawsPage(campaigns: Json[]): Page {
  const ORDER = ['Caught before CISA', 'Same day as CISA', 'Caught in a later test'], rank = (f: Json) => (ORDER.indexOf(caught(f.id).tag) + 1 || (caught(f.id).good ? 4 : 5));
  const sorted = [...flaws].sort((a, b) => rank(a) - rank(b)), count = (tag: string) => flaws.filter((f) => caught(f.id).tag === tag).length;
  const seen = (f: Json) => ` · ${f.campaigns.map((id: string) => { const c = campaigns.find((x) => x.id === id)!; return `<a href="${attackUrl(c)}">${c.title}</a>`; }).join(', ')}`;
  return {
    path: '/flaws',
    title: 'The flaws AI attackers used, and when CVErdict caught them',
    description: `${flaws.length} software flaws used or tried in documented AI-driven attacks, each checked against CVErdict’s public record.`,
    card: { kicker: 'Flaws', figure: String(flaws.length), big: 'flaws AI attackers went for', line: 'Checked against CVErdict’s public record' },
    main: main('Flaws', `<h1>The flaws they used, and when CVErdict caught them</h1><p class="sub">${flaws.length} software flaws from the attacks on Raidar, checked against the public record of CVErdict, our sister site.</p>
<div class="card pad fact"><h2>The one it caught live</h2><p>CVErdict flagged the Microsoft IIS flaw at 07:47 UTC on 9 December. That was about five and a half hours before the first backdoor in the attacker’s own records from the <a href="/attacks/us-government-servers">attack on 81 US government servers</a>.</p>
<dl><dt>Live</dt><dd>${count('Caught before CISA') + count('Same day as CISA')} flagged by the day CISA listed it as exploited</dd><dt>Later test</dt><dd>${count('Caught in a later test')} flagged when tested afterwards, using only evidence from before CISA’s listing. That is hindsight, not a live catch.</dd><dt>Too early</dt><dd>${count('Before its live record')} listed by CISA before CVErdict’s live record began on 3 November 2026</dd><dt>Not listed</dt><dd>${flaws.filter((f) => caught(f.id).tag.startsWith('Rated')).length} that CISA hasn’t listed, so there is no date to compare with</dd><dt>No verdict</dt><dd>${count('No verdict')} without a page on CVErdict yet</dd></dl><p class="s">CVErdict flags about ${Math.round(verdicts.volume.cverdict * 100)}% of all new flaws, so a flag isn’t given to everything. See ${RECEIPTS}, misses included.</p></div>
<section><h2>All ${flaws.length} flaws</h2>${sorted.map((f) => flawCard(f, seen(f))).join('')}</section>`),
  };
}

export function pages([campaigns, products, replays]: Data): Page[] {
  const attacks = campaigns.map((c): Page => ({
    path: attackUrl(c),
    title: `${c.title}: the AI-driven attack and the evidence`,
    description: c.summary,
    card: { kicker: 'Attack', figure: c.figure, big: c.figureLabel, line: c.title },
    main: main('Attacks', `<h1>${c.title}</h1><p class="sub">${c.summary}</p>
<div class="card pad fact"><div class="top"><span class="big">${c.figure}</span><span class="s">${c.figureLabel}</span></div>${facts(c)}</div>
<section><h2>Claimed vs proven</h2><p class="lead">Attackers and their AI agents get things wrong too. This is what the evidence supports.</p>${claims(c)}</section>
${list('Watch it', replays.filter((r) => r.campaign === c.id).map((r) => link(reliveUrl(r), r.title, r.subtitle)))}
${list('Software involved', products.filter((p) => p.campaigns.includes(c.id)).map((p) => link(softwareUrl(p), p.name, `<b>Do this first:</b> ${p.action}`, status(p))))}
${used(flawsOfCampaign(c.id))}`),
  }));
  const players = replays.map((r): Page => {
    const c = campaigns.find((x) => x.id === r.campaign)!;
    return {
      path: replayUrl(r),
      title: r.title,
      description: r.subtitle,
      card: { kicker: 'Replay', big: r.title, line: `Source: ${r.source.name}` },
      // The player's own heading becomes the page heading, and the steps are readable without scripts.
      main: main('Replays', `${STAGE.replace('id="stage"', `id="stage" data-only="${r.id}"`).replace(/<h2 id="title"><\/h2>/, `<h1 id="title">${r.title}</h1>`).replace(/<p class="s" id="subtitle"><\/p>/, `<p class="s" id="subtitle">${r.subtitle}</p>`).replace('id="note"></p>', () => `id="note">${r.note} Source: <a href="${r.source.url}">${r.source.name}</a>. All times are UTC.</p>`)}
<p class="more"><a class="btn primary" href="${reliveUrl(r)}">Watch it full screen</a></p>
<section><h2>What happened, and what stops it</h2><ol class="story">${r.steps.map((s: Json) => `<li class="card row"><h3>${s.title}</h3><p>${s.text}</p><p><b>Your move: ${s.move.title[0].toLowerCase()}${s.move.title.slice(1)}.</b> ${s.move.text}</p></li>`).join('')}</ol></section>
${list('The attack behind it', [link(attackUrl(c), c.title, c.summary)])}
${list('More replays', replays.filter((x) => x !== r).map((x) => link(replayUrl(x), x.title, x.subtitle)))}`),
    };
  });
  const relive = replays.map((r): Page => ({
    path: reliveUrl(r),
    title: `Watch: ${r.title}`,
    description: `${r.relive.you} ${r.subtitle}`,
    card: { kicker: 'Would you have caught it?', big: r.title, line: `Source: ${r.source.name}` },
    main: `<main class="relive" id="relive" data-id="${r.id}"><canvas id="world" aria-hidden="true"></canvas><div class="shade"></div>
<div class="panel" id="intro"><p class="kick">Would you have caught it?</p><h1>${r.title}</h1><p class="you">${r.relive.you}</p>${linkCves(brief(r))}<div class="cta" id="begin"></div>
<p class="s">${r.relive.note} Source: <a href="${r.source.url}">${r.source.name}</a>. <a href="${replayUrl(r)}">Read it as a page instead</a></p></div></main>`,
  }));
  const software = products.map((p): Page => ({
    path: softwareUrl(p),
    title: `${p.name}: AI-driven attacks that involve it`,
    description: `${p.status}. ${p.action}`,
    card: { kicker: 'Software', big: p.name, line: `${p.status} in documented AI-driven attacks` },
    main: main('Software', `<h1>${p.name}</h1><p class="sub">AI-driven attacks that involve it, and what to do first.</p>
<div class="card pad fact"><header>${status(p)}</header><p><b>Do this first:</b> ${p.action}</p></div>
${used(flawsOfProduct(p.name))}
<section><h2>Seen in</h2><div id="camps">${p.campaigns.map((id: string) => campaignCard(campaigns.find((c) => c.id === id)!, replays)).join('')}</div><p class="s note">This covers the reports we’ve read so far. There may be others.</p></section>
<p class="more"><a class="btn primary" href="/?watch=${slug(p.name)}#alerts">Get alerts for ${p.name}</a><a class="btn" href="/#affected">Check your other software</a></p>`),
  }));
  return [...attacks, ...players, ...relive, ...software, flawsPage(campaigns)];
}

export function render(template: string, page: Page, site: string): string {
  const [title, description, url, image] = [esc(page.title), esc(page.description), site + page.path, site + imagePath(page.path)];
  const head = `<title>${title} | Raidar</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Raidar">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${title}">
<meta name="twitter:card" content="summary_large_image">
<meta name="viewport" content="width=device-width,initial-scale=1">`;
  return template.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => head).replace(/<main[\s\S]*<\/main>/, () => page.main);
}

export function notFound(template: string): string {
  return template.replace(/<!--head-->[\s\S]*<!--\/head-->/, () => '<title>Page not found | Raidar</title>\n<meta name="robots" content="noindex">\n<meta name="viewport" content="width=device-width,initial-scale=1">')
    .replace(/<main[\s\S]*<\/main>/, () => main('Not found', '<h1>Nothing on the radar here</h1><p class="sub">That page doesn’t exist, or its address changed.</p><p class="more"><a class="btn primary" href="/">See the latest attacks</a></p>'));
}

export const sitemap = (list: Page[], site: string) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['/', ...list.map((p) => p.path)].map((p) => `  <url><loc>${esc(site + p)}</loc></url>`).join('\n')}
</urlset>
`;

export const robots = (site: string) => `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`;

/** Entry IDs use a fixed address, so moving the site never makes old entries look new. */
export function atom([campaigns, , replays]: Data, site: string): string {
  const entries = [
    ...replays.map((r) => ({ url: replayUrl(r), added: r.added, title: `Replay: ${r.title}`, text: r.subtitle })),
    ...campaigns.map((c) => ({ url: attackUrl(c), added: c.added, title: c.title, text: c.summary })),
  ].sort((a, b) => b.added.localeCompare(a.added)).slice(0, 50);
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>https://raidar.dev/feed.xml</id>
  <title>Raidar: new attacks and replays</title>
  <author><name>Raidar</name></author>
  <link rel="self" href="${esc(site)}/feed.xml"/>
  <link href="${esc(site)}/"/>
  <updated>${entries[0]!.added}T00:00:00Z</updated>
${entries.map((e) => `  <entry><id>https://raidar.dev${e.url}</id><title>${esc(e.title)}</title><link href="${esc(site + e.url)}"/><updated>${e.added}T00:00:00Z</updated><summary>${esc(e.text)}</summary></entry>`).join('\n')}
</feed>
`;
}
