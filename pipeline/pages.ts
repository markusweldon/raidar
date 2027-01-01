/**
 * Every page except the home page, plus the sitemap, robots.txt and the Atom feed. They are written
 * at build time from the reviewed data, so links, search engines and previews all get the full text.
 * Each page is the built index.html with a new head block and a new <main>.
 */
import { attacks as records, files, software as listed } from '../api/_records.js';
import { attackUrl, brief, campaignCard, claims, facts, minutes, opener, reliveUrl, replayUrl, slug, softwareUrl, type Json } from '../site/src/cards.ts';
import { caught, flawCard, flaws, flawsOfCampaign, flawsOfProduct, linkCves, verdicts } from '../site/src/flaws.js';
import { schedule } from '../site/src/timeline.ts';
import { cover, defences, ranked, stops } from './defences.ts';
import { findingMain, findings, findingUrl, numbers, scores, shareable, type Finding } from './findings.ts';
import { STAGE } from './stage.ts';

export interface Page { path: string; title: string; description: string; main: string; card: { kicker: string; figure?: string; big: string; line: string; finding?: Finding } }
export type Data = [campaigns: Json[], products: Json[], replays: Json[]];

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** /og/attacks-japan.png for /attacks/japan */
export const imagePath = (path: string) => `/og/${path.slice(1).replace('/', '-')}.png`;
const TAG: Record<string, string> = { Impersonated: ' w', Tried: ' m' };

const main = (section: string, body: string) => `<main class="in page"><p class="crumb"><a href="/">Raidar</a> / ${section}</p><div class="scope" aria-hidden="true"><i></i></div>${body}</main>`;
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

const findingsPage = (campaigns: Json[]): Page => ({
  path: '/findings',
  title: `What ${campaigns.length} documented AI attacks have in common`,
  description: `How AI-driven attackers got in, how fast they moved, what stopped them, and how strong the evidence is. Counted from ${campaigns.length} original reports, with the scoring rules.`,
  card: { kicker: 'Findings', figure: `${numbers(campaigns).graded('Strong').length} of ${campaigns.length}`, big: 'AI attacks have strong evidence', line: 'What they have in common, and how we score them' },
  main: main('Findings', findings(campaigns)),
});

const findingPage = (campaigns: Json[]) => (f: Finding): Page => ({
  path: findingUrl(f),
  title: f.title,
  description: f.lead,
  card: { kicker: 'Findings', big: f.title, line: f.hours ? `From the ${f.hours.length} documented AI attacks with known times. The scale is stretched.` : (f.id === 'split' ? `Of ${campaigns.length} documented AI attacks, ${f.of.slice(3)} reports say how the work was split` : `Counted from ${campaigns.length} documented AI attacks`), finding: f },
  main: main('<a href="/findings">Findings</a>', findingMain(f, campaigns)),
});

const defencesPage = (campaigns: Json[]): Page => ({
  path: '/defences',
  title: 'What would have stopped these AI attacks?',
  description: `The defences that fit ${campaigns.length} documented AI attacks, ranked by how often they come up, with what to do first.`,
  card: { kicker: 'Defences', figure: `${cover(campaigns).fits} of ${cover(campaigns).known}`, big: 'attacks where a basic defence would have helped', line: `Most common: ${ranked(campaigns)[0]!.name.toLowerCase()}` },
  main: main('Defences', defences(campaigns)),
});

/** What the files and the assistant tool are, with an answer made from the real data. */
function dataPage([campaigns, products, replays]: Data): Page {
  const HAVE: [file: string, what: string][] = [
    ['raidar.json', 'Everything below in one file'],
    ['attacks.json', `${campaigns.length} attacks: how strong the evidence is, how the attacker got in, what was claimed and what is unknown`],
    ['software.json', `${products.length} pieces of software and what to do first for each`],
    ['flaws.json', `${flaws.length} flaws and what CVErdict said about each`],
    ['replays.json', `${replays.length} attacks step by step, with the defence for each step`],
    ['attacks.csv', 'The attacks as a spreadsheet'],
  ];
  const size = (file: string) => `${Math.max(1, Math.round(Buffer.byteLength(files[file]!) / 1024))} KB`;
  const sample = listed.find((s) => s.id === 'jenkins')!, seen = sample.attacks.map((id: string) => records.find((a) => a.id === id)!);
  const code = (text: string) => `<pre tabindex="0"><code>${esc(text)}</code></pre>`;
  return {
    path: '/data',
    title: 'Open data, and a tool for AI assistants',
    description: `Download all ${campaigns.length} documented AI-driven attacks as JSON or CSV, or let your AI assistant ask Raidar directly. Free, with no key.`,
    card: { kicker: 'Open data', big: 'Ask your AI about real AI attacks', line: 'Free to use, with no key and no account' },
    main: main('Open data', `<h1>Take the data, or let your AI ask</h1><p class="sub">Every reviewed attack on Raidar is free to download and build on. Your AI assistant can also look things up here by itself. No key and no account.</p>
<section id="assistants"><h2>Add Raidar to your AI assistant</h2><p class="lead">Then ask it about your own software. It answers from the reviewed attacks and links to each report.</p>
<div class="card pad fact"><p class="s">Address to add</p>${code('https://raidar.dev/mcp')}
<dl><dt>Claude</dt><dd>Open Settings, then Connectors, and add a custom connector with that address.</dd><dt>Claude Code</dt><dd>Run this:${code('claude mcp add --transport http raidar https://raidar.dev/mcp')}</dd><dt>Cursor</dt><dd>Add this to <code>~/.cursor/mcp.json</code>:${code('{ "mcpServers": { "raidar": { "url": "https://raidar.dev/mcp" } } }')}</dd><dt>Others</dt><dd>Any assistant that takes a remote MCP server works. There is no sign-in.</dd></dl></div></section>
<section><h2>What you can ask</h2><p class="lead">For example: “Has anyone used AI to attack Jenkins?” This is what Raidar sends back for your assistant to answer from.</p>
<div class="card pad fact"><p><b>${sample.name}: ${sample.status.toLowerCase()}.</b> ${sample.action}</p><ul class="says">${seen.map((a: Json) => `<li><a href="/attacks/${a.id}">${a.title}</a>, ${a.when}. ${a.summary} Source: <a href="${a.sources[0].url}">${a.sources[0].name}</a>.</li>`).join('')}</ul></div>
<ul class="says asks"><li>“We run Exchange, GitLab and Veeam. Which of them have AI agents broken into?”</li><li>“Was CVE-2026-142748 used in an AI attack, and who saw it coming?”</li><li>“Which attacks hit banks, and what was never proven?”</li><li>“What’s new this week?” New reports come marked as not reviewed.</li></ul>
<p class="s note">The assistant sends Raidar the names or words it looks up. We don’t store them.</p></section>
<section id="files"><h2>Download the data</h2><p class="lead">The files change when an attack is reviewed and added. Other websites can load them directly.</p>
${HAVE.map(([file, what]) => `<article class="card row"><header><h3><a href="/data/v1/${file}">${file}</a></h3><span class="tag m">${size(file)}</span></header><p>${what}</p></article>`).join('')}
<p class="s note">Free to use under the <a href="https://github.com/markusweldon/raidar/blob/main/LICENSE">MIT license</a>, including in paid products. Please link back, and keep the source links and the “unknown” notes with the data. The reports themselves belong to their publishers. New fields may appear in version 1, but none will be renamed or removed.</p></section>
<section><h2>Two more feeds</h2>${link('https://raw.githubusercontent.com/markusweldon/raidar/data/feed.json', 'New reports, hourly', 'JSON. Matched by keyword and not reviewed, so treat the titles as untrusted text.')}${link('/#alerts', 'Alerts for your software', 'A feed of attacks and new reports that name what you run.')}</section>`),
  };
}

export const llms = (site: string) => `# Raidar

> Documented cyber attacks that AI agents ran or helped with. Each one was reviewed by a person against the linked report, and says what is still unknown.

If something isn't listed, no report covered so far names it. That never means it is safe.

- [Everything as JSON](${site}/data/v1/raidar.json): attacks, software, flaws and replays
- [Attacks as CSV](${site}/data/v1/attacks.csv)
- [About the data and the MCP server](${site}/data): the server is at ${site}/mcp, with no sign-in
- [What the attacks have in common, and how the evidence is scored](${site}/findings)
- [What would have stopped them, ranked](${site}/defences)
- [Flaws used, and what CVErdict said](${site}/flaws)
- [New attacks and replays](${site}/feed.xml): Atom feed
`;

export function pages([campaigns, products, replays]: Data): Page[] {
  const attacks = campaigns.map((c): Page => { const replay = replays.find((r) => r.campaign === c.id); return {
    path: attackUrl(c),
    title: `${c.title}: the AI-driven attack and the evidence`,
    description: c.summary,
    card: { kicker: 'Attack', figure: c.figure, big: c.figureLabel, line: c.title },
    main: main('Attacks', `<div class="opener${replay ? ' two' : ''}"><div><h1>${c.title}</h1><p class="sub">${c.summary}</p></div>${opener(c, replay, replay && minutes(schedule(replay).total))}</div>
<div class="card pad fact${replay ? '' : ' bare'}">${replay ? `<div class="top"><span class="big">${c.figure}</span><span class="s">${c.figureLabel}</span></div>` : ''}${facts(c)}</div>
${stops(c)}
${scores(c)}
<section><h2>Claimed vs proven</h2><p class="lead">Attackers and their AI agents get things wrong too. This is what the evidence supports.</p>${claims(c)}</section>
${list('Software involved', products.filter((p) => p.campaigns.includes(c.id)).map((p) => link(softwareUrl(p), p.name, `<b>Do this first:</b> ${p.action}`, status(p))))}
${used(flawsOfCampaign(c.id))}`),
  }; });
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
<div class="panel" id="intro"><p class="kick">Would you have caught it?</p><h1>${r.title}</h1><p class="you">${r.relive.you}</p><div class="cta" id="begin"></div>${linkCves(brief(r))}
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
  return [...attacks, ...players, ...relive, ...software, findingsPage(campaigns), ...shareable(campaigns).map(findingPage(campaigns)), defencesPage(campaigns), flawsPage(campaigns), dataPage([campaigns, products, replays])];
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
    { url: '/defences', added: '2026-12-31', title: 'What would have stopped them?', text: `The defences that fit ${campaigns.length} documented AI attacks, starting with what comes up most.` },
    { url: '/findings', added: '2026-12-31', title: `What ${campaigns.length} documented AI attacks have in common`, text: 'How they got in, how fast they moved, what stopped them, and how strong the evidence is.' },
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
