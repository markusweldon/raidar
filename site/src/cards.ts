/** Addresses and the campaign card, shared by the browser and the page builder (pipeline/pages.ts). */
export type Json = Record<string, any>;

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const attackUrl = (c: Json) => `/attacks/${c.slug}`;
export const replayUrl = (r: Json) => `/replays/${r.id}`;
export const reliveUrl = (r: Json) => `/relive/${r.id}`;
export const softwareUrl = (p: Json) => `/software/${slug(p.name)}`;

export const facts = (c: Json) => `<dl><dt>When</dt><dd>${c.when}</dd><dt>AI tool</dt><dd>${c.aiTool}</dd><dt>Evidence</dt><dd>${c.evidence}, <a href="${c.source.url}">${c.source.name}</a></dd><dt>Still unknown</dt><dd>${c.unknown}</dd></dl>`;

export function campaignCard(c: Json, replays: Json[], mine = false): string {
  const replay = replays.find((r) => r.campaign === c.id);
  return `<article id="c-${c.id}" class="camp${mine ? ' me' : ''}"><div class="top"><div class="big">${c.figure}</div><span class="s">${c.figureLabel}</span>${mine ? '<span class="tag">Involves your software</span>' : ''}</div><div><h3><a href="${attackUrl(c)}">${c.title}</a></h3><p>${c.summary}</p></div>${facts(c)}${replay ? `<a class="watch" href="${reliveUrl(replay)}">Relive it</a>` : ''}</article>`;
}

/** What was said, what the report could back up, and how well the two match. */
export const claims = (c: Json) => `<div class="claims">${c.claims.map((x: Json) => `<article class="card"><span class="tag v-${slug(x.verdict)}">${x.verdict}</span><h3>${x.claim}</h3><p>${x.found}</p></article>`).join('')}</div>`;
