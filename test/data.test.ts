import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, checkFlaws, checkAlert, loadAll } from '../pipeline/validate.ts';
import { cover, ranked } from '../pipeline/defences.ts';
import { numbers } from '../pipeline/findings.ts';
import { grade, GRADES } from '../site/src/proof.js';
import { caught, cveLink, flaws, verdicts } from '../site/src/flaws.js';

test('the reviewed data is valid', () => assert.deepEqual(check(...loadAll()), []));

test('a campaign without a source is refused', () => {
  const [campaigns, products, replays] = structuredClone(loadAll());
  delete campaigns[0]!.source;
  assert.match(check(campaigns, products, replays).join(), /needs a source/);
});

test('markup is refused', () => {
  const [campaigns, products, replays] = structuredClone(loadAll());
  campaigns[0]!.title = '<b>hi</b>';
  assert.match(check(campaigns, products, replays).join(), /contains < or >/);
});

test('evidence out of order is refused', () => {
  const [campaigns, products, replays] = structuredClone(loadAll());
  replays[0]!.evidence.items.reverse();
  assert.match(check(campaigns, products, replays).join(), /out of order/);
});

test('an alert must end within a month', () => {
  const now = new Date('2026-12-30T00:00:00Z'), alert = { text: 'Update now', url: 'https://example.com/' };
  assert.deepEqual(checkAlert({ ...alert, until: '2027-01-12T00:00:00Z' }, now), []);
  assert.equal(checkAlert({ ...alert, until: '2027-06-01T00:00:00Z' }, now).length, 1);
  assert.equal(checkAlert(alert, now).length, 1);
});

test('a CVE only links to CVErdict when CVErdict has a page for it', () => {
  for (const f of flaws) assert.equal(cveLink(f.id).includes('cverdict.dev'), (verdicts.cves as Record<string, { page: boolean }>)[f.id]!.page, f.id);
  assert.ok(!cveLink('CVE-2099-0001').includes('cverdict.dev'));
});

test('a later test is never described as a live catch', () => {
  for (const [id, v] of Object.entries(verdicts.cves as Record<string, { live?: object; hindsight?: boolean }>)) {
    if (!v.live) assert.doesNotMatch(caught(id).text, /CVErdict flagged it/, id);
    if (!v.live && v.hindsight) assert.match(caught(id).tag, /later test/, id);
  }
});

test('a flaw without a CVErdict record is caught', () => {
  const [campaigns, products] = loadAll();
  assert.deepEqual(checkFlaws(flaws, verdicts, campaigns, products), []);
  assert.match(checkFlaws(flaws, { cves: {} }, campaigns, products).join(), /no CVErdict record/);
});

test('an evidence grade never beats the answers behind it', () => {
  const as = (ai: string, others: string) => grade({ proof: { ai, others } });
  assert.deepEqual([as('Direct', 'Yes'), as('Direct', 'Partly'), as('Direct', 'No')], ['Strong', 'Strong', 'Solid']);
  assert.deepEqual([as('Indirect', 'Yes'), as('Claimed', 'Yes')], ['Limited', 'Weak']);
});

test('an attack without a scored answer, or with a made-up one, is refused', () => {
  const [campaigns, products, replays] = structuredClone(loadAll());
  delete campaigns[0]!.proof;
  campaigns[1]!.pattern.ways = ['Magic'];
  const errors = check(campaigns, products, replays).join();
  assert.match(errors, /campaign us: unknown answer/);
  assert.match(errors, /campaign pg: unknown way in/);
});

test('every attack is counted once by grade, by who did the work and by source', () => {
  const [campaigns] = loadAll(), n = numbers(campaigns), total = (key: string, group: 'alone' | 'basis') => [...new Set(campaigns.map((c) => c[key][group]))].reduce((sum, v) => sum + n[group](v).length, 0);
  assert.equal(Object.keys(GRADES).reduce((sum, g) => sum + n.graded(g).length, 0), n.all);
  assert.deepEqual([total('proof', 'alone'), total('pattern', 'basis')], [n.all, n.all]);
});

test('what would have stopped an attack is chosen from the list, or explained', () => {
  const [campaigns, products, replays] = structuredClone(loadAll());
  campaigns[0]!.stops[0].defence = 'magic';
  campaigns[1]!.stops = [];
  campaigns[3]!.stops.push(campaigns[3]!.stops[0]);
  const errors = check(campaigns, products, replays).join();
  assert.match(errors, /campaign us: unknown answer under "stops": magic/);
  assert.match(errors, /campaign pg: say what would have stopped it/);
  assert.match(errors, /campaign rw: the same defence is listed twice/);
});

test('the ranking counts every answer once, most common first', () => {
  const [campaigns] = loadAll(), list = ranked(campaigns), sizes = list.map((d) => d.fits.length);
  assert.equal(sizes.reduce((a, b) => a + b, 0), campaigns.reduce((n, c) => n + c.stops.length, 0));
  assert.deepEqual(sizes, sizes.toSorted((a, b) => b - a));
  assert.equal(cover(campaigns).known + cover(campaigns).unknown.length, campaigns.length);
});
