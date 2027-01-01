/** What would have stopped each attack, and the defences ranked by how many attacks they fit. */
import { attackUrl, type Json } from '../site/src/cards.ts';
import { DEFENCES, EFFECTS, REASONS } from '../site/src/stops.js';

const effect = (s: Json) => `<span class="tag ${s.effect === 'Keeps them out' ? 'g' : 'm'}">${s.effect}</span>`;
const reason = (s: Json) => `<b class="why${s.from === 'It worked here' ? ' ok' : ''}">${s.from}</b>`;
const times = (n: number) => `${n} attack${n === 1 ? '' : 's'}`;

/** Most attacks first, then the ones that would have closed the way in most often. */
export function ranked(campaigns: Json[]) {
  return Object.entries(DEFENCES).map(([id, d]) => {
    const fits = campaigns.flatMap((c) => c.stops.filter((s: Json) => s.defence === id).map((s: Json) => ({ c, s })));
    return { id, ...d, fits, out: fits.filter((f) => f.s.effect === 'Keeps them out').length, worked: fits.filter((f) => f.s.from === 'It worked here').length };
  }).sort((a, b) => b.fits.length - a.fits.length || b.out - a.out);
}
const TOP = 5; // The page and its share image say "five".
export function cover(campaigns: Json[]) {
  const top = ranked(campaigns).slice(0, TOP).map((d) => d.id), known = campaigns.filter((c) => c.stops.length);
  return { known: known.length, unknown: campaigns.filter((c) => !c.stops.length), fits: known.filter((c) => c.stops.some((s: Json) => top.includes(s.defence))).length, worked: known.filter((c) => c.stops.some((s: Json) => s.from === 'It worked here')).length };
}

/** The attacks we can judge, and what each defence would have done to them. Shared with the page's switches. */
export function board(campaigns: Json[]) {
  const attacks = campaigns.filter((c) => c.stops.length), list = ranked(campaigns);
  return { attacks, list, layers: list.map((d) => Object.fromEntries(d.fits.map(({ c, s }) => [attacks.indexOf(c), s.effect === 'Keeps them out' ? 'out' : 'less'])) as Record<string, 'out' | 'less'>) };
}

export function defences(campaigns: Json[]): string {
  const n = cover(campaigns), { attacks, list, layers } = board(campaigns);
  return `<h1>What would have stopped them?</h1><p class="sub">Every red line is a real AI attack. Switch on the defences you have and see how many of the ${n.known} would have been blocked or held back.</p>
<section id="layers"><div class="tally"><p class="giant" id="l-big"><span>0</span> <small>of ${n.known}</small></p><div><p id="l-say" role="status">Nothing is switched on yet, so they all get through.</p><p class="s" id="l-next"></p></div>
<div class="cta"><button class="btn primary" id="l-top">Switch on the first five</button><button class="btn" id="l-none" disabled>Clear</button></div></div>
<div class="stack"><canvas aria-hidden="true"></canvas>${list.map((d, i) => `<button class="switch" aria-pressed="false" data-fits='${JSON.stringify(layers[i])}'><i aria-hidden="true"></i><span>${d.name}</span><b>${d.fits.length}<span class="vh"> attacks</span></b></button>`).join('')}</div>
<p class="readout" id="l-read"><span>Each line is one attack. Point at one, or tap it, to see which.</span></p>
<ul class="legend"><li><i class="k-none"></i>Gets through <b id="l-none-n">${n.known}</b></li><li><i class="k-less"></i>Damage limited <b id="l-less-n">0</b></li><li><i class="k-out"></i>Kept out <b id="l-out-n">0</b></li></ul>
<details class="behind"><summary>List the attacks that still get through</summary><ul class="says" id="l-through">${attacks.map((c) => `<li><a href="${attackUrl(c)}">${c.title}</a></li>`).join('')}</ul></details>
<p class="s note">This is hindsight, and no defence is a guarantee. It shows what the reports and our reading say each one would have done, if it was set up properly. “Kept out” means it would have closed the way in for at least some of the targets.</p></section>
<div class="card pad fact"><h2>The basics cover most of it</h2><p>At least one of the first five fits ${n.fits} of the ${n.known} attacks where we can tell. None of them is new, and none needs AI. In ${n.worked} attacks, the report shows a defence that did stop or slow something.</p></div>
<section id="list"><h2>What to do first</h2><p class="lead">The same ${list.length} defences, starting with what comes up most. Open the attacks under each one to see why it’s there.</p>
<ol class="ranks">${list.map((d) => `<li class="card" id="do-${d.id}"><div class="top"><h3>${d.name}</h3><span class="s"><b>${d.fits.length}</b> of ${campaigns.length}</span></div><p>${d.what}</p><p><b>Do this first:</b> ${d.first}</p>
<details><summary>See the ${times(d.fits.length)}</summary><ul class="says">${d.fits.map(({ c, s }) => `<li><a href="${attackUrl(c)}">${c.title}</a>. ${s.why}<span class="marks">${effect(s)} ${reason(s)}</span></li>`).join('')}</ul></details></li>`).join('')}</ol></section>
<section id="how"><h2>How we worked it out</h2><p class="lead">It’s easy to be wise afterwards, so every answer says where it comes from.</p>
<div class="rules">${[['What it would have done', EFFECTS], ['Why we say so', REASONS]].map(([title, list]) => `<div class="card pad"><h3>${title}</h3><dl>${Object.entries(list as Record<string, string>).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`).join('')}</div>
<p class="s note">The order shows how often a defence comes up in these ${campaigns.length} attacks. It doesn’t show how well each one works, and attacks nobody reported are missing. No single defence is a guarantee.${n.unknown.length ? ` We left out ${n.unknown.map((c) => `<a href="${attackUrl(c)}">${c.title}</a>`).join(' and ')}, because the report doesn’t say enough.` : ''} <a href="https://github.com/markusweldon/raidar/issues">Tell us if we got one wrong</a>.</p></section>`;
}

/** The same answers on an attack's own page. */
export const stops = (c: Json) => `<section id="stops"><h2>What would have stopped this?</h2>${c.stopsNote ? `<p class="lead">${c.stopsNote}</p>` : ''}
${c.stops.map((s: Json) => `<article class="card row"><header><h3><a href="/defences#do-${s.defence}">${DEFENCES[s.defence]!.name}</a></h3>${effect(s)}</header><p>${s.why}</p><p>${reason(s)}</p></article>`).join('')}
<p class="s note"><a href="/defences">See which defences come up most</a></p></section>`;
