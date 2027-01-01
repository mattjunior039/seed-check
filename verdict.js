// The grower's answer: is pollination short, is there no sign of a shortage, or can we not tell?
import { mean, permP, makeRng } from './stats.js';

export const MIN_APPLES = 5;      // below this per group, no answer is given
export const ENOUGH_APPLES = 15;  // per group needed before saying "no sign of a shortage"
export const MAX_SEEDS = 20;      // an apple has 10 seed spaces; a few varieties have up to 20

// A whole number from 0 to MAX_SEEDS, or null.
export function validSeedCount(text) {
  const t = String(text).trim();
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n <= MAX_SEEDS ? n : null;
}

// Seed counts read back from storage: anything that is not a valid count is dropped,
// and text such as "7" becomes the number 7.
export function cleanCounts(value) {
  if (!Array.isArray(value)) return [];
  return value.map((n) => (typeof n === 'number' || typeof n === 'string' ? validSeedCount(String(n)) : null))
    .filter((n) => n !== null);
}

// open: seed counts of untouched apples. hand: seed counts of hand-pollinated apples.
export function verdict(open, hand, rng = makeRng(1)) {
  const smallest = Math.min(open.length, hand.length);
  const meanOpen = open.length ? mean(open) : 0;
  const meanHand = hand.length ? mean(hand) : 0;
  const missingPct = meanHand > 0 ? Math.max(0, Math.round(100 * (1 - meanOpen / meanHand))) : 0;
  const moreNeeded = Math.max(0, ENOUGH_APPLES - smallest);
  const base = { meanOpen, meanHand, missingPct, moreNeeded };
  if (smallest < MIN_APPLES || meanHand === 0) return { kind: 'unsure', p: null, ...base };
  const p = permP(open, hand, 2000, rng);
  if (p < 0.05) return { kind: 'short', p, ...base };
  return { kind: smallest >= ENOUGH_APPLES ? 'none' : 'unsure', p, ...base };
}
