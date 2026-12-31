import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, checkFlaws, checkAlert, loadAll } from '../pipeline/validate.ts';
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
