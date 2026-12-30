import { $ } from './dom.js';

const KEY = 'raidar-picks', TAG = { Impersonated: 'w', Tried: 'm' };

function saved(products) {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(list)) return new Set(list.filter((n) => products.some((p) => p.name === n)));
  } catch { /* private mode, or something else's data */ }
  return new Set(['Microsoft IIS']);
}

export function picker(products, campaigns, replayed) {
  const picks = saved(products), title = (id) => campaigns.find((c) => c.id === id).title;

  function draw() {
    const q = $('q').value.trim().toLowerCase();
    const found = products.filter((p) => !q || [p.name, ...p.searchTerms].join(' ').toLowerCase().includes(q));
    const mine = products.filter((p) => picks.has(p.name)), involved = new Set(mine.flatMap((p) => p.campaigns));

    $('chips').innerHTML = found.map((p) => `<button data-name="${p.name}" aria-pressed="${picks.has(p.name)}">${p.name}</button>`).join('');
    // Missing from the list never means safe, and the page has to say so.
    const none = q && !found.length ? '<article><h3>No campaign here names that</h3><p>That doesn’t mean you’re safe. It means none of the reports we’ve covered so far mention it.</p></article>' : '';
    const cards = mine.map((p) => `<article><header><h3>${p.name}</h3><span class="tag ${TAG[p.status] ?? ''}">${p.status}</span></header><p><b>Do this first:</b> ${p.action}</p><p class="s">Seen in: ${p.campaigns.map(title).join(', ')}${p.cve ? ` · <a href="https://cverdict.dev/cve/${p.cve}">${p.cve}</a>` : ''}</p></article>`).join('');
    $('hits').innerHTML = none + (cards || '<article><h3>Nothing picked yet</h3><p>Choose the software you run to see which campaigns involve it and what to do first.</p></article>');

    $('camps').innerHTML = [...campaigns].sort((a, b) => involved.has(b.id) - involved.has(a.id)).map((c) => {
      const me = involved.has(c.id);
      return `<article id="c-${c.id}" class="camp${me ? ' me' : ''}"><div class="top"><div class="big">${c.figure}</div><span class="s">${c.figureLabel}</span>${me ? '<span class="tag">Involves your software</span>' : ''}</div><div><h3>${c.title}</h3><p>${c.summary}</p></div><dl><dt>When</dt><dd>${c.when}</dd><dt>AI tool</dt><dd>${c.aiTool}</dd><dt>Evidence</dt><dd>${c.evidence}, <a href="${c.source.url}">${c.source.name}</a></dd><dt>Still unknown</dt><dd>${c.unknown}</dd></dl>${replayed.has(c.id) ? `<a class="watch" href="#stage" data-watch="${c.id}">Watch the replay</a>` : ''}</article>`;
    }).join('');
  }

  $('q').oninput = draw;
  $('chips').onclick = (e) => {
    const name = e.target.closest('button')?.dataset.name;
    if (!name) return;
    if (!picks.delete(name)) picks.add(name);
    try { localStorage.setItem(KEY, JSON.stringify([...picks])); } catch { /* not saved, still works */ }
    draw();
    [...$('chips').children].find((b) => b.dataset.name === name)?.focus();
  };
  draw();
}
