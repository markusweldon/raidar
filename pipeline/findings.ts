/** The findings page: what the attacks have in common, counted from data/campaigns.json, and how each one was scored. */
import { attackUrl, type Json } from '../site/src/cards.ts';
import { badge, BASIS, grade, GRADES, HELD, QUESTIONS, WAYS } from '../site/src/proof.js';

const name = (c: Json) => `<a href="${attackUrl(c)}">${c.title}</a>`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
type Row = { label: string; note?: string; found: Json[]; why?: (c: Json) => string };

/** One line of a chart. It opens to show the attacks it counts, so nobody has to take the number on trust. */
const row = (all: number) => ({ label, note, found, why }: Row) => `<details class="count"><summary><span><b>${label}</b>${note ? `<small>${note}</small>` : ''}</span><span class="level" aria-hidden="true"><i style="width:${(found.length / all) * 100}%"></i></span><span class="n">${found.length}</span></summary><ul class="says">${found.map((c) => `<li>${name(c)}${why ? `. ${why(c)}` : ''}</li>`).join('')}</ul></details>`;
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
  return [
    [n.graded('Strong').length, 'have strong evidence', 'Direct proof of AI, and a second source for at least part of the attack.'],
    [n.way('New flaw').length, 'are known to have needed a brand new flaw', 'Most of the others used stolen logins, flaws that were already public, or something left open.'],
    [n.basis('Attacker’s own files').length, 'are known from the attacker’s own files', 'So we mostly see the careless ones.'],
  ].map(([figure, label, text]) => `<div class="card"><p class="stat"><b>${figure}</b> of ${n.all}</p><h3>${label}</h3><p class="s">${text}</p></div>`).join('');
}

export function findings(campaigns: Json[]): string {
  const n = numbers(campaigns), known = n.all - n.alone('Not known').length, tools = [...new Set(campaigns.flatMap((c) => [...c.pattern.tools, ...c.pattern.toolsUnsure]))] as string[];
  const artex = n.tool('ARTEX').length, maybe = n.unsure('ARTEX').length, why = (key: string) => (c: Json) => c.pattern[key];
  const section = (id: string, heading: string, lead: string, body: string) => `<section id="${id}"><h2>${heading}</h2><p class="lead">${lead}</p>${body}</section>`;
  return `<h1>What ${n.all} documented AI attacks have in common</h1><p class="sub">We went back to every original report, asked the same questions of each, and counted the answers. Open any line to see the attacks behind it.</p>
<div class="card pad fact"><h2>What this can’t tell you</h2><p>These are the attacks somebody caught and wrote about. Quiet attackers and victims who said nothing are missing, so don’t read “${n.way('Known flaw').length} of ${n.all}” as a share of all attacks. Where a report doesn’t say something, we count it as not stated.</p></div>
${section('grades', `${n.graded('Strong').length} of ${n.all} have strong evidence`, `Another ${n.graded('Solid').length} have direct proof of AI but rest on one source. In the other ${n.graded('Limited').length + n.graded('Weak').length}, the AI part is only indirect or claimed.`,
    `${chart(Object.entries(GRADES).map(([g, note]) => ({ label: g, note, found: n.graded(g), why: (c) => c.proof.aiWhy })), n.all)}<p class="s note"><a href="#scoring">How we score the evidence</a></p>`)}
${section('split', 'When we can tell, the AI usually did most of the work', `${n.alone('Mostly AI').length} of the ${known} reports that say how the work was split. The other ${n.all - known} don’t say, or can’t tell.`,
    chart(Object.entries(QUESTIONS[1]!.answers).map(([a, note]) => ({ label: a, note, found: n.alone(a), why: (c) => c.proof.aloneWhy })), n.all))}
${section('way-in', 'They mostly used old ways in', `Only ${n.way('New flaw').length} attacks are known to have started with a flaw nobody had a fix for. An attack that used several ways in appears on several lines.`,
    chart(most(Object.entries(WAYS).map(([w, note]) => ({ label: w, note, found: n.way(w), why: why('wayWhy') }))), n.all))}
${section('pace', 'Some took minutes, some took days', `${count(n.timed.length, 'report')} time the attack. Each one starts and stops the clock at a different point, so compare them loosely.`,
    `<ol class="card times">${n.timed.map((c) => `<li><b>${c.pattern.hours < 1 ? `${Math.round(c.pattern.hours * 60)} min` : `${Math.ceil(c.pattern.hours)} h`}</b><span>${c.pattern.speed}<small>${name(c)}</small></span></li>`).join('')}</ol>`)}
${section('defences', 'Ordinary defences still worked', `${count(new Set([...n.held('A check held'), ...n.held('Access cut off')]).size, 'report')} name something that stopped or slowed the attack. Most of the others don’t say what ended it.`,
    `${chart(Object.entries(HELD).map(([h, note]) => ({ label: h, note, found: n.held(h), why: why('heldWhy') })), n.all)}<p class="s note"><a href="/defences">See what would have stopped the rest</a></p>`)}
${section('refusals', 'The AI said no, and it wasn’t enough', `In ${count(n.refused.length, 'attack')} an AI refused part of the job. The attackers found a way to carry on each time.`,
    `<ul class="card pad says">${n.refused.map((c) => `<li>${name(c)}. ${c.pattern.refused}</li>`).join('')}</ul>`)}
${section('shared-tools', `ARTEX turns up in ${artex + maybe} of ${n.all}`, `It is a hacking tool that runs AI agents. In ${maybe} of those, the report isn’t certain it was ARTEX. These tools are shared, so using the same one doesn’t mean it was the same attacker.`,
    chart([...most(tools.map((t) => ({ label: t, found: [...n.tool(t), ...n.unsure(t)], why: (c: Json) => (n.unsure(t).includes(c) ? 'The report isn’t certain.' : '') })).filter((r) => r.found.length > 1)), { label: 'DeepSeek', note: 'An AI model, not a tool. Several of these attackers used more than one', found: n.model('DeepSeek') }], n.all))}
${section('basis', 'We mostly see the careless ones', `In ${n.basis('Attacker’s own files').length} of ${n.all}, the evidence came mainly from the attacker’s own files. Attackers who lock their servers are much harder to study, so they are probably underrepresented here.`,
    chart(most(Object.entries(BASIS).map(([b, note]) => ({ label: b, note, found: n.basis(b) }))), n.all))}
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
