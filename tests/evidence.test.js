import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../stats.js';
import { evidence, orchardYears, detection } from '../evidence.js';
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
  assert.ok(by.quick_check.value > -0.5 && by.quick_check.value < -0.15, String(by.quick_check.value));
  assert.equal(by.quick_check.passes, false);
});
test('every row has a question and a pass mark', () => {
  for (const r of Object.values(by)) { assert.ok(r.question.length > 10); assert.ok(r.passMark.length > 0); }
});
test('detection', () => {
  const oys = orchardYears(rows400);
  assert.equal(oys.filter((o) => o.open.length >= 10 && o.hand.length >= 10).length, 60);
  const d10 = detection(oys, 10, makeRng(1)), d15 = detection(oys, 15, makeRng(1));
  assert.ok(Math.abs(d10.detect - 0.71) <= 0.08, 'n=10 detect ' + d10.detect);
  assert.ok(Math.abs(d15.detect - 0.86) <= 0.08, 'n=15 detect ' + d15.detect);
  assert.ok(d15.falseAlarm <= 0.10, 'n=15 false alarm ' + d15.falseAlarm);
  assert.equal(d15.withReplacement, true);
});
