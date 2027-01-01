// Runs the page: one screen at a time, seed entry, the answer, real orchards and the evidence.
import { parseCsv, makeRng, shuffle, mean } from './stats.js';
import { evidence, orchardYears, usable, detection, wholeOrchards } from './evidence.js';
import { verdict, validSeedCount, cleanCounts, MIN_APPLES, ENOUGH_APPLES } from './verdict.js';

const $ = (id) => document.getElementById(id);
const all = (selector) => document.querySelectorAll(selector);
const KEY = 'seedcheck.v1';
const GROUPS = ['open', 'hand']; // open: left to insects; hand: pollinated by hand

// ---------- state ----------
const own = { open: [], hand: [] };
let replay = null; // { code, year, open, hand, n } while a real orchard is shown
let canSave = true;

function save() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch {
    canSave = false;
    for (const note of all('.storage-note')) note.hidden = false;
  }
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') for (const g of GROUPS) own[g] = cleanCounts(saved[g]);
  } catch { /* unreadable: start empty, and save() overwrites it or reports that saving is off */ }
  save();
}

// ---------- drawing an apple cut across the middle ----------
// Five seed chambers with two places each; `seeds` of the ten places are filled.
// The gradients (g-skin, g-flesh, g-core, g-seed) are defined once in index.html.
function appleSvg(seeds) {
  const filled = Math.max(0, Math.min(10, Math.round(seeds)));
  let parts = '<circle cx="60" cy="60" r="56" fill="url(#g-skin)"/>'
    + '<circle cx="60" cy="60" r="49.5" fill="url(#g-flesh)" stroke="#f7e7ad" stroke-width="1"/>'
    + '<circle cx="60" cy="60" r="39" fill="none" stroke="#dcc67c" stroke-width="1" stroke-dasharray="1 5" stroke-linecap="round" opacity=".8"/>';
  let place = 0;
  for (let i = 0; i < 5; i++) {
    parts += `<g transform="rotate(${-90 + i * 72} 60 60)"><path d="M63 60C70 47 93 48 100 60C93 72 70 73 63 60Z" fill="url(#g-core)" stroke="#c4a659" stroke-width="1"/>`;
    for (const dy of [-4.6, 4.6]) {
      const on = place < filled;
      place++;
      parts += on
        ? `<g transform="translate(0 ${dy})"><path d="M72 60C78 55.6 91 56 94 60C91 64 78 64.4 72 60Z" fill="url(#g-seed)"/><path d="M77 58.6C81 57.4 86 57.4 89 58.4" fill="none" stroke="#c98a56" stroke-width=".9" stroke-linecap="round" opacity=".7"/></g>`
        : `<path transform="translate(0 ${dy})" d="M72 60C78 55.6 91 56 94 60C91 64 78 64.4 72 60Z" fill="#e9d48e" fill-opacity=".45" stroke="#b99b4f" stroke-width=".8" stroke-dasharray="2 2"/>`;
    }
    parts += '</g>';
  }
  parts += '<circle cx="60" cy="60" r="3.6" fill="#c4a659"/><path d="M24 44a40 40 0 0 1 22-22" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>';
  return `<svg class="cut-apple" viewBox="0 0 120 120" aria-hidden="true">${parts}</svg>`;
}

// ---------- seed entry ----------
function addCount(group, text) {
  const n = validSeedCount(text);
  document.querySelector(`[data-group="${group}"] .error`).hidden = n !== null;
  if (n === null) return false;
  own[group].push(n);
  save();
  renderCounts();
  return true;
}

function renderCounts() {
  for (const group of GROUPS) {
    const xs = own[group];
    $(`${group}-counts`).replaceChildren(...xs.map((n, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      b.setAttribute('aria-label', `Remove the apple with ${n} seeds`);
      b.addEventListener('click', () => { own[group].splice(i, 1); save(); renderCounts(); });
      li.append(b);
      return li;
    }));
    const left = ENOUGH_APPLES - xs.length;
    $(`${group}-tally`).textContent = !xs.length ? `Aim for ${ENOUGH_APPLES} apples.`
      : `${xs.length} apple${xs.length === 1 ? '' : 's'} so far. ${left > 0 ? `${left} more to go.` : 'That is enough.'} Tap one below to remove it.`;
  }
}

function buildEntry() {
  for (const group of GROUPS) {
    const box = document.querySelector(`[data-group="${group}"]`);
    for (let n = 0; n <= 10; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      b.setAttribute('aria-label', `${n} seeds`);
      b.addEventListener('click', () => addCount(group, String(n)));
      box.querySelector('.pad').append(b);
    }
    const field = box.querySelector('.more input');
    const submit = () => { if (addCount(group, field.value)) field.value = ''; };
    box.querySelector('.add').addEventListener('click', submit);
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  }
  document.querySelector('.clear').addEventListener('click', () => {
    if (!own.open.length && !own.hand.length) return;
    if (!confirm('Remove all the seed counts you entered?')) return;
    own.open = []; own.hand = [];
    save(); renderCounts();
  });
}

// ---------- the answer ----------
let caughtText = '21 of 25';

function renderAnswer() {
  const open = replay ? replay.open.slice(0, replay.n) : own.open;
  const hand = replay ? replay.hand.slice(0, replay.n) : own.hand;
  const v = verdict(open, hand);
  for (const [group, xs, m] of [['open', open, v.meanOpen], ['hand', hand, v.meanHand]]) {
    $(`apple-${group}`).innerHTML = appleSvg(xs.length ? m : 0);
    $(`mean-${group}`).textContent = xs.length ? `${m.toFixed(1)} seeds` : 'no apples yet';
  }
  const need = (xs, name) => (xs.length < ENOUGH_APPLES ? `${ENOUGH_APPLES - xs.length} more ${name}` : '');
  const more = [need(open, 'left to insects'), need(hand, 'pollinated by hand')].filter(Boolean).join(' and ');
  let title, text;
  if (v.kind === 'short') {
    title = 'This orchard is short of insects.';
    text = `Apples left to insects had ${v.missingPct}% fewer seeds than apples pollinated by hand.`;
  } else if (v.kind === 'none') {
    title = 'No sign of a shortage.';
    text = `Apples left to insects did not have clearly fewer seeds. The check can miss a shortage: in real orchards it caught ${caughtText}.`;
  } else if (Math.min(open.length, hand.length) < MIN_APPLES) {
    title = 'Not enough apples yet.';
    text = `Enter at least ${MIN_APPLES} from each group. ${ENOUGH_APPLES} is better.`;
  } else if (v.meanHand === 0) {
    title = 'The hand pollination did not work.';
    text = 'Those apples have no seeds. Next spring, use pollen from a different variety.';
  } else {
    title = 'Too close to call.';
    text = replay ? 'It would take more apples to be sure.'
      : `Cut ${more}. If you have none left, tie thread on at least 20 clusters of each next spring.`;
  }
  $('verdict-title').textContent = title;
  $('verdict-title').className = v.kind;
  $('verdict-text').textContent = text;
  $('helps').hidden = v.kind !== 'short' || !!replay;
  $('replay-controls').hidden = !replay;
  $('own-controls').hidden = !!replay;
  $('answer-note').textContent = replay ? `Real orchard ${replay.code}, ${replay.year}. University of Reading data.` : '';
}

// ---------- real orchards and evidence, from the bundled data ----------
async function loadData() {
  const get = async (file) => {
    const res = await fetch(`data/${file}`);
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return parseCsv(await res.text());
  };
  return Promise.all([get('reading400.csv'), get('reading314.csv')]);
}

const data = loadData();
const rng = makeRng(Date.now());

async function pickOrchard() {
  const pool = usable(orchardYears((await data)[0]));
  const o = pool[Math.floor(rng() * pool.length)];
  const n = Math.min(ENOUGH_APPLES, o.open.length, o.hand.length);
  replay = { code: o.code, year: o.year, open: shuffle([...o.open], rng), hand: shuffle([...o.hand], rng), n };
  $('replay-n').max = String(n); $('replay-n').value = String(n);
  $('replay-n-out').textContent = n;
  renderAnswer();
}

// Short names for the chart; the full questions are in evidence.js and the README.
const SHORT = {
  seeds_auc: 'Seed count',
  open_auc: 'Seed count of one apple, untouched against hand-pollinated',
  shape_auc: 'Shape grade',
  width_auc: 'Width',
  weight_auc: 'Weight',
  orchard_years: 'orchards and years where unpollinated apples had fewer seeds.',
  countries: 'studies where untouched apples had fewer seeds than hand-pollinated ones.',
  quick_check: 'A seed count alone, with no hand-pollinated group. Needed −0.5 or stronger.',
  harvest: 'studies with fewer apples at harvest when flowers were left to insects. Needed 70%.',
  young_fruit: 'studies with fewer young fruit when flowers were left to insects. Needed 70%.',
};

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function bar(name, value, share, state, sub) {
  const row = el('div', `bar ${state}`);
  const track = el('span', 'track');
  const fill = el('span', 'fill');
  fill.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`;
  track.append(fill);
  row.append(el('span', 'name', name), el('span', 'val', value), track);
  if (sub) row.append(el('span', 'sub', sub));
  return row;
}

function renderEvidence(rows400, rows314) {
  const oys = orchardYears(rows400);
  for (const r of evidence(rows400, rows314)) {
    const state = r.passes === null ? '' : r.passes ? 'pass' : 'fail';
    const word = r.passes === null ? '' : r.passes ? 'passes' : 'fails';
    if (r.id.endsWith('_auc')) {
      $('auc-bars').append(bar(SHORT[r.id], `${r.value.toFixed(2)} ${word}`, (r.value - 0.5) / 0.5, state));
    } else {
      const value = typeof r.value === 'number' ? r.value.toFixed(2).replace('-', '−') : r.value;
      const li = el('li');
      li.append(el('b', '', value), ` ${SHORT[r.id]}${word ? ` It ${word}.` : ''}`);
      $('count-tiles').append(li);
    }
  }
  const scale = el('div', 'scale');
  scale.append(el('span', '', '0.5 coin flip'), el('span', '', '0.70 pass mark'), el('span', '', '1 perfect'));
  $('auc-bars').append(scale);

  const alarms = [];
  for (const n of [5, 10, 15]) {
    const d = detection(oys, n, makeRng(1));
    alarms.push(Math.round(d.falseAlarm * 100));
    const sub = d.orchards < 25 ? `Weak: only ${d.orchards} of 25 orchards have this many apples.` : '';
    $('detect-bars').append(bar(`${n} apples per group`, `${Math.round(d.detect * 100)}%`, d.detect, '', sub));
  }
  const w = wholeOrchards(oys);
  caughtText = `${w.caught} of ${w.real}`;
  const fill = (name, text) => { document.querySelector(`[data-fill="${name}"]`).textContent = text; };
  fill('whole', caughtText);
  fill('whole-false', `${w.falseAlarms} of ${w.noGap}`);
  fill('false-alarm', `about ${Math.max(...alarms)}% at every size`);
}

// ---------- one screen at a time, chosen by the address, so the browser's Back button works ----------
const screens = [...all('.screen')];

async function show(moveFocus) {
  const id = location.hash.slice(1);
  if (id === 'orchard') { if (!replay) await pickOrchard(); } else replay = null;
  const current = screens.find((s) => s.id === (id === 'orchard' ? 'answer' : id)) || screens[0];
  if (current.id === 'answer') renderAnswer();
  for (const s of screens) s.hidden = s !== current;
  for (const link of all('nav a')) {
    if (link.hash === `#${current.id}`) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  }
  if (moveFocus) current.querySelector('h1, h2').focus({ preventScroll: true });
  requestAnimationFrame(() => window.scrollTo(0, 0)); // after the browser's own jump to the anchor
}

// ---------- start ----------
load();
buildEntry();
renderCounts();
for (const spot of all('[data-apple]')) spot.innerHTML = appleSvg(Number(spot.dataset.apple));
$('another').addEventListener('click', pickOrchard);
$('replay-n').addEventListener('input', (e) => {
  replay.n = Number(e.target.value);
  $('replay-n-out').textContent = replay.n;
  renderAnswer();
});
window.addEventListener('hashchange', () => show(true));
data.then((rows) => renderEvidence(...rows), () => { // only a failed download lands here
  $('all-tests').querySelector('p').textContent = 'The orchard data could not be loaded. Entering your own counts still works.';
  document.querySelector('a[href="#orchard"]').hidden = true;
});
show(false);
