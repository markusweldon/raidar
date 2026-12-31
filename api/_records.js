/**
 * The open data: every reviewed attack, replay, piece of software and flaw, in a public shape.
 * The downloads in /data/v1/ and the tool for AI assistants (mcp.js) both come from here.
 * Fields may be added to version 1, but not renamed or removed.
 * Vercel doesn't serve files in api/ whose names start with an underscore.
 */
import campaigns from '../data/campaigns.json' with { type: 'json' };
import products from '../data/products.json' with { type: 'json' };
import diary from '../data/replays/ai-agents-diary.json' with { type: 'json' };
import refused from '../data/replays/ai-said-no.json' with { type: 'json' };
import suppliers from '../data/replays/defence-suppliers.json' with { type: 'json' };
import japan from '../data/replays/five-hours-japan.json' with { type: 'json' };
import quiet from '../data/replays/fourteen-quiet-days.json' with { type: 'json' };
import shops from '../data/replays/online-shops.json' with { type: 'json' };
import papercut from '../data/replays/papercut-mass-break-in.json' with { type: 'json' };
import update from '../data/replays/poisoned-update.json' with { type: 'json' };
import lenders from '../data/replays/six-days-lenders.json' with { type: 'json' };
import held from '../data/replays/the-one-that-held.json' with { type: 'json' };
import government from '../data/replays/us-government-servers.json' with { type: 'json' };
import { caught, flaws as cves, flawsOfCampaign, flawsOfProduct, verdicts } from '../site/src/flaws.js';
import { grade } from '../site/src/proof.js';
import { DEFENCES } from '../site/src/stops.js';
import { slug } from './alerts.js';

/** @typedef {Record<string, any>} Json */
/** @type {Json[]} */
const stories = [government, papercut, update, held, diary, quiet, shops, refused, japan, suppliers, lenders];
const SITE = 'https://raidar.dev', known = /** @type {Record<string, Json>} */ (verdicts.cves);
const attackId = (/** @type {string} */ id) => /** @type {Json} */ (campaigns.find((c) => c.id === id)).slug;

/** @type {Json[]} */
export const attacks = /** @type {Json[]} */ (campaigns).map((c) => ({
  id: c.slug,
  url: `${SITE}/attacks/${c.slug}`,
  title: c.title,
  summary: c.summary,
  when: c.when,
  figure: c.figure,
  figureLabel: c.figureLabel,
  aiTool: c.aiTool,
  evidence: c.evidence,
  unknown: c.unknown,
  evidenceGrade: grade(c),
  proof: c.proof,
  pattern: c.pattern,
  wouldHaveStoppedIt: c.stops.map((s) => ({ ...s, name: DEFENCES[s.defence]?.name })),
  ...(c.stopsNote && { wouldHaveStoppedItNote: c.stopsNote }),
  claims: c.claims,
  sources: [c.source, c.also].filter(Boolean),
  software: products.filter((p) => p.campaigns.includes(c.id)).map((p) => slug(p.name)),
  flaws: flawsOfCampaign(c.id).map((f) => f.id),
  replays: stories.filter((r) => r.campaign === c.id).map((r) => r.id),
  added: c.added,
}));

/** @type {Json[]} */
export const software = /** @type {Json[]} */ (products).map((p) => ({
  id: slug(p.name),
  url: `${SITE}/software/${slug(p.name)}`,
  name: p.name,
  otherNames: p.names ?? [],
  searchTerms: p.searchTerms,
  status: p.status,
  action: p.action,
  attacks: p.campaigns.map(attackId),
  flaws: flawsOfProduct(p.name).map((f) => f.id),
}));

/** @type {Json[]} */
export const flaws = cves.map((f) => ({
  id: f.id,
  url: known[f.id]?.page ? `https://cverdict.dev/cve/${f.id}` : `https://www.cve.org/CVERecord?id=${f.id}`,
  software: slug(f.product),
  status: f.status,
  attacks: f.campaigns.map(attackId),
  cverdict: { result: caught(f.id).tag, explanation: caught(f.id).text },
}));

/** @type {Json[]} */
export const replays = stories.map((r) => ({
  id: r.id,
  url: `${SITE}/watch/${r.id}`,
  page: `${SITE}/replays/${r.id}`,
  attack: attackId(r.campaign),
  title: r.title,
  subtitle: r.subtitle,
  brief: r.brief,
  source: r.source,
  note: r.note,
  // Where a report gives no exact time, the replay has a place for the step and a label that says so. That place isn't a real time, so it's left out here.
  steps: r.steps.map((/** @type {Json} */ s) => ({ at: s.label ? null : s.at, ...(s.label && { label: s.label }), title: s.title, text: s.text, defence: `${s.move.title}. ${s.move.text}` })),
  added: r.added,
}));

const updated = [...attacks, ...replays].map((x) => x.added).sort().at(-1);
const about = { version: 1, updated, home: `${SITE}/data`, license: 'MIT. The linked reports belong to their publishers.' };

const cell = (/** @type {unknown} */ v) => {
  const s = Array.isArray(v) ? v.map((x) => x.url ?? x).join(' ') : String(v ?? '');
  // A spreadsheet runs a cell that starts with one of these as a formula.
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};
export const csv = (/** @type {Json[]} */ rows, /** @type {string[]} */ columns) => `${[columns, ...rows.map((r) => columns.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;

/** The downloads, by file name. @type {Record<string, string>} */
export const files = {
  'raidar.json': `${JSON.stringify({ ...about, attacks, software, flaws, replays }, null, 1)}\n`,
  ...Object.fromEntries(Object.entries({ attacks, software, flaws, replays }).map(([name, items]) => [`${name}.json`, `${JSON.stringify({ ...about, [name]: items }, null, 1)}\n`])),
  'attacks.csv': csv(attacks.map((a) => ({ ...a, proofOfAI: a.proof.ai, whoDidTheWork: a.proof.alone, secondSource: a.proof.others, waysIn: a.pattern.ways.join('; '), wouldHaveStoppedIt: a.wouldHaveStoppedIt.map((s) => s.name).join('; ') })), ['id', 'title', 'when', 'figure', 'figureLabel', 'summary', 'aiTool', 'evidence', 'unknown', 'software', 'flaws', 'sources', 'url', 'added', 'evidenceGrade', 'proofOfAI', 'whoDidTheWork', 'secondSource', 'waysIn', 'wouldHaveStoppedIt']),
};
