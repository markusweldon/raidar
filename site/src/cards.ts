/** Addresses and the campaign card, shared by the browser and the page builder (pipeline/pages.ts). */
import { badge } from './proof.js';

export type Json = Record<string, any>;

export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const attackUrl = (c: Json) => `/attacks/${c.slug}`;
export const replayUrl = (r: Json) => `/replays/${r.id}`;
export const reliveUrl = (r: Json) => `/watch/${r.id}`;
export const softwareUrl = (p: Json) => `/software/${slug(p.name)}`;

export const facts = (c: Json) => `<dl><dt>When</dt><dd>${c.when}</dd><dt>AI tool</dt><dd>${c.aiTool}</dd><dt>Evidence</dt><dd>${badge(c)} ${c.evidence}, <a href="${c.source.url}">${c.source.name}</a>${(c.also ?? []).map((s: Json) => `, <a href="${s.url}">${s.name}</a>`).join('')}</dd><dt>Still unknown</dt><dd>${c.unknown}</dd></dl>`;

export function campaignCard(c: Json, replays: Json[], mine = false): string {
  const replay = replays.find((r) => r.campaign === c.id);
  return `<article id="c-${c.id}" class="camp${mine ? ' me' : ''}"><div class="top"><div class="big">${c.figure}</div><span class="s">${c.figureLabel}</span>${mine ? '<span class="tag">Involves your software</span>' : ''}</div><div><h3><a href="${attackUrl(c)}">${c.title}</a></h3><p>${c.summary}</p></div>${facts(c)}${replay ? `<a class="watch btn" href="${reliveUrl(replay)}">Watch this attack</a>` : ''}</article>`;
}

export const minutes = (seconds: number) => { const n = Math.max(1, Math.round(seconds / 60)); return `${n} minute${n === 1 ? '' : 's'}`; };
/** Who was hit, how the attacker got in, the AI they used and how it ended. */
export const brief = ({ brief: b }: Json) => `<dl class="brief"><dt>Hit</dt><dd>${b.hit}</dd><dt>Way in</dt><dd>${b.way}</dd><dt>AI used</dt><dd>${b.ai}</dd><dt>Outcome</dt><dd>${b.outcome}</dd></dl>`;
/** A picture of the scene itself, and the way into it. */
export const sceneCard = (r: Json, c: Json, length: string) => `<a class="scene" href="${reliveUrl(r)}"><img src="/scenes/${r.id}.webp" alt="" width="800" height="500" loading="lazy"><span class="go">Watch it</span><small class="date">${c.when}</small><b>${r.title}</b>${brief(r)}<small>${length}, full screen</small></a>`;

/** The top of an attack's page: the scene to watch or, where there is none, the way in, the AI and the result. */
export const opener = (c: Json, r: Json | undefined, length = '') => (r
  ? `<a class="shot" id="shot" data-id="${r.id}" href="${reliveUrl(r)}"><img src="/scenes/${r.id}.webp" alt="" width="800" height="500"><canvas aria-hidden="true"></canvas><span class="btn primary">Watch the attack</span><small>${length}</small></a>`
  : `<ol class="route">${[['Way in', c.pattern.ways.join(', '), c.pattern.wayWhy], ['AI tool', c.aiTool], ['Result', c.figure, c.figureLabel]].map(([step, big, small]) => `<li><small>${step}</small><b>${big}</b>${small ? `<span>${small}</span>` : ''}</li>`).join('')}</ol>`);

/** What was said, what the report could back up, and how well the two match. */
export const claims = (c: Json) => `<div class="claims">${c.claims.map((x: Json) => `<article class="card"><span class="tag v-${slug(x.verdict)}">${x.verdict}</span><h3>${x.claim}</h3><p>${x.found}</p></article>`).join('')}</div>`;
