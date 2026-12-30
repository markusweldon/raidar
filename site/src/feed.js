import { $, day } from './dom.js';

const URL_ = import.meta.env.VITE_FEED_URL ?? 'https://raw.githubusercontent.com/markusweldon/raidar/data/feed.json';
const SHOWN = 12;

const el = (tag, props, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };

function ago(iso) {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4));
  const [n, unit] = mins < 60 ? [mins, 'minute'] : mins < 2880 ? [Math.round(mins / 60), 'hour'] : [Math.round(mins / 1440), 'day'];
  return n ? `${n} ${unit}${n === 1 ? '' : 's'} ago` : 'just now';
}

/** Titles come from other sites, so they are only ever set as text, never as HTML. */
export async function feed() {
  try {
    const res = await fetch(URL_, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { items, sources, checkedAt } = await res.json();
    $('feed').replaceChildren(...items.filter((i) => i.url.startsWith('https://')).slice(0, SHOWN).map((i) =>
      el('li', {}, el('time', { dateTime: i.published, textContent: day(i.published, 'short') }), el('a', { href: i.url, rel: 'noopener', textContent: i.title }), el('span', { className: 's', textContent: i.source }))));
    const read = sources.filter((s) => s.ok).length;
    $('checked').textContent = `Last checked ${ago(checkedAt)}. ${read} of ${sources.length} publishers read.`;
  } catch {
    $('feed').hidden = true;
    $('checked').textContent = 'The latest reports couldn’t be loaded. Reload the page to try again.';
  }
}
