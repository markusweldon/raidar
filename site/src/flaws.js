/** Links each CVE to CVErdict, and says what its public record shows. */
import flaws from '../../data/flaws.json' with { type: 'json' };
import verdicts from '../../data/verdicts.json' with { type: 'json' };

/** @typedef {Record<string, any>} Json */

/** @type {Record<string, Json>} */
const known = verdicts.cves;
const day = (/** @type {string} */ iso, year = true) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', ...(year && { year: 'numeric' }), timeZone: 'UTC' });
const time = (/** @type {string} */ iso) => `${iso.slice(11, 16)} UTC on ${day(iso)}`;

export { flaws, verdicts };
/** CVErdict's page if it has one, else the official record, so a link never leads to an empty page. */
export const cveLink = (/** @type {string} */ id) => `<a class="cve" href="${known[id]?.page ? `https://cverdict.dev/cve/${id}` : `https://www.cve.org/CVERecord?id=${id}`}">${id}</a>`;
/** Turns every CVE number in some text into a link. Not for text that is already inside a link. */
export const linkCves = (/** @type {string} */ text) => text.replace(/CVE-\d{4}-\d{4,}/g, cveLink);
export const flawsOfProduct = (/** @type {string} */ name) => flaws.filter((f) => f.product === name);
export const flawsOfCampaign = (/** @type {string} */ id) => flaws.filter((f) => f.campaigns.includes(id));

/** @type {Record<string, string>} */
const TIER = { exploited: 'Exploited', likely: 'Likely next', watch: 'Watch', quiet: 'Quiet' };

/**
 * What CVErdict's record supports about one flaw, and no more than that.
 * @param {string} id @returns {{ tag: string, good: boolean, text: string }}
 */
export function caught(id) {
  const v = known[id];
  if (!v?.page) return { tag: 'No verdict', good: false, text: 'CVErdict has no page for this one yet, so this links to the official record.' };
  const listed = v.listed && day(v.listed);
  if (v.live?.outcome === 'earlier') return { tag: 'Caught before CISA', good: true, text: `CVErdict flagged it at ${time(v.live.at)}, ${v.live.lead} day${v.live.lead === 1 ? '' : 's'} before CISA listed it as exploited.` };
  if (v.live?.outcome === 'same_day') return { tag: 'Same day as CISA', good: true, text: `CVErdict flagged it at ${time(v.live.at)}. CISA listed it as exploited the same day. Its list gives no time, so we can’t say which came first.` };
  if (v.live) return { tag: 'After CISA', good: false, text: `CISA listed it on ${listed}, before CVErdict flagged it.` };
  if (v.hindsight === true) return { tag: 'Caught in a later test', good: true, text: `${v.listed < verdicts.since ? 'CVErdict wasn’t keeping its live record yet.' : 'This flaw is older than CVErdict’s live record, so it isn’t counted there.'} Tested later with only the evidence from before CISA’s listing on ${listed}, it flags it.` };
  if (v.hindsight === false) return { tag: 'Missed in a later test', good: false, text: `Tested later with only the evidence from before CISA’s listing on ${listed}, CVErdict doesn’t flag it.` };
  if (listed) return { tag: 'Before its live record', good: false, text: `CISA listed it on ${listed}, before CVErdict began its live record. CVErdict marks it “${TIER[v.tier]}”.` };
  return { tag: `Rated ${TIER[v.tier]}`, good: v.tier === 'exploited', text: `CISA hasn’t listed it. CVErdict marks it “${TIER[v.tier]}”.` };
}

export const flawCard = (/** @type {Json} */ f, seen = '') => { const c = caught(f.id); return `<article class="card row"><header><h3>${cveLink(f.id)}</h3><span class="tag ${c.good ? 'g' : 'm'}">${c.tag}</span></header><p class="s">${f.product} · ${f.status}${seen}</p><p>${c.text}</p></article>`; };
