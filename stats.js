// Small statistics helpers shared by the page and the tests. No dependencies.

// Parses CSV text with quoted fields. Header names are trimmed.
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift().map((h) => h.trim());
  return rows
    .filter((r) => r.some((v) => v !== ''))
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

// A number, or null for empty, "NA" or anything that is not a number.
export function num(s) {
  if (s === undefined || s === null || String(s).trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

// Chance that a random value of a is greater than a random value of b; ties count half.
export function auc(a, b) {
  let wins = 0;
  for (const x of a) for (const y of b) wins += x > y ? 1 : x === y ? 0.5 : 0;
  return wins / (a.length * b.length);
}

function ranks(xs) {
  const order = xs.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(xs.length);
  for (let i = 0; i < order.length;) {
    let j = i;
    while (j + 1 < order.length && order[j + 1][0] === order[i][0]) j++;
    for (let k = i; k <= j; k++) r[order[k][1]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

// Spearman rank correlation; tied values get the average rank.
export function rankCorr(xs, ys) {
  const a = ranks(xs), b = ranks(ys), ma = mean(a), mb = mean(b);
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}

// Seeded random numbers in [0, 1) (mulberry32), so every result can be repeated.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(xs, rng) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

// One-sided permutation test: the share of label shuffles in which
// mean(higher) - mean(lower) is at least as large as the gap observed.
export function permP(lower, higher, shuffles, rng) {
  const gap = mean(higher) - mean(lower);
  const all = [...lower, ...higher], n = lower.length;
  let hits = 0;
  for (let s = 0; s < shuffles; s++) {
    shuffle(all, rng);
    let lo = 0;
    for (let i = 0; i < n; i++) lo += all[i];
    let hi = 0;
    for (let i = n; i < all.length; i++) hi += all[i];
    if (hi / (all.length - n) - lo / n >= gap - 1e-12) hits++;
  }
  return (hits + 1) / (shuffles + 1); // counts the observed arrangement, so p is never 0
}
