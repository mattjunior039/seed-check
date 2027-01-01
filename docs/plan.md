# Seed Check Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static phone web page that tells an apple grower whether pollination is short, by comparing seed counts of hand-pollinated and untouched apples, with every claim re-computed in the browser from open data.

**Architecture:** Three small ES modules shared by the browser and by Node tests: `stats.js` (pure maths), `evidence.js` (the tests on the Reading data), `verdict.js` (the grower's answer). One `index.html` with one `app.js` draws the cards and calls those modules. No server, no build step.

**Tech Stack:** Plain HTML, CSS, JavaScript (ES modules). Node 26 built-in test runner (`node --test`). GitHub Pages. No dependencies.

**Spec:** `design.md` in this folder. Copy it and `test-rules.txt` into the project as `docs/design.md` and `docs/test-rules.txt` in Task 1.

## Global Constraints

- Project folder: `~/seed-check`, a new git repository, branch `main`.
- Everything is written new. Nothing is copied from any other project of Matthew's.
- Before the first commit: `git config user.email mattjunior039@users.noreply.github.com` and `git config user.name mattjunior039` inside the repository only.
- Commit messages carry no AI co-author line.
- Do not push or make the repository public. Task 6 asks Matthew first.
- No dependencies, no framework, no build step, no network calls at run time.
- Data files are bundled unchanged with attribution: Reading 400 (https://doi.org/10.17864/1947.000400) and Reading 314 (https://doi.org/10.17864/1947.314), both CC BY 4.0.
- Page text is plain English. It never says the check improves nutrition or promises more apples.
- Seeds are typed or tapped in. No photo reading.
- If a fixed number from the design does not reproduce to two decimals, or a resampled one within 8 points, show what the code gets and correct `docs/design.md`. If a pass or fail flips, stop and tell Matthew.

## Review Focus

1. A group with no apples, or only one: the verdict is "cannot tell yet", never an error or NaN.
2. Hand-pollinated mean of zero: no division by zero in "seeds missing"; verdict is "cannot tell yet".
3. Bad seed entry (empty, negative, decimal, above 20, letters): rejected at entry with a message, never stored.
4. Untouched apples with more seeds than hand-pollinated ones: "seeds missing" shows 0%, never a negative number.
5. Local storage unavailable (private browsing): the page still works for the session and says counts will not be saved.

---

### Task 1: Project, data and maths

**Files:**
- Create: `~/seed-check/stats.js`, `~/seed-check/tests/stats.test.js`
- Create: `~/seed-check/data/reading400.csv`, `~/seed-check/data/reading314.csv`, `~/seed-check/data/SOURCES.md`
- Create: `~/seed-check/docs/design.md`, `~/seed-check/docs/test-rules.txt`, `~/seed-check/package.json` (only `{"type":"module","scripts":{"test":"node --test"}}`)

**Interfaces — produces (all exported from `stats.js`):**
- `parseCsv(text: string): Array<Record<string,string>>` — handles quoted fields, a leading byte-order mark, and trims header names (Reading 314 has a header `"Year "` with a trailing space).
- `num(s: string): number|null` — `null` for empty, `NA` or non-numeric.
- `mean(xs: number[]): number`
- `auc(a: number[], b: number[]): number` — chance a random value of `a` is greater than a random value of `b`, ties count half.
- `rankCorr(xs: number[], ys: number[]): number` — Spearman, tied values get the average rank.
- `makeRng(seed: number): () => number` — small seeded generator (mulberry32), so results repeat.
- `permP(lower: number[], higher: number[], shuffles: number, rng): number` — one-sided: share of label shuffles whose gap `mean(higher) - mean(lower)` is at least the observed gap.

- [ ] **Step 1:** `git init ~/seed-check`, set the local user name and email from Global Constraints, copy `design.md` and `test-rules.txt` into `docs/`.
- [ ] **Step 2:** Download the two data files unchanged into `data/`:
  `https://researchdata.reading.ac.uk/400/1/FruitQuality_Data_Final.csv` → `reading400.csv`,
  `https://researchdata.reading.ac.uk/314/3/ApplePollinationEAManuscriptData.csv` → `reading314.csv` (this one is Latin-1; convert to UTF-8 and say so in `SOURCES.md`). `SOURCES.md` lists title, creators, DOI, licence, download date.
- [ ] **Step 3: Write the failing tests** in `tests/stats.test.js`:

```js
test('auc', () => { assert.equal(auc([3,4],[1,2]), 1); assert.equal(auc([1,2],[1,2]), 0.5); });
test('rankCorr', () => { assert.equal(rankCorr([1,2,3],[3,2,1]), -1); });
test('num', () => { assert.equal(num('NA'), null); assert.equal(num(''), null); assert.equal(num('4'), 4); });
test('parseCsv', () => { assert.deepEqual(parseCsv('\uFEFFa,b \n"x,y",2\n'), [{a:'x,y', b:'2'}]); });
test('permP repeats and separates', () => {
  const p = permP([0,0,1,0,1],[6,7,5,8,6], 500, makeRng(1));
  assert.ok(p < 0.02); assert.equal(p, permP([0,0,1,0,1],[6,7,5,8,6], 500, makeRng(1)));
  assert.ok(permP([3,4,5,4],[4,3,5,4], 500, makeRng(1)) > 0.3);
});
test('reading400 loads', () => { assert.equal(rows400.length, 2812); });
```

- [ ] **Step 4:** Run `cd ~/seed-check && node --test`. Expected: fails, `stats.js` missing.
- [ ] **Step 5:** Implement `stats.js`.
- [ ] **Step 6:** Run `node --test`. Expected: all pass.
- [ ] **Step 7:** Commit: `git add -A && git commit -m "Add data, sources and statistics functions"`.

### Task 2: The evidence

**Files:**
- Create: `~/seed-check/evidence.js`, `~/seed-check/tests/evidence.test.js`

**Interfaces:**
- Consumes: everything from `stats.js`.
- Produces: `evidence(rows400, rows314, rng): Row[]` where `Row = {id: string, question: string, passMark: string, value: number|string, passes: boolean|null}` and ids are `seeds_auc`, `shape_auc`, `width_auc`, `weight_auc`, `orchard_years`, `countries`, `quick_check`, `harvest`, `young_fruit`.
- Produces: `orchardYears(rows400): Array<{code, year, open: number[], hand: number[], bagged: number[]}>` (seed counts, missing dropped).
- Produces: `detection(oys, n: number, rng): {detect: number, falseAlarm: number, trials: number}` — method exactly as in the design's "How each number was computed"; false alarm drawn with replacement when an orchard-year has fewer than `2n` hand-pollinated apples, and the returned object says so with `withReplacement: boolean`.

- [ ] **Step 1: Write the failing tests** with the design's numbers:

```js
const by = Object.fromEntries(evidence(rows400, rows314, makeRng(1)).map(r => [r.id, r]));
test('seeds pass, shape fails', () => {
  assert.equal(by.seeds_auc.value.toFixed(2), '0.92'); assert.equal(by.seeds_auc.passes, true);
  assert.equal(by.shape_auc.value.toFixed(2), '0.61'); assert.equal(by.shape_auc.passes, false);
  assert.equal(by.width_auc.value.toFixed(2), '0.58'); assert.equal(by.weight_auc.value.toFixed(2), '0.56');
});
test('counts', () => {
  assert.equal(by.orchard_years.value, '58 of 58'); assert.equal(by.countries.value, '16 of 19');
  assert.equal(by.harvest.value, '10 of 17'); assert.equal(by.harvest.passes, false);
  assert.equal(by.young_fruit.value, '14 of 15'); assert.equal(by.young_fruit.passes, true);
});
test('quick check fails', () => { assert.ok(by.quick_check.value > -0.5 && by.quick_check.value < -0.15); assert.equal(by.quick_check.passes, false); });
test('detection', () => {
  const oys = orchardYears(rows400); assert.equal(oys.filter(o => o.open.length >= 10 && o.hand.length >= 10).length, 60);
  const d10 = detection(oys, 10, makeRng(1)), d15 = detection(oys, 15, makeRng(1));
  assert.ok(Math.abs(d10.detect - 0.71) <= 0.08); assert.ok(Math.abs(d15.detect - 0.86) <= 0.08);
  assert.ok(d15.falseAlarm <= 0.10);
});
```

- [ ] **Step 2:** Run `node --test`. Expected: fails, `evidence.js` missing.
- [ ] **Step 3:** Implement `evidence.js` following the design section "How each number was computed" row by row. Shape AUC is reported as bagged-worse-than-hand (lower grade is better).
- [ ] **Step 4:** Run `node --test`. Expected: pass. Apply the Global Constraints rule if a number differs.
- [ ] **Step 5:** Commit: `git commit -am "Reproduce the evidence table from the open data"` (add new files first).

### Task 3: The verdict

**Files:**
- Create: `~/seed-check/verdict.js`, `~/seed-check/tests/verdict.test.js`

**Interfaces:**
- Consumes: `mean`, `permP`, `makeRng` from `stats.js`.
- Produces: `validSeedCount(text: string): number|null` — whole number from 0 to 20, otherwise `null`.
- Produces: `verdict(open: number[], hand: number[], rng?): {kind: 'short'|'none'|'unsure', meanOpen, meanHand, missingPct: number, p: number|null, moreNeeded: number}`.

Rules (the "no sign" rule is this plan's decision, as the design allows):
- Fewer than 5 apples in either group, or `meanHand` is 0 → `unsure`, `p: null`.
- `p = permP(open, hand, 2000, rng)`; `p < 0.05` → `short`.
- Otherwise `none` only if both groups have at least 15 apples (the size that caught a real gap 86% of the time); else `unsure`.
- `missingPct = max(0, round(100 * (1 - meanOpen / meanHand)))`, 0 when `meanHand` is 0.
- `moreNeeded = max(0, 15 - min(open.length, hand.length))`.

- [ ] **Step 1: Write the failing tests:**

```js
test('short', () => { const v = verdict([1,2,1,3,2,1,2,3,1,2],[5,6,4,7,5,6,5,4,6,5], makeRng(1)); assert.equal(v.kind,'short'); assert.equal(v.missingPct, 66); });
test('none needs 15 each', () => {
  const same = [4,5,3,6,4,5,4,5,3,6,4,5,4,5,4];
  assert.equal(verdict(same, same, makeRng(1)).kind, 'none');
  assert.equal(verdict(same.slice(0,10), same.slice(0,10), makeRng(1)).kind, 'unsure');
  assert.equal(verdict(same.slice(0,10), same.slice(0,10), makeRng(1)).moreNeeded, 5);
});
test('empty, single and zero groups', () => {
  for (const [o,h] of [[[],[]],[[3],[4]],[[1,2,1,2,1],[0,0,0,0,0]]]) { const v = verdict(o,h,makeRng(1)); assert.equal(v.kind,'unsure'); assert.ok(Number.isFinite(v.missingPct)); }
});
test('open above hand shows 0% missing', () => { assert.equal(verdict([6,7,6,7,6],[3,4,3,4,3],makeRng(1)).missingPct, 0); });
test('validSeedCount', () => { for (const bad of ['', '-1', '2.5', '21', 'abc']) assert.equal(validSeedCount(bad), null); assert.equal(validSeedCount(' 7 '), 7); assert.equal(validSeedCount('0'), 0); });
test('real orchards: error rates', () => { /* over the 60 orchard-years with all apples: kind is 'short' in at least 18 of the 25 with a gap of 1.5 or more, and in at most 3 of those with a gap below 0.5 */ });
```

Write the last test out in full using `orchardYears` from Task 2.

- [ ] **Step 2:** Run `node --test`. Expected: fails, `verdict.js` missing.
- [ ] **Step 3:** Implement `verdict.js`.
- [ ] **Step 4:** Run `node --test`. Expected: pass.
- [ ] **Step 5:** Commit: `git commit -am "Add the three-answer verdict"` (add new files first).

### Task 4: The page

**Files:**
- Create: `~/seed-check/index.html`, `~/seed-check/app.js`, `~/seed-check/style.css`
- Create: `~/seed-check/.claude/launch.json` (a static server: `python3 -m http.server 8123`)

**Interfaces — consumes:** `parseCsv`, `makeRng` (`stats.js`); `evidence`, `orchardYears`, `detection` (`evidence.js`); `verdict`, `validSeedCount` (`verdict.js`).

Page sections, top to bottom, with ids the checks below rely on:
1. `#why` — three sentences and the Nature citation with its DOI link.
2. `#spring` — the four spring steps from the design, each with a simple inline SVG drawing; asks for 20 clusters per group; a date field saved to local storage.
3. `#harvest` — the four harvest steps; two lists, `#open-counts` and `#hand-counts`; each has a number field, an Add button and a remove button per entry. Entry uses `validSeedCount`; a rejected entry shows "Enter a whole number from 0 to 20". Counts saved to local storage under key `seedcheck.v1`.
4. `#verdict` — updates on every change. Wording: `short` → "Pollination is short", `none` → "No sign of a shortage", `unsure` → "Cannot tell yet". Shows both averages, "about N% of seeds missing" for `short`, and for `unsure` either "cut N more from each group" or "thread N more clusters next spring" (a checkbox `#none-left` "I have no threaded apples left" switches the wording). Below it: what a grower can do, and what the check cannot tell.
5. `#replay` — button "Replay a real orchard" loads a random orchard-year from Reading 400 (those with at least 10 apples per group) into the two lists without saving them; a slider `#replay-n` (5 to 15) cuts the apples used; a "Clear" button restores the grower's own counts.
6. `#evidence` — table built from `evidence(...)`, pass marks in the second column, failed rows shown as plainly as passed ones; detection rates for 5, 10 and 15 apples; the limits paragraph from the design; data credits with DOIs and licence.
7. Footer — sources, "AI tools helped write this code and text", link to the repository.

If local storage throws, keep counts in memory and show "Counts will not be saved on this device".
Layout works at 375 px wide; buttons at least 44 px tall; text contrast at least 4.5:1; every field has a label; the verdict region is `aria-live="polite"`.

- [ ] **Step 1:** Build the three files.
- [ ] **Step 2:** Start the preview server and open the page at mobile size. Check in the browser, reading the page text and console:
  - no console errors; `#evidence` shows 0.92 for seeds and 0.61 for shape;
  - entering `1,2,1,3,2,1,2,3,1,2` as untouched and `5,6,4,7,5,6,5,4,6,5` as hand-pollinated gives "Pollination is short" and "66%";
  - entering `abc` shows the rejection message and adds nothing;
  - five identical counts in each group give "Cannot tell yet" with "cut 10 more"; ticking `#none-left` changes it to "thread";
  - reload keeps the counts; Replay loads an orchard and Clear brings the grower's counts back.
- [ ] **Step 3:** Take one screenshot at mobile size and one at desktop size and look at both for overlap or cut-off text. Fix what is found.
- [ ] **Step 4:** Run `node --test`. Expected: still all pass.
- [ ] **Step 5:** Commit: `git add -A && git commit -m "Add the page: steps, counts, verdict, replay and evidence"`.

### Task 5: README and licence

**Files:**
- Create: `~/seed-check/README.md`, `~/seed-check/LICENSE` (MIT for the code; data keeps CC BY 4.0)

README sections: what it is (two sentences); who it helps and the path to health, with the limits; how to use it; the evidence table with pass marks and failures; how to run the tests (`node --test`); sources with DOIs; what is not tested (from the design's "Not checked" and limits); built 27 December 2026 to 2 January 2027 for HackTheCure; AI disclosure in one plain sentence.

- [ ] **Step 1:** Write both files. Every number in the README must match the output of `node --test` and the page.
- [ ] **Step 2:** Commit: `git add -A && git commit -m "Add README and licence"`.

### Task 6: Publish (needs Matthew's yes)

- [ ] **Step 1:** Ask Matthew: "Create the public repository mattjunior039/seed-check and turn on GitHub Pages?" Wait for a clear yes.
- [ ] **Step 2:** After the yes: `gh repo create mattjunior039/seed-check --public --source ~/seed-check --push`, enable Pages on `main`, root.
- [ ] **Step 3:** Open the live Pages address and repeat the first two browser checks of Task 4 Step 2. Report the address.

### Task 7: Video visuals and submission text (Saturday)

- [ ] **Step 1:** Draft a voiceover script under 2 minutes 45 seconds: the problem (Jumla figures), the check in three steps, the replay, the two failed tests, the limits. Hand it to Matthew to record.
- [ ] **Step 2:** Build the visuals from screen recordings of the live page and Matthew's clip of cutting and counting apples; add his voiceover; export under 3:00.
- [ ] **Step 3:** Hand Matthew the Devpost text (problem, who it helps, how it works, sources, AI disclosure) to paste. Matthew uploads the video and submits.
