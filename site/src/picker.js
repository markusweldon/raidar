import { campaignCard, slug, softwareUrl } from './cards.ts';
import { $ } from './dom.js';
import { cveLink, flawsOfProduct } from './flaws.js';

const SHOWN = 16, KEY = 'raidar-picks', EXTRA = 'raidar-watch', TAG = { Impersonated: 'w', Tried: 'm' };

function read(key) {
  try {
    const list = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(list)) return list.filter((n) => typeof n === 'string');
  } catch { /* private mode, or something else's data */ }
  return null;
}
const save = (key, set) => { try { localStorage.setItem(key, JSON.stringify([...set])); } catch { /* not saved, still works */ } };
/** A typed name, reduced to letters, numbers and spaces, so it is safe to show and to put in a link. */
const tidy = (s) => slug(s.slice(0, 40)).replaceAll('-', ' ');

export function picker(products, campaigns, replays) {
  const known = (n) => products.some((p) => p.name === n);
  // "Get alerts for Jenkins" on a software page leads here.
  const asked = products.find((p) => slug(p.name) === new URLSearchParams(location.search).get('watch'));
  const picks = new Set((read(KEY) ?? []).filter(known)), extra = new Set((read(EXTRA) ?? []).map(tidy).filter((n) => n.length > 1));
  // Something watched by name may have become a product here since.
  for (const n of extra) { const p = products.find((x) => [x.name, ...(x.names ?? [])].some((y) => ` ${tidy(y)} `.includes(` ${n} `))); if (p) { extra.delete(n); picks.add(p.name); } }
  let every = false;
  const title = (id) => campaigns.find((c) => c.id === id).title;
  if (asked) { picks.add(asked.name); save(KEY, picks); history.replaceState(null, '', location.pathname + location.hash); }

  const chip = (name, on, kind) => `<button data-${kind}="${name}" aria-pressed="${on}">${name}</button>`;
  function draw() {
    const typed = $('q').value.trim(), q = typed.toLowerCase(), name = tidy(typed);
    const found = products.filter((p) => !q || [p.name, ...p.searchTerms].join(' ').toLowerCase().includes(q));
    const mine = products.filter((p) => picks.has(p.name)), involved = new Set(mine.flatMap((p) => p.campaigns));

    // Fifty at once is a wall of buttons, so the rest wait behind one.
    const shown = q || every ? found : found.filter((p, i) => i < SHOWN || picks.has(p.name));
    $('chips').innerHTML = shown.map((p) => chip(p.name, picks.has(p.name), 'name')).join('') + [...extra].map((n) => chip(n, true, 'extra')).join('') + (shown.length < found.length ? `<button data-every="1">Show all ${products.length}</button>` : '');
    // Missing from the list never means safe, and the page has to say so.
    const none = q && !found.length && !extra.has(name) ? `<article><h3>No campaign here names that</h3><p>That doesn’t mean you’re safe. It means none of the reports we’ve covered so far mention it.</p>${name.length > 1 ? `<p><button class="btn" id="add">Watch “${name}”</button></p>` : ''}</article>` : '';
    const cards = mine.map((p) => `<article><header><h3><a href="${softwareUrl(p)}">${p.name}</a></h3><span class="tag ${TAG[p.status] ?? ''}">${p.status}</span></header><p><b>Do this first:</b> ${p.action}</p><p class="s">Seen in: ${p.campaigns.map(title).join(', ')}${flawsOfProduct(p.name).map((f) => ` · ${cveLink(f.id)}`).join('')}</p></article>`).join('')
      + [...extra].map((n) => `<article><header><h3>${n}</h3><span class="tag m">Watching</span></header><p>No campaign here names it yet. Your alert link will tell you when a new report has it in the title.</p></article>`).join('');
    $('hits').innerHTML = none + (cards || '<article><h3>Nothing picked yet</h3><p>Choose the software you run to see which campaigns involve it and what to do first.</p></article>');
    if ($('add')) $('add').onclick = () => { extra.add(name); save(EXTRA, extra); $('q').value = ''; draw(); $('q').focus(); };

    const all = [...mine.map((p) => p.name), ...extra];
    $('watching').textContent = all.length ? `Your link covers ${all.join(', ')}.` : 'Pick your software above to make your link.';
    $('link').value = all.length ? `${location.origin}/alerts?for=${all.map(slug).sort().join(',')}` : '';
    $('link').hidden = !all.length;
    $('copy').disabled = $('slack').disabled = !all.length;

    $('camps').innerHTML = [...campaigns].sort((a, b) => involved.has(b.id) - involved.has(a.id)).map((c) => campaignCard(c, replays, involved.has(c.id))).join('');
  }

  const copy = (id, text) => async () => {
    const button = $(id), label = button.textContent;
    try { await navigator.clipboard.writeText(text()); button.textContent = 'Copied'; } catch { button.textContent = 'Select the link and copy it'; $('link').select(); }
    setTimeout(() => { button.textContent = label; }, 2000);
  };
  $('copy').onclick = copy('copy', () => $('link').value);
  $('slack').onclick = copy('slack', () => `/feed subscribe ${$('link').value}`);
  $('link').onfocus = () => $('link').select();
  $('q').oninput = draw;
  $('chips').onclick = (e) => {
    const { name, extra: other, every: more } = e.target.closest('button')?.dataset ?? {};
    if (more) { every = true; draw(); $('chips').children[SHOWN]?.focus(); return; }
    if (other) { extra.delete(other); save(EXTRA, extra); draw(); $('q').focus(); return; }
    if (!name) return;
    if (!picks.delete(name)) picks.add(name);
    save(KEY, picks);
    draw();
    [...$('chips').children].find((b) => b.dataset.name === name)?.focus();
  };
  draw();
  if (asked) $('alerts').scrollIntoView();
}
