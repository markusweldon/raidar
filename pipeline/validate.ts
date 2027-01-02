/** Checks the reviewed data: every claim has a source, every reference resolves, every time is in order. */
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { BASIS, HELD, QUESTIONS, WAYS } from '../site/src/proof.js';
import { DEFENCES, EFFECTS, REASONS } from '../site/src/stops.js';
import { WHO } from '../site/src/timeline.ts';

type Json = Record<string, any>;
const root = new URL('../data/', import.meta.url);
const read = (f: string) => JSON.parse(readFileSync(new URL(f, root), 'utf8'));

export function check(campaigns: Json[], products: Json[], replays: Json[]): string[] {
  const errors: string[] = [];
  const need = (ok: unknown, msg: string) => { if (!ok) errors.push(msg); };
  const text = (o: Json, keys: string[], at: string) => { for (const k of keys) need(typeof o[k] === 'string' && o[k].trim(), `${at}: "${k}" is missing`); };
  const source = (o: Json, at: string) => need(o.source?.name && /^https:\/\//.test(o.source?.url ?? ''), `${at}: needs a source with an https link`);
  // The site inserts this text as HTML, so markup is never allowed in it.
  const noMarkup = (o: unknown, at: string): void => {
    if (typeof o === 'string') need(!/[<>]/.test(o), `${at}: contains < or >`);
    else if (o && typeof o === 'object') for (const v of Object.values(o)) noMarkup(v, at);
  };

  const ids = new Set<string>(), slugs = new Set<string>(), DATE = /^\d{4}-\d\d-\d\d$/;
  for (const c of campaigns) {
    const at = `campaign ${c.id}`;
    need(/^[a-z0-9-]+$/.test(c.id ?? ''), `${at}: bad id`);
    need(!ids.has(c.id), `${at}: used twice`);
    need(/^[a-z0-9-]+$/.test(c.slug ?? '') && !slugs.has(c.slug), `${at}: needs a slug of its own`);
    slugs.add(c.slug);
    need(DATE.test(c.added ?? ''), `${at}: "added" must be a date`);
    ids.add(c.id);
    text(c, ['figure', 'figureLabel', 'title', 'summary', 'when', 'aiTool', 'evidence', 'unknown'], at);
    source(c, at);
    for (const s of c.also ?? []) source({ source: s }, `${at}, also`);
    // A reader has to be able to check a second source for themselves.
    if (c.proof?.others !== 'No') need(c.also?.length, `${at}: says it has a second source but doesn't link it`);
    need(c.claims?.length >= 2, `${at}: needs at least two claims`);
    for (const x of c.claims ?? []) {
      text(x, ['claim', 'found'], `${at}, claims`);
      need(['Confirmed', 'Likely', 'Partly', 'Inflated', 'Not proven', 'Not public yet', 'Failed'].includes(x.verdict), `${at}: unknown verdict "${x.verdict}"`);
    }
    // The answers behind the evidence grade. See the rules in site/src/proof.js.
    for (const q of QUESTIONS) { need(Object.hasOwn(q.answers, c.proof?.[q.key]), `${at}: unknown answer to "${q.question}"`); text(c.proof ?? {}, [`${q.key}Why`], `${at}, proof`); }
    const f = c.pattern ?? {};
    text(f, ['wayWhy', 'speed', 'heldWhy'], `${at}, pattern`);
    need(f.ways?.length && f.ways.every((w: string) => Object.hasOwn(WAYS, w)), `${at}: unknown way in`);
    need(f.held?.every((h: string) => Object.hasOwn(HELD, h)), `${at}: unknown "held"`);
    need(Object.hasOwn(BASIS, f.basis), `${at}: unknown basis`);
    need(f.hours === null || f.hours > 0, `${at}: "hours" must be a number, or null if the report gives no time`);
    need(f.refused === undefined || f.refused.trim?.(), `${at}: "refused" is empty`);
    for (const k of ['tools', 'toolsUnsure', 'models']) need(Array.isArray(f[k]), `${at}: "${k}" must be a list`);
    // What would have stopped it. See the list in site/src/stops.js.
    need(c.stops?.length || c.stopsNote?.trim?.(), `${at}: say what would have stopped it, or why nobody can tell in "stopsNote"`);
    need(new Set(c.stops?.map((s: Json) => s.defence)).size === (c.stops?.length ?? 0), `${at}: the same defence is listed twice`);
    for (const s of c.stops ?? []) {
      need(Object.hasOwn(DEFENCES, s.defence) && Object.hasOwn(EFFECTS, s.effect) && Object.hasOwn(REASONS, s.from), `${at}: unknown answer under "stops": ${s.defence}`);
      text(s, ['why'], `${at}, stops`);
    }
    noMarkup(c, at);
  }
  for (const p of products) {
    const at = `product ${p.name}`;
    text(p, ['name', 'action'], at);
    need(['Exploited', 'Impersonated', 'Admin access gained', 'Access gained', 'Breached', 'Tried'].includes(p.status), `${at}: unknown status "${p.status}"`);
    need(p.campaigns?.length && p.campaigns.every((id: string) => ids.has(id)), `${at}: names a campaign that doesn't exist`);
    need(!p.names || p.names.every((n: unknown) => typeof n === 'string' && n.length > 2), `${at}: bad other names`);
    noMarkup(p, at);
  }
  for (const r of replays) {
    const at = `replay ${r.id}`;
    text(r, ['tab', 'title', 'subtitle', 'note'], at);
    source(r, at);
    noMarkup(r, at);
    need(DATE.test(r.added ?? ''), `${at}: "added" must be a date`);
    need(ids.has(r.campaign), `${at}: campaign doesn't exist`);
    need([r.servers, r.nodes, r.waves].filter(Boolean).length === 1, `${at}: needs one of servers, nodes or waves`);
    need(r.servers || (r.counter?.label && Date.parse(r.counter?.from) >= Date.parse(r.from)), `${at}: needs a counter`);
    for (const w of r.waves ?? []) need(Date.parse(w.from) < Date.parse(w.to) && Date.parse(w.to) <= Date.parse(r.to), `${at}: wave "${w.name}" has bad times`);
    const v = r.relive;
    text(v ?? {}, ['you', 'note'], `${at}, relive`);
    need(v?.runs?.length === r.steps?.length && v?.looks?.length === r.steps?.length, `${at}: relive needs one run and one look for each step`);
    need(v?.key?.miss, `${at}: relive needs a key`);
    for (const l of v?.log ?? []) { text(l, ['text'], `${at}, log`); need(l.who in WHO && l.text.length <= 70, `${at}: log line "${l.text}" is too long or has no known "who"`); }
    for (const g of v?.groups ?? []) for (const e of g.events) need(e.count + (e.skip ?? 0) <= g.count && Date.parse(e.from) >= Date.parse(r.from) && Date.parse(e.to ?? e.from) <= Date.parse(r.to), `${at}: relive group "${g.name}" has a bad event`);
    for (const g of v?.groups ?? []) for (const e of g.events) need(e.via === undefined || v.groups[e.via]?.count === 1, `${at}: "via" in "${g.name}" must name a group with one machine`);
    text(r.brief ?? {}, ['hit', 'way', 'ai', 'outcome'], `${at}, brief`);
    for (const s of r.steps ?? []) need(!s.when || s.label, `${at}: an undated step needs a label that says so`);
    need(v?.tally === undefined || v.groups[v.tally], `${at}: tally names no group`);
    need(!v?.real || v.real.who && Date.parse(v.real.at) >= Date.parse(r.from) && Date.parse(v.real.at) <= Date.parse(r.to), `${at}: "real" needs who caught it and when`);
    for (const b of v?.beats ?? []) { text(b, ['title', 'text'], `${at}, beat`); need(Date.parse(b.at) > Date.parse(r.from) && Date.parse(b.at) < Date.parse(r.to), `${at}: beat out of range`); }
    need(!v?.mine || v.mine.name && v.fell && v.groups[v.mine.group]?.events.some((e: Json) => e.state === 'open' && v.mine.rank >= (e.skip ?? 0) && v.mine.rank < (e.skip ?? 0) + e.count), `${at}: "mine" needs a name, and must be a machine that falls`);
    const from = Date.parse(r.from), to = Date.parse(r.to);
    need(from < to, `${at}: ends before it starts`);
    for (const [name, list] of Object.entries({ steps: r.steps ?? [], evidence: r.evidence?.items ?? [], log: v?.log ?? [], nodes: r.nodes ?? [] }) as [string, Json[]][]) {
      let last = from;
      need(name === 'nodes' || list.length, `${at}: no ${name}`);
      for (const e of list) {
        const t = Date.parse(e.at);
        need(t >= last && t <= to, `${at}: ${name} out of order or range at ${e.at}`);
        last = t;
      }
    }
  }
  return errors;
}

/** Every flaw belongs to a product and an attack we list, and has a record copied from CVErdict. */
export function checkFlaws(flaws: Json[], verdicts: Json, campaigns: Json[], products: Json[]): string[] {
  const errors: string[] = [], seen = new Set<string>();
  for (const f of flaws) {
    const p = products.find((x) => x.name === f.product);
    if (!/^CVE-\d{4}-\d{4,}$/.test(f.id) || seen.has(f.id)) errors.push(`flaw ${f.id}: bad or repeated CVE`);
    seen.add(f.id);
    if (!p) errors.push(`flaw ${f.id}: no product called "${f.product}"`);
    if (!f.campaigns?.length || !f.campaigns.every((id: string) => campaigns.some((c) => c.id === id) && p?.campaigns.includes(id))) errors.push(`flaw ${f.id}: names an attack its product isn't in`);
    if (!['Exploited', 'Tried'].includes(f.status)) errors.push(`flaw ${f.id}: unknown status "${f.status}"`);
    if (!verdicts.cves[f.id]) errors.push(`flaw ${f.id}: no CVErdict record. Run npm run verdicts`);
  }
  return errors;
}

/** An alert must end within a month, so somebody has to decide to keep it. */
export function checkAlert(a: Json, now: Date): string[] {
  const errors: string[] = [];
  if (!a.text?.trim() || !/^https:\/\//.test(a.url ?? '')) errors.push('alert: needs text and an https link');
  const until = Date.parse(a.until);
  if (Number.isNaN(until) || until > now.getTime() + 31 * 86_400_000) errors.push('alert: "until" must be a date within a month');
  return errors;
}

export function loadAll(): [Json[], Json[], Json[]] {
  const replays = readdirSync(new URL('replays/', root)).filter((f) => f.endsWith('.json')).map((f) => read(`replays/${f}`));
  return [read('campaigns.json'), read('products.json'), replays];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = loadAll();
  const errors = [...check(...all), ...checkFlaws(read('flaws.json'), read('verdicts.json'), all[0], all[1]), ...checkAlert(read('alert.json'), new Date())];
  for (const e of errors) console.error(e);
  if (errors.length) process.exit(1);
  console.log(`${all[0].length} campaigns, ${all[1].length} products and ${all[2].length} replays are valid.`);
}
