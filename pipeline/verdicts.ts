/**
 * Copies what CVErdict says about each flaw in data/flaws.json into data/verdicts.json, from its public data.
 * Run it after adding a flaw: npm run verdicts. Nothing in verdicts.json is written by hand.
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Json = Record<string, any>;
const API = 'https://cverdict.dev/data/v1/', file = (name: string) => new URL(`../data/${name}`, import.meta.url);

/** CVErdict splits its CVEs over 256 files: FNV-1a of the ID, modulo 256. See its docs/DATA.md. */
export const shard = (id: string) => ([...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) % 256).toString(16).padStart(2, '0');

async function get(path: string): Promise<Json> {
  const res = await fetch(API + path, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json() as Promise<Json>;
}

if (import.meta.main) {
  const flaws: Json[] = JSON.parse(readFileSync(file('flaws.json'), 'utf8')), receipts = await get('receipts.json');
  const all = await Promise.all(flaws.map(async ({ id }) => {
    const { items } = await get(`cve/${shard(id)}.json`);
    const cve = (Array.isArray(items) ? items : Object.values(items as Json)).find((c: Json) => c.id === id);
    const live = receipts.forward.items.find((i: Json) => i.id === id), past = receipts.backtest?.items.find((i: Json) => i.id === id);
    return [id, {
      page: Boolean(cve),
      ...(cve && { published: cve.published, tier: cve.score.tier, listed: cve.kev?.date_added ?? null }),
      ...(live && { live: { seen: live.first_seen, ...live.flags.cverdict } }),
      // "strict" uses only evidence that can be dated to before the listing.
      ...(past && { hindsight: past.strict.cverdict }),
    }];
  }));
  const volume = Object.fromEntries(receipts.forward.volume.map((v: Json) => [v.method, v.flagged / v.n]));
  writeFileSync(file('verdicts.json'), `${JSON.stringify({ checked: receipts.generated_at, since: receipts.forward.since, volume, cves: Object.fromEntries(all) }, null, 2)}\n`);
  console.log(`${all.length} flaws, ${all.filter(([, v]) => (v as Json).page).length} with a page on CVErdict.`);
}
