import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng, mean } from '../stats.js';
import { orchardYears, usable } from '../evidence.js';
import { verdict, validSeedCount, cleanCounts } from '../verdict.js';
import { rows400 } from './load.js';

test('short', () => {
  const v = verdict([1, 2, 1, 3, 2, 1, 2, 3, 1, 2], [5, 6, 4, 7, 5, 6, 5, 4, 6, 5], makeRng(1));
  assert.equal(v.kind, 'short'); assert.equal(v.missingPct, 66);
});
test('none needs 15 each', () => {
  const same = [4, 5, 3, 6, 4, 5, 4, 5, 3, 6, 4, 5, 4, 5, 4];
  assert.equal(verdict(same, same, makeRng(1)).kind, 'none');
  const few = verdict(same.slice(0, 10), same.slice(0, 10), makeRng(1));
  assert.equal(few.kind, 'unsure'); assert.equal(few.moreNeeded, 5);
});
test('empty, single and zero groups', () => {
  for (const [o, h] of [[[], []], [[3], [4]], [[1, 2, 1, 2, 1], [0, 0, 0, 0, 0]]]) {
    const v = verdict(o, h, makeRng(1));
    assert.equal(v.kind, 'unsure'); assert.ok(Number.isFinite(v.missingPct)); assert.equal(v.p, null);
  }
});
test('open above hand shows 0% missing', () => {
  assert.equal(verdict([6, 7, 6, 7, 6], [3, 4, 3, 4, 3], makeRng(1)).missingPct, 0);
});
test('same counts give the same answer without a generator passed in', () => {
  const a = verdict([3, 4, 2, 5, 3, 4], [4, 5, 4, 6, 3, 5]), b = verdict([3, 4, 2, 5, 3, 4], [4, 5, 4, 6, 3, 5]);
  assert.equal(a.p, b.p);
});
test('validSeedCount', () => {
  for (const bad of ['', '-1', '2.5', '21', 'abc', '1e1', ' ']) assert.equal(validSeedCount(bad), null, bad);
  assert.equal(validSeedCount(' 7 '), 7); assert.equal(validSeedCount('0'), 0); assert.equal(validSeedCount('20'), 20);
});
test('real orchards: error rates', () => {
  let bigShort = 0, big = 0, smallShort = 0, small = 0;
  for (const o of usable(orchardYears(rows400))) {
    const gap = mean(o.hand) - mean(o.open), kind = verdict(o.open, o.hand, makeRng(1)).kind;
    if (gap >= 1.5) { big++; if (kind === 'short') bigShort++; }
    if (gap < 0.5) { small++; if (kind === 'short') smallShort++; }
  }
  assert.deepEqual([bigShort, big, smallShort, small], [21, 25, 0, 17]);
});
test('cleanCounts turns stored values into numbers and drops bad ones', () => {
  assert.deepEqual(cleanCounts(['7', 8, '7', 21, -1, 2.5, 'x', null]), [7, 8, 7]);
  assert.deepEqual(cleanCounts('oops'), []); assert.deepEqual(cleanCounts(undefined), []);
  assert.equal(verdict(cleanCounts(['7', '8', '7', '8', '7']), [9, 9, 9, 9, 8]).meanOpen, 7.4);
});
test('p is never exactly zero', () => { assert.ok(verdict([0, 0, 0, 0, 0, 0], [9, 9, 9, 9, 9, 9]).p > 0); });
test('the worked example on the page is a real orchard', () => {
  // The Compare screen shows the first 15 apples per group of orchard B3F, 2017.
  const o = orchardYears(rows400).find((x) => x.code === 'B3F' && String(x.year) === '2017');
  const v = verdict(o.open.slice(0, 15), o.hand.slice(0, 15));
  assert.deepEqual([v.kind, v.meanOpen.toFixed(1), v.meanHand.toFixed(1), v.missingPct], ['short', '3.7', '6.0', 39]);
});
