// The tests behind every claim on the page, computed from the two open Reading datasets.
// Pass marks were written down before the results were seen (docs/test-rules.txt).
import { num, mean, auc, rankCorr, permP, shuffle } from './stats.js';
import { verdict } from './verdict.js';

const BAGGED = 'Excluded', OPEN = 'Open', HAND = 'Supplementary';

function values(rows, branch, column) {
  return rows.filter((r) => r.Branch === branch).map((r) => num(r[column])).filter((v) => v !== null);
}

function groupBy(rows, key) {
  const groups = new Map();
  for (const r of rows) {
    const k = key(r);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return groups;
}

// Seed counts per orchard and year, split by what was done to the flower.
export function orchardYears(rows400) {
  return [...groupBy(rows400, (r) => r.Code + '|' + r.Year)].map(([k, rows]) => ({
    code: k.split('|')[0],
    year: k.split('|')[1],
    open: values(rows, OPEN, 'No_Seeds'),
    hand: values(rows, HAND, 'No_Seeds'),
    bagged: values(rows, BAGGED, 'No_Seeds'),
  }));
}

// Orchard-years with enough apples in both compared groups to be used in tests and the replay.
export const usable = (oys) => oys.filter((o) => o.open.length >= 10 && o.hand.length >= 10);

// In how many studies of Reading 314 is the open mean below the hand-pollinated mean?
function studiesOpenBelowHand(rows314, column) {
  let below = 0, total = 0;
  for (const rows of groupBy(rows314, (r) => r.Study_ID).values()) {
    const pick = (t) => rows.filter((r) => r.Pollination_treatment.trim() === t)
      .map((r) => num(r[column])).filter((v) => v !== null);
    const open = pick(OPEN), hand = pick(HAND);
    if (!open.length || !hand.length) continue;
    total++;
    if (mean(open) < mean(hand)) below++;
  }
  return { below, total };
}

export function evidence(rows400, rows314) {
  const aucRow = (id, question, column, lowerIsBetter, against = BAGGED) => {
    const hand = values(rows400, HAND, column), bagged = values(rows400, against, column);
    const value = lowerIsBetter ? auc(bagged, hand) : auc(hand, bagged);
    return { id, question, passMark: 'AUC of 0.70 or more', value, passes: value >= 0.7 };
  };

  // Orchard-years where bagged apples have fewer seeds than hand-pollinated ones.
  let fewer = 0, compared = 0;
  for (const rows of groupBy(rows400, (r) => r.Code + '|' + r.Year).values()) {
    const graded = rows.filter((r) => num(r.Shape) !== null);
    if (graded.filter((r) => r.Branch === BAGGED).length < 5) continue;
    if (graded.filter((r) => r.Branch === HAND).length < 5) continue;
    compared++;
    if (mean(values(graded, BAGGED, 'No_Seeds')) < mean(values(graded, HAND, 'No_Seeds'))) fewer++;
  }

  const oys = usable(orchardYears(rows400));
  const quick = rankCorr(oys.map((o) => mean(o.open)), oys.map((o) => mean(o.hand) - mean(o.open)));
  const seeds = studiesOpenBelowHand(rows314, 'Seed.set.mean');
  const harvest = studiesOpenBelowHand(rows314, 'Final.fruit.set.mean');
  const young = studiesOpenBelowHand(rows314, 'Early.fruit.set.mean');
  const share = (s) => `${s.below} of ${s.total}`;

  return [
    aucRow('seeds_auc', 'Does seed count tell unpollinated apples from hand-pollinated ones?', 'No_Seeds', false),
    aucRow('open_auc', 'Does one apple\u2019s seed count tell an untouched apple from a hand-pollinated one?', 'No_Seeds', false, OPEN),
    aucRow('shape_auc', 'Does the shape grade?', 'Shape', true),
    aucRow('width_auc', 'Does width?', 'Max_Width', false),
    aucRow('weight_auc', 'Does weight?', 'Weight_g', false),
    { id: 'orchard_years', question: 'In how many orchards and years do unpollinated apples have fewer seeds?',
      passMark: 'none set', value: `${fewer} of ${compared}`, passes: null },
    { id: 'countries', question: 'In how many studies do untouched apples have fewer seeds than hand-pollinated ones?',
      passMark: 'none set', value: share(seeds), passes: null },
    { id: 'quick_check', question: 'Can an orchard\u2019s own seed count show a shortage, with no hand-pollinated apples to compare?',
      passMark: 'rank correlation of \u22120.5 or stronger', value: quick, passes: quick <= -0.5 },
    { id: 'harvest', question: 'Are there fewer apples at harvest when flowers are left to insects?',
      passMark: 'true in 70% of studies', value: share(harvest), passes: harvest.below / harvest.total >= 0.7 },
    { id: 'young_fruit', question: 'Are there fewer young fruit when flowers are left to insects?',
      passMark: 'true in 70% of studies', value: share(young), passes: young.below / young.total >= 0.7 },
  ];
}

function sample(xs, n, rng, replace) {
  if (replace) return Array.from({ length: n }, () => xs[Math.floor(rng() * xs.length)]);
  return shuffle([...xs], rng).slice(0, n);
}

// How often the check catches a real gap, and how often it raises a false alarm,
// when a grower cuts n apples per group. Resamples real orchards.
export function detection(oys, n, rng, draws = 12, shuffles = 300) {
  const pool = usable(oys);
  const real = pool.filter((o) => mean(o.hand) - mean(o.open) >= 1.5);
  let detected = 0, trials = 0, alarms = 0, alarmTrials = 0, withReplacement = false;
  for (let d = 0; d < draws; d++) {
    for (const o of real) {
      if (o.open.length < n || o.hand.length < n) continue;
      trials++;
      if (permP(sample(o.open, n, rng), sample(o.hand, n, rng), shuffles, rng) < 0.05) detected++;
    }
    // False alarm: both groups come from the same orchard's hand-pollinated apples.
    for (const o of pool) {
      const replace = o.hand.length < 2 * n;
      if (replace) withReplacement = true;
      const both = sample(o.hand, 2 * n, rng, replace);
      alarmTrials++;
      if (permP(both.slice(0, n), both.slice(n), shuffles, rng) < 0.05) alarms++;
    }
  }
  const orchards = real.filter((o) => o.open.length >= n && o.hand.length >= n).length;
  return { detect: detected / trials, falseAlarm: alarms / alarmTrials, trials, orchards, withReplacement };
}

// The verdict run on every apple of each real orchard and year:
// how many real gaps (1.5 seeds or more) it calls short, and how many
// orchards with almost no gap (under half a seed) it wrongly calls short.
export function wholeOrchards(oys) {
  const out = { caught: 0, real: 0, falseAlarms: 0, noGap: 0 };
  for (const o of usable(oys)) {
    const gap = mean(o.hand) - mean(o.open), short = verdict(o.open, o.hand).kind === 'short';
    if (gap >= 1.5) { out.real++; if (short) out.caught++; }
    if (gap < 0.5) { out.noGap++; if (short) out.falseAlarms++; }
  }
  return out;
}
