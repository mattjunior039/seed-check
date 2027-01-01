import { readFileSync } from 'node:fs';
import { parseCsv } from '../stats.js';
const read = (f) => parseCsv(readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
export const rows400 = read('reading400.csv');
export const rows314 = read('reading314.csv');
