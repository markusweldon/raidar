import assert from 'node:assert/strict';
import { test } from 'node:test';
import { check, checkAlert, loadAll } from '../pipeline/validate.ts';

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
