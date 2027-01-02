import { inject } from '@vercel/analytics';
import alert from '../../data/alert.json';
import campaigns from '../../data/campaigns.json';
import products from '../../data/products.json';
import diary from '../../data/replays/ai-agents-diary.json';
import refused from '../../data/replays/ai-said-no.json';
import suppliers from '../../data/replays/defence-suppliers.json';
import japan from '../../data/replays/five-hours-japan.json';
import quiet from '../../data/replays/fourteen-quiet-days.json';
import shops from '../../data/replays/online-shops.json';
import papercut from '../../data/replays/papercut-mass-break-in.json';
import update from '../../data/replays/poisoned-update.json';
import lenders from '../../data/replays/six-days-lenders.json';
import held from '../../data/replays/the-one-that-held.json';
import government from '../../data/replays/us-government-servers.json';
import { $ } from './dom.js';
import { feed } from './feed.js';
import { motion } from './motion.js';
import { picker } from './picker.js';
import { radar } from './radar.js';
import { replays } from './replay.js';
import { sharing } from './share.js';

// Vercel Web Analytics: page views without cookies, served from this site's own address.
if (import.meta.env.PROD) inject({ framework: 'vite' });
// An alert has an end date, so an old one can never keep saying NOW.
if ($('alert') && Date.now() < Date.parse(alert.until)) {
  $('alert').href = alert.url;
  $('alert').lastChild.textContent = `${alert.text} →`;
  $('alert').hidden = false;
}
// Choosing a section on a phone closes the menu. Escape or a tap outside does too, without scripts.
for (const a of $('sections').querySelectorAll('a')) if (!a.hash && a.href === location.origin + location.pathname) a.setAttribute('aria-current', 'page');
$('sections').onclick = (e) => { if (e.target.closest('a')) $('sections').hidePopover?.(); };
// The findings charts name the attack under the pointer. Tapping one opens it either way.
if (document.querySelector('.scene3')) import('./stages.js').then((m) => m.stages(document.querySelectorAll('.scene3')));
const all = [government, papercut, update, held, diary, quiet, shops, refused, japan, suppliers, lenders];
if ($('layers')) {
  // A click can come before the switches are ready. Keep it, and do it once they are.
  let early = null;
  const keep = (e) => { early = e.target.closest('button') ?? early; };
  $('layers').addEventListener('click', keep);
  import('./layers.js').then((l) => { $('layers').removeEventListener('click', keep); l.layers($('layers')); early?.click(); });
}
if ($('shot')) import('./teaser.js').then((t) => t.scenery($('shot'), all.find((r) => r.id === $('shot').dataset.id)));
// pipeline/pages.ts writes the other pages. A replay page has the player with just its own replay.
const only = $('stage')?.dataset.only;
if ($('stage')) replays(all.find((r) => r.id === only));
if ($('relive')) {
  const r = all.find((x) => x.id === $('relive').dataset.id);
  import('./relive.js').then((m) => m.relive(r, campaigns.find((c) => c.id === r.campaign), all));
}
if ($('live')) import('./teaser.js').then((t) => t.teaser($('live'), government));
if ($('field')) {
  picker(products, campaigns, all);
  // Everything the beam reveals is a real time and file name from JPCERT/CC's evidence list.
  radar(campaigns, japan.evidence.items.map((e) => `${e.label} ${e.what.split(',')[0]}`));
  feed();
  $('later').onclick = () => { $('feed').classList.remove('few'); $('later').hidden = true; };
  // Shortened only once scripts run, so everything is there without them.
  $('camps').classList.add('few');
  $('all').hidden = false;
  $('all').onclick = () => { $('camps').classList.remove('few'); $('all').hidden = true; };
}
sharing();
motion();
if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
