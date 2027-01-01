import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../stats.js';
import { evidence, orchardYears, detection, wholeOrchards } from '../evidence.js';
import { rows400, rows314 } from './load.js';

const by = Object.fromEntries(evidence(rows400, rows314).map((r) => [r.id, r]));

test('seeds pass, shape, width and weight fail', () => {
  assert.equal(by.seeds_auc.value.toFixed(2), '0.92'); assert.equal(by.seeds_auc.passes, true);
  assert.equal(by.shape_auc.value.toFixed(2), '0.61'); assert.equal(by.shape_auc.passes, false);
  assert.equal(by.width_auc.value.toFixed(2), '0.58'); assert.equal(by.width_auc.passes, false);
  assert.equal(by.weight_auc.value.toFixed(2), '0.56'); assert.equal(by.weight_auc.passes, false);
});
test('counts', () => {
  assert.equal(by.orchard_years.value, '58 of 58');
  assert.equal(by.countries.value, '16 of 19');
  assert.equal(by.harvest.value, '10 of 17'); assert.equal(by.harvest.passes, false);
  assert.equal(by.young_fruit.value, '14 of 15'); assert.equal(by.young_fruit.passes, true);
});
test('quick check fails', () => {
  assert.equal(by.quick_check.value.toFixed(2), '-0.33');
  assert.equal(by.quick_check.passes, false);
});
test('every row has a question and a pass mark', () => {
  for (const r of Object.values(by)) { assert.ok(r.question.length > 10); assert.ok(r.passMark.length > 0); }
});
test('detection', () => {
  const oys = orchardYears(rows400);
  assert.equal(oys.filter((o) => o.open.length >= 10 && o.hand.length >= 10).length, 60);
  const d10 = detection(oys, 10, makeRng(1)), d15 = detection(oys, 15, makeRng(1));
  const d5 = detection(oys, 5, makeRng(1));
  // Seeded, so these repeat exactly. They are the figures the page and README show.
  assert.deepEqual([d5, d10, d15].map((d) => Math.round(d.detect * 100)), [41, 71, 92]);
  assert.deepEqual([d5, d10, d15].map((d) => Math.round(d.falseAlarm * 100)), [4, 4, 4]);
  assert.deepEqual([d5, d10, d15].map((d) => d.orchards), [25, 25, 9]); // only 9 orchards have 15 apples per group
  assert.equal(d15.withReplacement, true);
});
test('the grower\u2019s own comparison, apple by apple, is weak', () => {
  assert.equal(by.open_auc.value.toFixed(2), '0.65'); assert.equal(by.open_auc.passes, false);
});
test('whole orchards', () => {
  assert.deepEqual(wholeOrchards(orchardYears(rows400)), { caught: 21, real: 25, falseAlarms: 0, noGap: 17 });
});
test('what the page says about the data', () => {
  assert.equal(new Set(rows314.map((r) => r.Study_ID)).size, 30);
  assert.equal(new Set(rows400.map((r) => r.Code)).size, 25);
});
