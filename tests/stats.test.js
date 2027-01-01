import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, num, mean, auc, rankCorr, makeRng, permP } from '../stats.js';
import { rows400, rows314 } from './load.js';

test('auc', () => { assert.equal(auc([3, 4], [1, 2]), 1); assert.equal(auc([1, 2], [1, 2]), 0.5); });
test('rankCorr', () => {
  assert.equal(rankCorr([1, 2, 3], [3, 2, 1]), -1);
  assert.equal(rankCorr([1, 1, 2, 3], [1, 1, 2, 3]), 1); // ties get the average rank
});
test('num', () => { assert.equal(num('NA'), null); assert.equal(num(''), null); assert.equal(num('4'), 4); assert.equal(num(undefined), null); });
test('mean', () => { assert.equal(mean([1, 2, 3]), 2); });
test('parseCsv', () => { assert.deepEqual(parseCsv('\uFEFFa,b \n"x,y",2\n'), [{ a: 'x,y', b: '2' }]); });
test('permP repeats and separates', () => {
  const p = permP([0, 0, 1, 0, 1], [6, 7, 5, 8, 6], 500, makeRng(1));
  assert.ok(p < 0.02);
  assert.equal(p, permP([0, 0, 1, 0, 1], [6, 7, 5, 8, 6], 500, makeRng(1)));
  assert.ok(permP([3, 4, 5, 4], [4, 3, 5, 4], 500, makeRng(1)) > 0.3);
});
test('data loads', () => {
  assert.equal(rows400.length, 2812);
  assert.equal(rows314.length, 6221);
  assert.ok('Year' in rows314[0]); // header has a trailing space in the file
});
