// Draws the page: seed entry, the verdict, the replay of a real orchard and the evidence tables.
import { parseCsv, makeRng, shuffle, mean } from './stats.js';
import { evidence, orchardYears, usable, detection } from './evidence.js';
import { verdict, validSeedCount, MIN_APPLES } from './verdict.js';

const $ = (id) => document.getElementById(id);
const KEY = 'seedcheck.v1';
const GROUPS = ['open', 'hand'];
const NAMES = { open: 'untouched', hand: 'hand-pollinated' };

// ---------- state ----------
let own = { open: [], hand: [], springDate: '' };
let replay = null; // { label, open, hand, n } while a real orchard is shown
let canSave = true;

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved) {
      for (const g of GROUPS) {
        if (Array.isArray(saved[g])) own[g] = saved[g].filter((n) => validSeedCount(String(n)) !== null);
      }
      if (typeof saved.springDate === 'string') own.springDate = saved.springDate;
    }
    localStorage.setItem(KEY, JSON.stringify(own)); // also proves that saving works
  } catch {
    canSave = false;
    $('storage-note').hidden = false;
  }
}

function save() {
  if (!canSave) return;
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch { canSave = false; $('storage-note').hidden = false; }
}

const shown = (g) => (replay ? replay[g].slice(0, replay.n) : own[g]);

// ---------- drawing an apple cut across the middle ----------
// Five seed chambers with two places each; `seeds` of the ten places are filled.
function appleSvg(seeds) {
  const filled = Math.max(0, Math.min(10, Math.round(seeds)));
  let parts = '<circle cx="60" cy="60" r="54" fill="#f6ecc9" stroke="#b5382a" stroke-width="7"/>';
  let place = 0;
  for (let i = 0; i < 5; i++) {
    const angle = -90 + i * 72;
    parts += `<g transform="rotate(${angle} 60 60)"><ellipse cx="84" cy="60" rx="19" ry="10" fill="#efe0ae" stroke="#cdb877" stroke-width="1.5"/>`;
    for (const dy of [-4.2, 4.2]) {
      const on = place++ < filled;
      parts += `<ellipse cx="85" cy="${60 + dy}" rx="8" ry="3.4" fill="${on ? '#4a2a12' : 'none'}" stroke="${on ? '#2f1a0a' : '#cdb877'}" stroke-width="1" ${on ? '' : 'stroke-dasharray="2 2"'}/>`;
    }
    parts += '</g>';
  }
  parts += '<circle cx="60" cy="60" r="4" fill="#cdb877"/>';
  return `<svg viewBox="0 0 120 120" aria-hidden="true">${parts}</svg>`;
}

// ---------- seed entry ----------
function addCount(group, text) {
  const box = document.querySelector(`[data-group="${group}"]`);
  const n = validSeedCount(text);
  box.querySelector('.error').hidden = n !== null;
  if (n === null || replay) return false;
  own[group].push(n);
  save();
  render();
  return true;
}

function buildEntry() {
  for (const group of GROUPS) {
    const box = document.querySelector(`[data-group="${group}"]`);
    const pad = box.querySelector('.pad');
    for (let n = 0; n <= 10; n++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      b.setAttribute('aria-label', `Add one ${NAMES[group]} apple with ${n} seeds`);
      b.addEventListener('click', () => addCount(group, String(n)));
      pad.append(b);
    }
    const field = box.querySelector('.more input');
    const submit = () => { if (addCount(group, field.value)) field.value = ''; };
    box.querySelector('.add').addEventListener('click', submit);
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  }
  $('clear').addEventListener('click', () => {
    if (!own.open.length && !own.hand.length) return;
    if (!confirm('Remove all the seed counts you entered?')) return;
    own.open = []; own.hand = [];
    save(); render();
  });
  $('spring-date').value = own.springDate;
  $('spring-date').addEventListener('change', (e) => { own.springDate = e.target.value; save(); });
  $('none-left').addEventListener('change', render);
}

function renderCounts() {
  for (const group of GROUPS) {
    const list = $(`${group}-counts`);
    list.replaceChildren();
    shown(group).forEach((n, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n;
      if (replay) {
        b.disabled = true;
      } else {
        const x = document.createElement('span');
        x.textContent = '×';
        b.append(x);
        b.setAttribute('aria-label', `Remove ${NAMES[group]} apple with ${n} seeds`);
        b.addEventListener('click', () => { own[group].splice(i, 1); save(); render(); });
      }
      li.append(b);
      list.append(li);
    });
    const xs = shown(group);
    $(`${group}-tally`).textContent = xs.length
      ? `${xs.length} apple${xs.length === 1 ? '' : 's'}, ${mean(xs).toFixed(1)} seeds on average`
      : 'No apples yet';
    const box = document.querySelector(`[data-group="${group}"]`);
    for (const el of box.querySelectorAll('.pad button, .more input, .more button')) el.disabled = !!replay;
  }
  $('clear').hidden = !!replay;
}

// ---------- the answer ----------
let detect15Text = 'about 9 times in 10';

function renderVerdict() {
  const open = shown('open'), hand = shown('hand');
  const v = verdict(open, hand);
  const box = $('verdict-box');
  box.className = `verdict-box ${v.kind}`;
  $('apple-open').innerHTML = appleSvg(open.length ? v.meanOpen : 0);
  $('apple-hand').innerHTML = appleSvg(hand.length ? v.meanHand : 0);
  $('mean-open').textContent = open.length ? `${v.meanOpen.toFixed(1)} seeds` : '–';
  $('mean-hand').textContent = hand.length ? `${v.meanHand.toFixed(1)} seeds` : '–';

  const averages = `Untouched apples average ${v.meanOpen.toFixed(1)} seeds and hand-pollinated ones ${v.meanHand.toFixed(1)}.`;
  const smallest = Math.min(open.length, hand.length);
  let title, text, askNoneLeft = false;
  if (v.kind === 'short') {
    title = 'Pollination is short';
    text = `${averages} About ${v.missingPct}% of seeds are missing. Insects are not doing the whole job on these trees.`;
  } else if (v.kind === 'none') {
    title = 'No sign of a shortage';
    text = `${averages} With this many apples, the check catches a real shortage ${detect15Text}, so a large one is unlikely.`;
  } else {
    title = 'Cannot tell yet';
    if (smallest < MIN_APPLES) {
      text = `Enter at least ${MIN_APPLES} apples in each group. You have ${open.length} untouched and ${hand.length} hand-pollinated.`;
    } else if (v.meanHand === 0) {
      text = 'The hand-pollinated apples have no seeds, so the hand pollination did not work. Next spring, use pollen from a different variety.';
    } else {
      askNoneLeft = !replay;
      const advice = $('none-left').checked && !replay
        ? `Next spring, thread ${v.moreNeeded} more clusters in each group.`
        : `Cut ${v.moreNeeded} more from each group.`;
      text = `${averages} With ${smallest} apples in the smaller group, that is too close to call. ${advice}`;
    }
  }
  $('verdict-title').textContent = title;
  $('verdict-text').textContent = text;
  $('none-left-row').hidden = !askNoneLeft;
}

function render() {
  renderCounts();
  renderVerdict();
  const banner = $('replay-banner');
  banner.hidden = !replay;
  if (replay) banner.textContent = `Showing real counts from ${replay.label} (University of Reading data). Your own counts are kept and come back when you leave the replay.`;
  $('replay-clear').hidden = !replay;
  $('replay-controls').hidden = !replay;
}

// ---------- replay and evidence, from the bundled data ----------
async function loadData() {
  const get = async (file) => {
    const res = await fetch(`data/${file}`);
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return parseCsv(await res.text());
  };
  return Promise.all([get('reading400.csv'), get('reading314.csv')]);
}

function setUpReplay(oys) {
  const pool = usable(oys);
  const rng = makeRng(Date.now());
  $('replay-go').addEventListener('click', () => {
    const o = pool[Math.floor(rng() * pool.length)];
    const n = Math.min(15, o.open.length, o.hand.length);
    replay = {
      label: `orchard ${o.code}, ${o.year}`,
      open: shuffle([...o.open], rng), hand: shuffle([...o.hand], rng), n,
    };
    const slider = $('replay-n');
    slider.max = String(n); slider.value = String(n);
    $('replay-n-out').textContent = n;
    render();
    $('harvest').scrollIntoView();
  });
  $('replay-n').addEventListener('input', (e) => {
    if (!replay) return;
    replay.n = Number(e.target.value);
    $('replay-n-out').textContent = replay.n;
    render();
  });
  $('replay-clear').addEventListener('click', () => { replay = null; render(); });
}

const timesInTen = (share) => `about ${Math.round(share * 10)} times in 10`;

function renderEvidence(rows400, rows314, oys) {
  const body = $('evidence-rows');
  body.replaceChildren();
  for (const r of evidence(rows400, rows314)) {
    const tr = document.createElement('tr');
    const value = typeof r.value === 'number' ? r.value.toFixed(2).replace('-', '−') : r.value;
    const tag = r.passes === null ? ['info', 'Count'] : r.passes ? ['pass', 'Passes'] : ['fail', 'Fails'];
    const cells = [[r.question], [r.passMark], [value, 'num']];
    for (const [text, cls] of cells) {
      const td = document.createElement('td');
      td.textContent = text;
      if (cls) td.className = cls;
      tr.append(td);
    }
    const td = document.createElement('td');
    const span = document.createElement('span');
    span.className = `tag ${tag[0]}`;
    span.textContent = tag[1];
    td.append(span);
    tr.append(td);
    body.append(tr);
  }

  const dbody = $('detection-rows');
  dbody.replaceChildren();
  const rates = {};
  for (const n of [5, 10, 15]) {
    const d = rates[n] = detection(oys, n, makeRng(1));
    const tr = document.createElement('tr');
    for (const text of [String(n), `${Math.round(d.detect * 100)}%`, `${Math.round(d.falseAlarm * 100)}%`]) {
      const td = document.createElement('td');
      td.textContent = text;
      td.className = 'num';
      tr.append(td);
    }
    dbody.append(tr);
  }
  detect15Text = timesInTen(rates[15].detect);
  for (const el of document.querySelectorAll('[data-fill="detect15"]')) el.textContent = detect15Text;
  for (const el of document.querySelectorAll('[data-fill="detect10"]')) el.textContent = timesInTen(rates[10].detect);
}

// ---------- start ----------
load();
buildEntry();
$('hero-apples').innerHTML = appleSvg(8);
$('step-apple').innerHTML = appleSvg(6);
render();

loadData().then(([rows400, rows314]) => {
  const oys = orchardYears(rows400);
  setUpReplay(oys);
  renderEvidence(rows400, rows314, oys);
  renderVerdict();
}).catch(() => {
  const message = 'The orchard data could not be loaded. Seed entry and the answer still work.';
  $('evidence-rows').innerHTML = `<tr><td colspan="4">${message}</td></tr>`;
  $('detection-rows').innerHTML = `<tr><td colspan="3">${message}</td></tr>`;
  $('replay-go').disabled = true;
});
