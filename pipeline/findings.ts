/** The findings page: what the attacks have in common, counted from data/campaigns.json, and how each one was scored. */
import { attackUrl, type Json } from '../site/src/cards.ts';
import { figure, PAINT, type Group, type Shape } from './figures.ts';
import { badge, BASIS, grade, GRADES, HELD, QUESTIONS, WAYS } from '../site/src/proof.js';

const name = (c: Json) => `<a href="${attackUrl(c)}">${c.title}</a>`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
type Row = { label: string; note?: string; found: Json[]; why?: (c: Json) => string };

/** One line of a chart. It opens to show the attacks it counts, so nobody has to take the number on trust. */
const row = (all: number) => ({ label, note, found, why }: Row) => `<details class="count"><summary><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><span class="level unit" style="--n:${all}" aria-hidden="true"><i style="width:${(found.length / all) * 100}%"></i></span><span class="n">${found.length}</span></summary><ul class="says">${found.map((c) => `<li>${name(c)}${why ? `. ${why(c)}` : ''}</li>`).join('')}</ul></details>`;
/** Where a time sits between 5 minutes and 4 days. Each step along is a multiple, not an amount, so minutes and days both fit. */
export const along = (hours: number) => ((Math.log(hours * 12) / Math.log(96 * 12)) * 100).toFixed(1);
export const TICKS: [hours: number, label: string][] = [[1 / 6, '10 min'], [1, '1 hour'], [6, '6 hours'], [24, '1 day']];
/** The times as plain lines, for the share picture and for browsers without 3D. */
export const lanes = (hours: number[]) => { const W = 560, H = 380, step = H / hours.length; return `<svg xmlns="http://www.w3.org/2000/svg" class="lanes-art" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="run"><stop stop-color="#ff4d4f" stop-opacity=".08"/><stop offset="1" stop-color="#ff4d4f"/></linearGradient></defs>${hours.map((h, i) => { const x = (Number(along(h)) / 100) * (W - 24) + 12, y = step * (i + 0.5); return `<rect y="${y - 7}" width="${W}" height="14" rx="7" fill="#151c2a"/><rect y="${y - 7}" width="${x}" height="14" rx="7" fill="url(#run)"/><circle cx="${x}" cy="${y}" r="13" fill="#ff4d4f"/>`; }).join('')}</svg>`; };
const length = (h: number) => (h < 1 ? `${Math.round(h * 60)} min` : `${Math.ceil(h)} h`);
const chart = (rows: Row[], all: number) => `<div class="card counts">${rows.filter((r) => r.found.length).map(row(all)).join('')}</div>`;
const most = (rows: Row[]) => rows.toSorted((a, b) => b.found.length - a.found.length);

export function numbers(campaigns: Json[]) {
  const has = (test: (c: Json) => unknown) => campaigns.filter(test);
  return {
    all: campaigns.length,
    graded: (g: string) => has((c) => grade(c) === g),
    alone: (a: string) => has((c) => c.proof.alone === a),
    way: (w: string) => has((c) => c.pattern.ways.includes(w)),
    held: (h: string) => has((c) => c.pattern.held.includes(h)),
    basis: (b: string) => has((c) => c.pattern.basis === b),
    refused: has((c) => c.pattern.refused),
    timed: has((c) => c.pattern.hours !== null).sort((a, b) => a.pattern.hours - b.pattern.hours),
    tool: (t: string) => has((c) => c.pattern.tools.includes(t)),
    unsure: (t: string) => has((c) => c.pattern.toolsUnsure.includes(t)),
    model: (m: string) => has((c) => c.pattern.models.includes(m)),
  };
}

/**
 * What a finding says as `big` `of` `heading`: "2" "of 30" "are known to have used a brand new flaw".
 * `title` is the same thing as a sentence that makes sense alone, in a link or a picture.
 */
export interface Finding { id: string; tone: 'red' | 'lime'; big: string; of: string; heading: string; title: string; lead: string; shape?: Shape; groups?: Group[]; /** Or times, to race against each other. */ hours?: number[]; timed?: Json[]; body: string }

/** Three of the findings, for the home page. */
export function highlights(campaigns: Json[]): string {
  const TEXT: Record<string, string> = { grades: 'Direct proof of AI, and a second source for at least part of the attack.', 'way-in': 'Most of the others used stolen logins, flaws that were already public, or something left open.', basis: 'So we mostly see the careless ones.' };
  const list = shareable(campaigns);
  return Object.entries(TEXT).map(([id, text]) => { const f = list.find((x) => x.id === id)!; return `<div class="card f-${f.tone}">${scene(f)}<h3>${headline(f)}</h3><p class="s">${text}</p></div>`; }).join('');
}

/** The findings with a chart. Each has a part on the findings page, a page of its own and a picture to share. */
export function shareable(campaigns: Json[]): Finding[] {
  const n = numbers(campaigns), all = n.all, known = all - n.alone('Not known').length, tools = [...new Set(campaigns.flatMap((c) => [...c.pattern.tools, ...c.pattern.toolsUnsure]))] as string[];
  const artex = n.tool('ARTEX').length, maybe = n.unsure('ARTEX').length, why = (key: string) => (c: Json) => c.pattern[key];
  const but = (...lit: Json[][]) => campaigns.filter((c) => !lit.flat().includes(c));
  const fresh = n.way('New flaw'), unsaid = but(fresh).filter((c) => c.pattern.ways.every((w: string) => w === 'Not stated' || w === 'Not a break-in'));
  const mostly = n.alone('Mostly AI'), unknown = n.alone('Not known'), stopped = but(but(n.held('A check held'), n.held('Access cut off'))), careless = n.basis('Attacker’s own files');
  return [
    {
      id: 'grades', tone: 'lime', shape: 'columns', big: `${n.graded('Strong').length}`, of: `of ${all}`, heading: 'have strong evidence', title: `Only ${n.graded('Strong').length} of ${all} documented AI attacks have strong evidence`,
      lead: `Another ${n.graded('Solid').length} have direct proof of AI but rest on one source. In the other ${n.graded('Limited').length + n.graded('Weak').length}, the AI part is only indirect or claimed.`,
      groups: Object.keys(GRADES).map((g, i) => ({ label: g, tone: (['lime', 'limeline', 'yellow', 'hollow'] as const)[i]!, found: n.graded(g) })),
      body: `${chart(Object.entries(GRADES).map(([g, note]) => ({ label: g, note, found: n.graded(g), why: (c) => c.proof.aiWhy })), all)}<p class="s note"><a href="/findings#scoring">How we score the evidence</a></p>`,
    },
    {
      id: 'split', tone: 'red', shape: 'ring', big: `${mostly.length}`, of: `of ${known}`, heading: 'had the AI doing most of the work', title: `In ${mostly.length} of ${all} documented attacks, the AI did most of the work`,
      lead: `That is out of the ${known} reports that say how the work was split. The other ${all - known} don’t say, or can’t tell.`,
      groups: [{ label: 'Mostly AI', tone: 'red', found: mostly }, { label: 'Shared, or led by a person', tone: 'white', found: but(mostly, unknown) }, { label: 'Not known', tone: 'hollow', found: unknown }],
      body: chart(Object.entries(QUESTIONS[1]!.answers).map(([a, note]) => ({ label: a, note, found: n.alone(a), why: (c) => c.proof.aloneWhy })), all),
    },
    {
      id: 'way-in', tone: 'red', shape: 'doors', big: `${fresh.length}`, of: `of ${all}`, heading: 'are known to have used a brand new flaw', title: `Only ${fresh.length} of ${all} AI attacks are known to have used a brand new flaw to get in`,
      lead: 'Most of the others got in with stolen or weak logins, flaws that were already public, or something set up badly.',
      groups: [{ label: 'Brand new flaw', tone: 'red', found: fresh }, { label: 'Only older ways in', tone: 'steel', found: but(fresh, unsaid) }, { label: 'Not stated, or not a break-in', tone: 'hollow', found: unsaid }],
      body: chart(most(Object.entries(WAYS).map(([w, note]) => ({ label: w, note, found: n.way(w), why: why('wayWhy') }))), all),
    },
    {
      id: 'pace', tone: 'red', big: `${Math.round(n.timed[0]!.pattern.hours * 60)}`, of: 'minutes', heading: 'at the fastest. Others took days.', title: 'Some AI attacks took minutes, others took days',
      lead: `${count(n.timed.length, 'report')} time the attack. Each one starts and stops the clock at a different point, so compare them loosely.`,
      hours: n.timed.map((c) => c.pattern.hours), timed: n.timed,
      body: `<ol class="lanes"><li class="ticks-row" aria-hidden="true"><div>${TICKS.map(([h, label]) => `<i style="left:${along(h)}%">${label}</i>`).join('')}</div></li>${n.timed.map((c) => `<li><div class="run" aria-hidden="true"><i style="width:${along(c.pattern.hours)}%"></i></div><p><b>${length(c.pattern.hours)}</b> ${c.pattern.speed}<small>${name(c)}</small></p></li>`).join('')}</ol><p class="s note">The scale is stretched so that minutes and days both fit.</p>`,
    },
    {
      id: 'defences', tone: 'lime', shape: 'barrier', big: `${stopped.length}`, of: `of ${all}`, heading: 'ran into something that stopped or slowed them', title: `Something stopped or slowed ${stopped.length} of ${all} documented AI attacks`,
      lead: 'Ordinary things did it: a login step, a firewall, a patch, a person’s approval, or switching off an account. Most of the other reports don’t say what ended the attack.',
      groups: [{ label: 'Stopped or slowed', tone: 'lime', found: stopped }, { label: 'Report names nothing', tone: 'steel', found: but(stopped) }],
      body: `${chart(Object.entries(HELD).map(([h, note]) => ({ label: h, note, found: n.held(h), why: why('heldWhy') })), all)}<p class="s note"><a href="/defences">See what would have stopped the rest</a></p>`,
    },
    {
      id: 'shared-tools', tone: 'red', shape: 'web', big: `${artex + maybe}`, of: `of ${all}`, heading: 'show signs of one hacking tool, ARTEX', title: `${artex + maybe} of ${all} AI attacks show signs of one hacking tool, ARTEX`,
      lead: `ARTEX runs AI agents. In ${maybe} of those, the report isn’t certain it was ARTEX. These tools are shared, so using the same one doesn’t mean it was the same attacker.`,
      groups: [{ label: 'ARTEX', tone: 'red', found: n.tool('ARTEX') }, { label: 'Possibly ARTEX', tone: 'yellow', found: n.unsure('ARTEX') }, { label: 'Not named as ARTEX', tone: 'steel', found: but(n.tool('ARTEX'), n.unsure('ARTEX')) }],
      body: chart([...most(tools.map((t) => ({ label: t, found: [...n.tool(t), ...n.unsure(t)], why: (c: Json) => (n.unsure(t).includes(c) ? 'The report isn’t certain.' : '') })).filter((r) => r.found.length > 1)), { label: 'DeepSeek', note: 'An AI model, not a tool. Several of these attackers used more than one', found: n.model('DeepSeek') }], all),
    },
    {
      id: 'basis', tone: 'red', shape: 'scope', big: `${careless.length}`, of: `of ${all}`, heading: 'are known mainly from the attacker’s own files', title: `We know about ${careless.length} of ${all} AI attacks mainly from the attacker’s own files`,
      lead: `So we mostly see the careless ones. Attackers who lock their servers are much harder to study, so they are probably underrepresented here.`,
      groups: [{ label: 'The attacker’s own files', tone: 'red', found: careless }, { label: 'Other evidence', tone: 'steel', found: but(careless) }],
      body: chart(most(Object.entries(BASIS).map(([b, note]) => ({ label: b, note, found: n.basis(b) }))), all),
    },
  ];
}
export const findingUrl = (f: Finding) => `/findings/${f.id}`;
const limits = (campaigns: Json[]) => `These are the attacks somebody caught and wrote about. Quiet attackers and victims who said nothing are missing, so don’t read “${numbers(campaigns).way('Known flaw').length} of ${campaigns.length}” as a share of all attacks. Where a report doesn’t say something, we count it as not stated.`;
/** Without scripts the button is a plain link to the finding's own page. */
const sharing = (f: Finding) => `<p class="cta sharing"><a class="btn share" href="${findingUrl(f)}" data-title="${f.title}">Share this finding</a><a class="btn" href="/og/findings-${f.id}.png" download="raidar-${f.id}.png">Get the picture</a></p>`;
const headline = (f: Finding) => `<b class="giant">${f.big} <small>${f.of}</small></b> ${f.heading}`;
const attribute = (data: unknown) => JSON.stringify(data).replaceAll('&', '&amp;').replaceAll('"', '&quot;');
/** What the 3D scene needs: the same groups, as names and addresses. The drawing stays for browsers without 3D. */
const scene = (f: Finding, more = '') => `<div class="art scene3" data-shape="${f.shape}" data-groups="${attribute(f.groups!.map((g) => ({ label: g.label, tone: g.tone, names: g.found.map((c) => [attackUrl(c), c.title]) })))}"><div class="view"><canvas aria-hidden="true"></canvas>${figure(f.shape!, f.groups!)}</div>${more}</div>`;
/** The drawing repeats what the key and the lists below it say, so screen readers and keyboards skip it. */
const drawing = (f: Finding) => (f.groups ? scene(f, '<p class="s peek">Each server is one attack. Pick one to open it.</p>')
  : `<div class="art scene3" data-shape="race" data-groups="${attribute(f.timed!.map((c) => ({ label: length(c.pattern.hours), tone: 'red', share: Number(along(c.pattern.hours)) / 100, names: [[attackUrl(c), c.title]] })))}"><div class="view"><canvas aria-hidden="true"></canvas>${lanes(f.hours!)}<p class="elapsed" aria-hidden="true"><small>Time since the start</small><span></span></p></div><p class="s peek">Each row is one attack, racing to its finish. The clock speeds up as it goes.</p></div>`);
const legend = (f: Finding) => (f.groups ? `<ul class="legend">${f.groups.filter((g) => g.found.length).map((g) => `<li><i style="background:${PAINT[g.tone][0]};border-color:${PAINT[g.tone][1]}"></i>${g.label} <b>${g.found.length}</b></li>`).join('')}</ul>` : '');
const proof = (f: Finding, open = false) => `<details class="behind"${open ? ' open' : ''}><summary>See the attacks behind it</summary>${f.body}</details>`;

/** One finding by itself: what a shared link opens. */
export const findingMain = (f: Finding, campaigns: Json[]) => `<div class="finding f-${f.tone}"><div class="words"><h1>${f.title}</h1><p class="sub">${f.lead}</p>${legend(f)}${sharing(f)}</div>${drawing(f)}</div>${proof(f, true)}
<div class="card pad fact"><h2>What this can’t tell you</h2><p>${limits(campaigns)}</p><p class="s">Every attack’s page links to the report we counted. <a href="https://github.com/markusweldon/raidar/issues">Tell us if we got one wrong</a>.</p></div>
<section><h2>More findings</h2><ul class="says findlist">${shareable(campaigns).filter((x) => x.id !== f.id).map((x) => `<li><a href="${findingUrl(x)}">${x.title}</a></li>`).join('')}</ul><p class="more"><a class="btn primary" href="/findings">See them all together</a></p></section>`;

export function findings(campaigns: Json[]): string {
  const n = numbers(campaigns), list = shareable(campaigns);
  const section = (id: string, heading: string, lead: string, body: string) => `<section id="${id}"><h2>${heading}</h2><p class="lead">${lead}</p>${body}</section>`;
  const show = (...ids: string[]) => ids.map((id) => { const f = list.find((x) => x.id === id)!; return `<section id="${f.id}" class="f-${f.tone}"><div class="finding"><div class="words"><h2>${headline(f)}</h2><p class="lead">${f.lead}</p>${legend(f)}${sharing(f)}</div>${drawing(f)}</div>${proof(f)}</section>`; }).join('\n');
  return `<h1>What ${n.all} documented AI attacks have in common</h1><p class="sub">We went back to every original report, asked the same questions of each, and counted the answers. Every server in these scenes is a real attack. Pick one to open it.</p>
<div class="card pad fact"><h2>What this can’t tell you</h2><p>${limits(campaigns)}</p></div>
${show('grades', 'split', 'way-in', 'pace', 'defences')}
${section('refusals', 'The AI said no, and it wasn’t enough', `In ${count(n.refused.length, 'attack')} an AI refused part of the job. The attackers found a way to carry on each time.`,
    `<ul class="card pad says">${n.refused.map((c) => `<li>${name(c)}. ${c.pattern.refused}</li>`).join('')}</ul>`)}
${show('shared-tools', 'basis')}
${section('scoring', 'How we score the evidence', 'Three questions, asked of the original report. The grade follows from the answers by a fixed rule.',
    `<div class="rules">${QUESTIONS.map((q) => `<div class="card pad"><h3>${q.question}</h3><dl>${Object.entries(q.answers).map(([a, means]) => `<dt>${a}</dt><dd>${means}</dd>`).join('')}</dl></div>`).join('')}
<div class="card pad"><h3>The grade</h3><dl>${Object.entries(GRADES).map(([g, means]) => `<dt><span class="grade g-${g.toLowerCase()}">${g}</span></dt><dd>${means}</dd>`).join('')}</dl></div></div>
<p class="s note">A grade says how well the AI part is shown. It says nothing about how bad the attack was, and a weak grade doesn’t mean the attack didn’t happen. A second source counts when it backs up the attack, even if it says nothing about AI. The answers are our reading of the reports. We last looked for second sources on 2 January 2027. <a href="https://github.com/markusweldon/raidar/issues">Tell us if we got one wrong</a>.</p>`)}
${section('every-attack', `All ${n.all}, scored`, 'Open an attack for the reasons behind each answer.',
    `<div class="scored" role="table" aria-label="Every attack and its scores"><div role="row" class="head"><span role="columnheader">Attack</span><span role="columnheader">Grade</span>${QUESTIONS.map((q) => `<span role="columnheader">${q.name}</span>`).join('')}</div>${Object.keys(GRADES).flatMap(n.graded).map((c) => `<div role="row"><span role="cell">${name(c)}</span><span role="cell">${badge(c)}</span>${QUESTIONS.map((q) => `<span role="cell"><small>${q.name}: </small>${c.proof[q.key]}</span>`).join('')}</div>`).join('')}</div>
<p class="s note">The answers are in the <a href="/data#files">open data</a> too.</p>`)}`;
}

/** The scores on an attack's own page, with the reason for each. */
export const scores = (c: Json) => `<section id="strength"><h2>How strong is the evidence?</h2><div class="card pad fact"><header>${badge(c)}<p>${GRADES[grade(c)]}</p></header>
<dl>${QUESTIONS.map((q) => `<dt>${q.name}</dt><dd><b>${c.proof[q.key]}.</b> ${c.proof[`${q.key}Why`]}</dd>`).join('')}</dl><p class="s"><a href="/findings#scoring">How we score the evidence</a></p></div></section>
<section><h2>How it went</h2><div class="card pad fact"><dl><dt>Way in</dt><dd>${c.pattern.wayWhy}</dd><dt>Speed</dt><dd>${c.pattern.speed}.</dd><dt>What stopped it</dt><dd>${c.pattern.heldWhy}</dd>${c.pattern.refused ? `<dt>Did the AI refuse?</dt><dd>${c.pattern.refused}</dd>` : ''}</dl><p class="s"><a href="/findings">How this compares with the others</a></p></div></section>`;
