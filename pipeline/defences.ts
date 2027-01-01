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

export function defences(campaigns: Json[]): string {
  const n = cover(campaigns);
  return `<h1>What would have stopped them?</h1><p class="sub">We went through ${campaigns.length} documented AI attacks and asked what would have kept the attackers out, or limited the damage. This is the list, starting with what comes up most.</p>
<div class="card pad fact"><h2>The basics cover most of it</h2><p>At least one of the first five fits ${n.fits} of the ${n.known} attacks where we can tell. None of them is new, and none needs AI. In ${n.worked} attacks, the report shows a defence that did stop or slow something.</p></div>
<section id="list"><h2>Start at the top</h2><p class="lead">Open the attacks under each one to see what it would have done, and why we say so.</p>
<ol class="ranks">${ranked(campaigns).map((d) => `<li class="card" id="do-${d.id}"><div class="top"><h3>${d.name}</h3><span class="s"><b>${d.fits.length}</b> of ${campaigns.length}</span></div><span class="level unit" style="--n:${campaigns.length}" aria-hidden="true"><i style="width:${(d.fits.length / campaigns.length) * 100}%"></i></span><p>${d.what}</p><p><b>Do this first:</b> ${d.first}</p>
<details><summary>See the ${times(d.fits.length)}</summary><ul class="says">${d.fits.map(({ c, s }) => `<li><a href="${attackUrl(c)}">${c.title}</a>. ${s.why}<span class="marks">${effect(s)} ${reason(s)}</span></li>`).join('')}</ul></details></li>`).join('')}</ol></section>
<section id="how"><h2>How we worked it out</h2><p class="lead">It’s easy to be wise afterwards, so every answer says where it comes from.</p>
<div class="rules">${[['What it would have done', EFFECTS], ['Why we say so', REASONS]].map(([title, list]) => `<div class="card pad"><h3>${title}</h3><dl>${Object.entries(list as Record<string, string>).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`).join('')}</div>
<p class="s note">The order shows how often a defence comes up in these ${campaigns.length} attacks. It doesn’t show how well each one works, and attacks nobody reported are missing. No single defence is a guarantee.${n.unknown.length ? ` We left out ${n.unknown.map((c) => `<a href="${attackUrl(c)}">${c.title}</a>`).join(' and ')}, because the report doesn’t say enough.` : ''} <a href="https://github.com/markusweldon/raidar/issues">Tell us if we got one wrong</a>.</p></section>`;
}

/** The same answers on an attack's own page. */
export const stops = (c: Json) => `<section id="stops"><h2>What would have stopped this?</h2>${c.stopsNote ? `<p class="lead">${c.stopsNote}</p>` : ''}
${c.stops.map((s: Json) => `<article class="card row"><header><h3><a href="/defences#do-${s.defence}">${DEFENCES[s.defence]!.name}</a></h3>${effect(s)}</header><p>${s.why}</p><p>${reason(s)}</p></article>`).join('')}
<p class="s note"><a href="/defences">See which defences come up most</a></p></section>`;
