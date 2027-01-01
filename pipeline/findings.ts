/** The findings page: what the attacks have in common, counted from data/campaigns.json, and how each one was scored. */
import { attackUrl, type Json } from '../site/src/cards.ts';
import { badge, BASIS, grade, GRADES, HELD, QUESTIONS, WAYS } from '../site/src/proof.js';

const name = (c: Json) => `<a href="${attackUrl(c)}">${c.title}</a>`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
type Row = { label: string; note?: string; found: Json[]; why?: (c: Json) => string };

/** One line of a chart. It opens to show the attacks it counts, so nobody has to take the number on trust. */
const row = (all: number) => ({ label, note, found, why }: Row) => `<details class="count"><summary><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><span class="level unit" style="--n:${all}" aria-hidden="true"><i style="width:${(found.length / all) * 100}%"></i></span><span class="n">${found.length}</span></summary><ul class="says">${found.map((c) => `<li>${name(c)}${why ? `. ${why(c)}` : ''}</li>`).join('')}</ul></details>`;
export type Group = { label: string; tone: 'on' | 'half' | 'warn' | 'grey' | 'off'; found: Json[] };
/**
 * One square per attack, each a link to it. Screen readers and keyboards skip the squares: the
 * key gives the same counts, and the lines under each chart list and link the same attacks.
 */
const squares = (groups: Group[]) => `<div class="squares" aria-hidden="true">${groups.flatMap((g) => g.found.map((c) => `<a class="q-${g.tone}" href="${attackUrl(c)}" tabindex="-1" data-name="${c.title}: ${g.label.toLowerCase()}"></a>`)).join('')}</div>`;
const unit = (groups: Group[]) => `<div class="card pad units">${squares(groups)}<ul class="legend">${groups.filter((g) => g.found.length).map((g) => `<li><i class="q-${g.tone}"></i>${g.label} <b>${g.found.length}</b></li>`).join('')}</ul><p class="s peek" aria-hidden="true">Each square is one attack. Pick one to open it.</p></div>`;
/** Where a time sits between 5 minutes and 4 days. Each step along is a multiple, not an amount, so minutes and days both fit. */
export const along = (hours: number) => ((Math.log(hours * 12) / Math.log(96 * 12)) * 100).toFixed(1);
export const TICKS: [hours: number, label: string][] = [[1 / 6, '10 min'], [1, '1 hour'], [6, '6 hours'], [24, '1 day']];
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

/** Three of the findings, for the home page. */
export function highlights(campaigns: Json[]): string {
  const n = numbers(campaigns);
  const rest = (lit: Json[]) => campaigns.filter((c) => !lit.includes(c));
  return ([
    [n.graded('Strong'), 'have strong evidence', 'Direct proof of AI, and a second source for at least part of the attack.'],
    [n.way('New flaw'), 'are known to have needed a brand new flaw', 'Most of the others used stolen logins, flaws that were already public, or something left open.'],
    [n.basis('Attacker’s own files'), 'are known from the attacker’s own files', 'So we mostly see the careless ones.'],
  ] as [Json[], string, string][]).map(([lit, label, text]) => `<div class="card"><p class="stat"><b>${lit.length}</b> of ${n.all}</p>${squares([{ label: 'counted here', tone: 'on', found: lit }, { label: 'not counted here', tone: 'off', found: rest(lit) }])}<h3>${label}</h3><p class="s">${text}</p></div>`).join('');
}

export interface Finding { id: string; heading: string; /** Makes sense on its own, in a link or a picture. */ title: string; lead: string; groups?: Group[]; /** Times to draw on a line instead of squares. */ hours?: number[]; body: string }

/** The findings with a chart. Each has a part on the findings page, a page of its own and a picture to share. */
export function shareable(campaigns: Json[]): Finding[] {
  const n = numbers(campaigns), all = n.all, known = all - n.alone('Not known').length, tools = [...new Set(campaigns.flatMap((c) => [...c.pattern.tools, ...c.pattern.toolsUnsure]))] as string[];
  const artex = n.tool('ARTEX').length, maybe = n.unsure('ARTEX').length, why = (key: string) => (c: Json) => c.pattern[key];
  const but = (...lit: Json[][]) => campaigns.filter((c) => !lit.flat().includes(c));
  const fresh = n.way('New flaw'), unsaid = but(fresh).filter((c) => c.pattern.ways.every((w: string) => w === 'Not stated' || w === 'Not a break-in'));
  const mostly = n.alone('Mostly AI'), unknown = n.alone('Not known'), stopped = but(but(n.held('A check held'), n.held('Access cut off'))), careless = n.basis('Attacker’s own files');
  return [
    {
      id: 'grades', heading: `${n.graded('Strong').length} of ${all} have strong evidence`, title: `Only ${n.graded('Strong').length} of ${all} documented AI attacks have strong evidence`,
      lead: `Another ${n.graded('Solid').length} have direct proof of AI but rest on one source. In the other ${n.graded('Limited').length + n.graded('Weak').length}, the AI part is only indirect or claimed.`,
      groups: Object.keys(GRADES).map((g, i) => ({ label: g, tone: (['on', 'half', 'warn', 'grey'] as const)[i]!, found: n.graded(g) })),
      body: `${chart(Object.entries(GRADES).map(([g, note]) => ({ label: g, note, found: n.graded(g), why: (c) => c.proof.aiWhy })), all)}<p class="s note"><a href="/findings#scoring">How we score the evidence</a></p>`,
    },
    {
      id: 'split', heading: 'When we can tell, the AI usually did most of the work', title: `In ${mostly.length} of ${all} documented attacks, the AI did most of the work`,
      lead: `${mostly.length} of the ${known} reports that say how the work was split. The other ${all - known} don’t say, or can’t tell.`,
      groups: [{ label: 'Mostly AI', tone: 'on', found: mostly }, { label: 'AI did less', tone: 'half', found: but(mostly, unknown) }, { label: 'Not known', tone: 'off', found: unknown }],
      body: chart(Object.entries(QUESTIONS[1]!.answers).map(([a, note]) => ({ label: a, note, found: n.alone(a), why: (c) => c.proof.aloneWhy })), all),
    },
    {
      id: 'way-in', heading: 'They mostly used old ways in', title: `Only ${fresh.length} of ${all} AI attacks are known to have used a brand new flaw to get in`,
      lead: `Only ${fresh.length} attacks are known to have started with a flaw nobody had a fix for. An attack that used several ways in appears on several lines.`,
      groups: [{ label: 'Brand new flaw', tone: 'on', found: fresh }, { label: 'Only older ways in', tone: 'half', found: but(fresh, unsaid) }, { label: 'Not stated, or not a break-in', tone: 'off', found: unsaid }],
      body: chart(most(Object.entries(WAYS).map(([w, note]) => ({ label: w, note, found: n.way(w), why: why('wayWhy') }))), all),
    },
    {
      id: 'pace', heading: 'Some took minutes, some took days', title: 'Some AI attacks took minutes, others took days',
      lead: `${count(n.timed.length, 'report')} time the attack. Each one starts and stops the clock at a different point, so compare them loosely.`,
      hours: n.timed.map((c) => c.pattern.hours),
      body: `<div class="card pad scale" aria-hidden="true"><div>${TICKS.map(([h, label]) => `<i style="left:${along(h)}%">${label}</i>`).join('')}${n.timed.map((c) => `<a href="${attackUrl(c)}" tabindex="-1" style="left:${along(c.pattern.hours)}%" data-name="${c.title}: ${c.pattern.speed}"></a>`).join('')}</div><p class="s peek">Each dot is one attack, fastest on the left. The scale is stretched so that minutes and days both fit.</p></div><ol class="card times">${n.timed.map((c) => `<li><b>${c.pattern.hours < 1 ? `${Math.round(c.pattern.hours * 60)} min` : `${Math.ceil(c.pattern.hours)} h`}</b><span>${c.pattern.speed}<small>${name(c)}</small></span></li>`).join('')}</ol>`,
    },
    {
      id: 'defences', heading: 'Ordinary defences still worked', title: `Something stopped or slowed ${stopped.length} of ${all} documented AI attacks`,
      lead: `${count(stopped.length, 'report')} name something that stopped or slowed the attack. Most of the others don’t say what ended it.`,
      groups: [{ label: 'Something stopped or slowed it', tone: 'on', found: stopped }, { label: 'Nothing named', tone: 'off', found: but(stopped) }],
      body: `${chart(Object.entries(HELD).map(([h, note]) => ({ label: h, note, found: n.held(h), why: why('heldWhy') })), all)}<p class="s note"><a href="/defences">See what would have stopped the rest</a></p>`,
    },
    {
      id: 'shared-tools', heading: `ARTEX turns up in ${artex + maybe} of ${all}`, title: `One hacking tool, ARTEX, turns up in ${artex + maybe} of ${all} AI attacks`,
      lead: `It is a hacking tool that runs AI agents. In ${maybe} of those, the report isn’t certain it was ARTEX. These tools are shared, so using the same one doesn’t mean it was the same attacker.`,
      groups: [{ label: 'ARTEX', tone: 'on', found: n.tool('ARTEX') }, { label: 'Possibly ARTEX', tone: 'half', found: n.unsure('ARTEX') }, { label: 'Not named as ARTEX', tone: 'off', found: but(n.tool('ARTEX'), n.unsure('ARTEX')) }],
      body: chart([...most(tools.map((t) => ({ label: t, found: [...n.tool(t), ...n.unsure(t)], why: (c: Json) => (n.unsure(t).includes(c) ? 'The report isn’t certain.' : '') })).filter((r) => r.found.length > 1)), { label: 'DeepSeek', note: 'An AI model, not a tool. Several of these attackers used more than one', found: n.model('DeepSeek') }], all),
    },
    {
      id: 'basis', heading: 'We mostly see the careless ones', title: `We know about ${careless.length} of ${all} AI attacks mainly from the attacker’s own files`,
      lead: `In ${careless.length} of ${all}, the evidence came mainly from the attacker’s own files. Attackers who lock their servers are much harder to study, so they are probably underrepresented here.`,
      groups: [{ label: 'The attacker’s own files', tone: 'on', found: careless }, { label: 'Other evidence', tone: 'off', found: but(careless) }],
      body: chart(most(Object.entries(BASIS).map(([b, note]) => ({ label: b, note, found: n.basis(b) }))), all),
    },
  ];
}
export const findingUrl = (f: Finding) => `/findings/${f.id}`;
const limits = (campaigns: Json[]) => `These are the attacks somebody caught and wrote about. Quiet attackers and victims who said nothing are missing, so don’t read “${numbers(campaigns).way('Known flaw').length} of ${campaigns.length}” as a share of all attacks. Where a report doesn’t say something, we count it as not stated.`;
/** Without scripts the button is a plain link to the finding's own page. */
const sharing = (f: Finding) => `<p class="cta sharing"><a class="btn share" href="${findingUrl(f)}" data-title="${f.title}">Share this finding</a><a class="btn" href="/og/findings-${f.id}.png" download="raidar-${f.id}.png">Download the picture</a></p>`;
const drawn = (f: Finding) => `${f.groups ? unit(f.groups) : ''}${f.body}`;

/** One finding by itself: what a shared link opens. */
export const findingMain = (f: Finding, campaigns: Json[]) => `<h1>${f.title}</h1><p class="sub">${f.lead}</p>${drawn(f)}${sharing(f)}
<div class="card pad fact"><h2>What this can’t tell you</h2><p>${limits(campaigns)}</p><p class="s">Every attack’s page links to the report we counted. <a href="https://github.com/markusweldon/raidar/issues">Tell us if we got one wrong</a>.</p></div>
<section><h2>More findings</h2><ul class="says findlist">${shareable(campaigns).filter((x) => x.id !== f.id).map((x) => `<li><a href="${findingUrl(x)}">${x.title}</a></li>`).join('')}</ul><p class="more"><a class="btn primary" href="/findings">See them all together</a></p></section>`;

export function findings(campaigns: Json[]): string {
  const n = numbers(campaigns), list = shareable(campaigns);
  const section = (id: string, heading: string, lead: string, body: string) => `<section id="${id}"><h2>${heading}</h2><p class="lead">${lead}</p>${body}</section>`;
  const show = (...ids: string[]) => ids.map((id) => { const f = list.find((x) => x.id === id)!; return section(f.id, f.heading, f.lead, drawn(f) + sharing(f)); }).join('\n');
  return `<h1>What ${n.all} documented AI attacks have in common</h1><p class="sub">We went back to every original report, asked the same questions of each, and counted the answers. Open any line to see the attacks behind it.</p>
<div class="card pad fact"><h2>What this can’t tell you</h2><p>${limits(campaigns)}</p></div>
${show('grades', 'split', 'way-in', 'pace', 'defences')}
${section('refusals', 'The AI said no, and it wasn’t enough', `In ${count(n.refused.length, 'attack')} an AI refused part of the job. The attackers found a way to carry on each time.`,
    `<ul class="card pad says">${n.refused.map((c) => `<li>${name(c)}. ${c.pattern.refused}</li>`).join('')}</ul>`)}
${show('shared-tools', 'basis')}
${section('scoring', 'How we score the evidence', 'Three questions, asked of the original report. The grade follows from the answers by a fixed rule.',
    `<div class="rules">${QUESTIONS.map((q) => `<div class="card pad"><h3>${q.question}</h3><dl>${Object.entries(q.answers).map(([a, means]) => `<dt>${a}</dt><dd>${means}</dd>`).join('')}</dl></div>`).join('')}
<div class="card pad"><h3>The grade</h3><dl>${Object.entries(GRADES).map(([g, means]) => `<dt><span class="grade g-${g.toLowerCase()}">${g}</span></dt><dd>${means}</dd>`).join('')}</dl></div></div>
<p class="s note">A grade says how well the AI part is shown. It says nothing about how bad the attack was, and a weak grade doesn’t mean the attack didn’t happen. A second source counts when it backs up the attack, even if it says nothing about AI. The answers are our reading of the reports. <a href="https://github.com/markusweldon/raidar/issues">Tell us if we got one wrong</a>.</p>`)}
${section('every-attack', `All ${n.all}, scored`, 'Open an attack for the reasons behind each answer.',
    `<div class="scored" role="table" aria-label="Every attack and its scores"><div role="row" class="head"><span role="columnheader">Attack</span><span role="columnheader">Grade</span>${QUESTIONS.map((q) => `<span role="columnheader">${q.name}</span>`).join('')}</div>${Object.keys(GRADES).flatMap(n.graded).map((c) => `<div role="row"><span role="cell">${name(c)}</span><span role="cell">${badge(c)}</span>${QUESTIONS.map((q) => `<span role="cell"><small>${q.name}: </small>${c.proof[q.key]}</span>`).join('')}</div>`).join('')}</div>
<p class="s note">The answers are in the <a href="/data#files">open data</a> too.</p>`)}`;
}

/** The scores on an attack's own page, with the reason for each. */
export const scores = (c: Json) => `<section id="strength"><h2>How strong is the evidence?</h2><div class="card pad fact"><header>${badge(c)}<p>${GRADES[grade(c)]}</p></header>
<dl>${QUESTIONS.map((q) => `<dt>${q.name}</dt><dd><b>${c.proof[q.key]}.</b> ${c.proof[`${q.key}Why`]}</dd>`).join('')}</dl><p class="s"><a href="/findings#scoring">How we score the evidence</a></p></div></section>
<section><h2>How it went</h2><div class="card pad fact"><dl><dt>Way in</dt><dd>${c.pattern.wayWhy}</dd><dt>Speed</dt><dd>${c.pattern.speed}.</dd><dt>What stopped it</dt><dd>${c.pattern.heldWhy}</dd>${c.pattern.refused ? `<dt>Did the AI refuse?</dt><dd>${c.pattern.refused}</dd>` : ''}</dl><p class="s"><a href="/findings">How this compares with the others</a></p></div></section>`;
