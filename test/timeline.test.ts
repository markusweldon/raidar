import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadAll } from '../pipeline/validate.ts';
import { at, done, events, lost, schedule, span, turns } from '../site/src/timeline.ts';

const replays = loadAll()[2];

test('the show visits every step, in order, and lasts between 30 seconds and 2 minutes', () => {
  for (const r of replays) {
    const { parts, total } = schedule(r);
    assert.ok(total > 30 && total < 120, `${r.id}: ${total}`);
    let last = -Infinity;
    for (let s = 0; s <= total; s += 0.25) { const { time } = at(parts, s); assert.ok(time >= last, r.id); last = time; }
    parts.forEach((p, i) => assert.equal(at(parts, p.start + 0.01).step, i));
  }
});

test('totals at the end match the reports', () => {
  const end = Object.fromEntries(replays.map((r) => [r.id, lost(events(r), Date.parse(r.to))]));
  assert.deepEqual(end, { 'ai-agents-diary': 700, 'ai-said-no': 36, 'defence-suppliers': 138, 'five-hours-japan': 5, 'six-days-lenders': 0, 'us-government-servers': 81 });
});

test('an event starts at its first time and finishes at its last', () => {
  const e = events(replays.find((r) => r.id === 'us-government-servers')!).find((x) => x.group === 2 && x.lost)!;
  assert.equal(done(e, e.from - 1), 0);
  assert.equal(done(e, e.from), 1);
  assert.equal(done(e, e.to - 1), 53);
  assert.equal(done(e, e.to), 54);
  assert.equal(done(e, turns(e, 33) + 1), 34);
});

test('time spans read naturally', () => {
  assert.equal(span(60_000), '1 minute');
  assert.equal(span(3 * 36e5 + 5 * 6e4), '3 hours 5 minutes');
  assert.equal(span(4 * 864e5), '4 days');
});
