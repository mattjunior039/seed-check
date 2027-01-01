# Seed Check: a cut-and-count test for missing pollination

Design for HackTheCure, Nutrition & Food Security track. Written 31 December 2026.
"Seed Check" is a working name and Matthew can change it.
Nothing is built yet. Building starts only after Matthew approves this document.

## What it is and why

A phone web page that tells an apple grower whether their trees are getting enough pollination.
The grower cuts apples in half, counts the seeds, and compares two groups: apples from flowers
they pollinated by hand in spring, and apples from flowers they left alone. If the untouched
apples have clearly fewer seeds, insects are not doing the whole job.

Why it matters. In ten smallholder villages in Jumla District, Nepal, insect pollinators were
responsible for 44% of farming income and more than 20% of vitamin A, folate and vitamin E
intake (Timberlake et al., Nature 2026, https://doi.org/10.1038/s41586-026-10421-x, read in
full through PubMed). Only 3% of people there met their vitamin A requirement. Apples and beans
are the two main cash crops, and the paper says pollinators are declining. A family cannot see
a pollination shortage: the tree still fruits. The same paper notes that without seed-set
measurements nobody knows which flower visitors truly pollinate. Seed Check gives growers and
extension workers that measurement with a knife and a phone.

The believable path to health: the check shows a shortage, the grower or village acts on it
(native bee hives, nesting places, no spraying during bloom, all named in the Nature paper),
and pollinator-dependent income and nutrients are protected. The page measures the first step
only, and says so.

## Who it is for

- First user: an agricultural extension worker or farmer-group leader in a smallholder
  apple-growing area. Jumla, Nepal is the named example.
- They have a phone with a browser and patchy signal. They read English or work with someone
  who does.
- The judges are a second audience. They see only the video and the repository, and most are
  software engineers.

## What has been tested already

All tests used open data and had the pass mark written down before the result was seen.
The builder must reproduce these numbers inside the repository.

Data: University of Reading, https://doi.org/10.17864/1947.000400 (2,812 individual apples,
25 UK orchards, 2017 to 2019, CC BY 4.0) and https://doi.org/10.17864/1947.314 (6,221 records,
23 studies, 11 countries, CC BY 4.0). In both, flowers were bagged so no insect could reach
them, left open, or pollinated by hand.

| Question | Pass mark | Result |
|---|---|---|
| Does seed count tell bagged from hand-pollinated apples? | AUC 0.70 | 0.92, passes |
| Does shape grade? | AUC 0.70 | 0.61, fails |
| Does width or weight? | AUC 0.70 | 0.58 and 0.56, fail |
| Do bagged apples have fewer seeds in every orchard and year? | none set | 58 of 58 |
| Do open apples have fewer seeds than hand-pollinated ones in other countries? | none set | 16 of 19 studies |
| Can an orchard's own seed count alone show a shortage, with no hand-pollinated group? | rank correlation of -0.5 or stronger | -0.33, fails |
| Does the number of apples at harvest fall when pollination is short? | open below hand-pollinated in 70% of studies | 10 of 17, fails |
| Does the number of young fruit fall? | same | 14 of 15, passes |

What this means for the design:

- Seeds are the measure. Shape, size and weight are not used.
- The hand-pollinated comparison group is required. Fully pollinated apples average anywhere
  from 2 to 9 seeds depending on variety and place, so a seed count alone means nothing.
- The page must not promise more apples. In this data open trees carried about 13% fewer
  apples at harvest than hand-pollinated ones, and the direction was not consistent. Most of
  these orchards are commercial and thinned. No smallholder orchard data was found.
- With 10 apples per group the check caught a real gap of 1.5 seeds or more 71% of the time,
  and with 15 apples about 9 times in 10 (86% in the first run, 92% in the repository's seeded
  run). The false-alarm rate is about 4% at 5, 10 and 15 apples; for 10 and 15 the draws reuse
  apples, because each orchard has only about 16 per group.

## How each number was computed

"Reading 400" is the per-apple file `FruitQuality_Data_Final.csv`; "Reading 314" is
`ApplePollinationEAManuscriptData.csv`. Rows with a missing value for the measure are dropped.
The pass marks, in the order they were written, are in `test-rules.txt` next to this document.

- **AUC rows.** Reading 400, all apples pooled, column `Branch`: `Excluded` against
  `Supplementary`. AUC is the chance that a random hand-pollinated apple beats a random bagged
  one on the measure, ties counted as half. Columns `No_Seeds` (0.92), `Shape` (0.61, lower
  grade is better), `Max_Width` (0.58), `Weight_g` (0.56). For `Open` against `Supplementary`
  the values are 0.65, 0.52, 0.48 and 0.47.
- **58 of 58.** Reading 400, grouped by `Code` and `Year`, keeping groups with at least 5
  graded apples in both `Excluded` and `Supplementary`. Mean seeds lower in `Excluded` in all.
- **16 of 19.** Reading 314, grouped by `Study_ID`. For each study, the mean of `Seed.set.mean`
  over its `Open` records against its `Supplementary` records. 19 studies report both.
- **-0.33.** Reading 400, the 60 orchard-years with at least 10 seed-counted apples in both
  `Open` and `Supplementary`. Rank correlation between the open mean and the gap (hand mean
  minus open mean), tied values given the average rank.
- **Detection and false-alarm rates.** The same 60 orchard-years. "Real gap" means the full-sample gap is 1.5
  seeds or more (25 orchard-years). For each, 12 times: draw n apples per group without
  replacement, pool them ignoring tree, run 300 label shuffles, call it detected if p is below
  0.05. False alarm: both groups of n drawn from the same orchard-year's hand-pollinated apples,
  with reuse when it has fewer than 2n. Only 9 of the 25 have 15 apples in both groups.
- **10 of 17 and 14 of 15.** Reading 314 by `Study_ID`, columns `Final.fruit.set.mean` and
  `Early.fruit.set.mean`. The study counts differ because studies report different measures.

If a number does not reproduce: the page and README show what the code gets, and this document
is corrected. Fixed numbers should match to two decimals; resampled ones within 8 points.
If a pass or fail flips, stop and tell Matthew before building further.

The throwaway Python used for these tests was written on 31 December 2026, inside the contest
window. It is not kept. The builder writes the statistics fresh in JavaScript.

## Goals

1. A grower can run the whole check from the page: what to do in spring, what to do at
   harvest, and a plain verdict.
2. Every claim on the page is backed by a test the visitor can see and re-run.
3. A judge can see it work in under a minute without owning an orchard.
4. The repository shows the work was done between 27 December and 2 January, from scratch.

## Not goals

- Counting seeds automatically from a photo. There are no labelled photos to test it on, so it
  would be an untested claim. The grower taps or types the count.
- Crops other than apple. Pumpkin, bean, mustard and buckwheat matter more for vitamins, and
  the page says they are the next step, but there is no open data here to test them.
- Translations. A Nepali version needs a native speaker's check. The steps use pictures so a
  helper can explain them.
- Accounts, a server or a database. Counts stay on the phone.
- Identifying insects or advising on pesticides beyond what the cited paper says.

## What would make it a failure even if it runs

- A verdict of "pollination is fine" when the data cannot support it. The page needs a third
  answer: "cannot tell yet".
- Hiding the tests that failed. The shape result and the harvest result are shown next to the
  ones that passed.
- Any health claim stronger than the source. The page never says the check improves nutrition.
- Anything reused from Matthew's older projects. The contest forbids it.

## Constraints

- Submission closes Saturday 2 January 2027, 9:00 PM Pacific. Aim to submit by 6:00 PM.
- Needs: a public GitHub repository, a YouTube video under 3 minutes, a written description,
  one track chosen.
- Scoring: health impact 30, evidence and feasibility 25, originality 20, execution 15,
  communication 10.
- Matthew posts and submits everything himself. Ask before making the repository public.
- Commits carry no AI co-author line and use Matthew's GitHub no-reply address.
- The README states plainly that AI tools helped write code and text.

## Approaches considered

**A. Guided check with a replay of real orchards (chosen).** One static page, no server.
The grower follows picture steps and enters seed counts. For people without an orchard, a
"replay a real orchard" button loads one orchard and year from the Reading data and runs the
same check on it. Cheap to build, works offline once loaded, and the demo uses real data.
Weakness: the real check takes a season, so the video shows a replay, plus Matthew cutting
shop apples to show the counting step.

**B. Photo seed counter.** The phone finds and counts seeds in a photo of a cut apple.
More impressive on video. Rejected because it cannot be tested in two days, and counting ten
seeds by eye takes five seconds.

**C. Evidence page only.** Publish the tests as an interactive report with no tool.
Strong on evidence, weak on "who does this help tomorrow". Rejected as the whole entry, but
it becomes the evidence section of A.

Matthew chose the seed-count check. Choosing A over B and C is my call.

## How it works

### 1. Spring card: set up the comparison

Shown as numbered picture steps.

1. Pick 3 or more trees of the same variety. On each, tie a coloured thread on 5 flower
   clusters you will pollinate by hand, and a different colour on 5 you will leave alone.
   Choose clusters at similar height and side of the tree.
2. On the hand-pollinated clusters, dab pollen from a different apple variety onto the open
   flowers with a small brush or a picked flower. Apples need pollen from another variety,
   so pollen from the same tree does not count.
3. Repeat once, two days later.
4. Write the date. The page saves it and shows it again at harvest.

The page asks for 20 clusters per group, so that about 15 apples survive to harvest, and
explains why with the detection rates above.

### 2. Harvest card: cut and count

1. Pick one apple from each threaded cluster.
2. Cut each apple across the middle, through the seed star.
3. Count every full, dark seed. Do not count flat white ones.
4. Tap the count for each apple into the matching group. A photo can be attached as a record,
   but the page does not read it.

### 3. Verdict

Three possible answers, in plain words:

- **Pollination is short.** The untouched apples have clearly fewer seeds. Shown with the
  two averages and "about N% of seeds missing".
- **No sign of a shortage.** Only given when there are enough apples to have caught a gap of
  1.5 seeds.
- **Cannot tell yet.** Too few apples or the groups overlap. If threaded clusters are left
  uncut, the page says how many more to cut. If none are left, it says how many to thread next
  spring. Two apples from one cluster are never counted, because they are not independent.

Rule for "short": the untouched group's mean is below the hand-pollinated group's mean with a
one-sided permutation test at p below 0.05. This is the rule the detection rates above were
measured with. The rule for "no sign" is left to the builder, within the limits below.

Below the verdict: what a grower can do, taken only from the Nature paper (keep native bee
hives, leave nesting places, do not spray during bloom), and what the check cannot tell them.

### 4. Replay a real orchard

A button picks one orchard and year from the Reading 400 data, shows its seed counts as if a
grower had entered them, and runs the same verdict code. The visitor can change how many
apples are cut and watch the verdict become less certain. This is the one-minute demo.

### 5. The evidence

A section that computes the table under "What has been tested already" in the browser from
the bundled data files, with the pass marks shown first, the failures included, and the limits
listed: mostly commercial orchards, one human-scored shape grade, no smallholder data, false
alarms measured only for small groups.

### Technical calls (mine)

- Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies.
- The two Reading CSV files are bundled with attribution and licence.
- Hosted on GitHub Pages from the public repository.
- Counts saved in the browser's local storage only.
- One test script, run with Node, that checks the statistics functions reproduce the numbers
  in this document from the bundled data.
- The verdict code and the evidence code share the same functions, so the demo and the tests
  cannot drift apart.

## Left to the builder

- Look and layout, wording on the cards, and the pictures for each step (drawn, not photos of
  people).
- The exact rule for "no sign of a shortage", as long as it is tested on the Reading data and
  its error rates are shown.
- A false-alarm rate for 10 and 15 apples, by resampling with replacement, reported with that
  caveat.
- Whether the replay picks orchards at random or from a list.
- The final name.

## Plan to the deadline

| When (Pacific) | What | Who |
|---|---|---|
| Thu 31 Dec, before 8:59 PM | Finalize team and track, join the contest Discord | Matthew |
| Fri 1 Jan | Build the page, the tests and the evidence section | Claude |
| Fri 1 Jan | Buy about 20 apples of two varieties, film cutting and counting | Matthew |
| Sat 2 Jan morning | README with sources, limits and AI disclosure; publish after Matthew's yes | Claude, Matthew |
| Sat 2 Jan midday | Video under 3 minutes: the problem, the replay, the failed tests, the limits | Claude builds visuals, Matthew records voice |
| Sat 2 Jan by 6 PM | Upload to YouTube, fill in Devpost, submit | Matthew |

## Not checked

- Whether other entries attempt something similar. The project gallery is hidden.
- Whether a phone tool for pollination shortage already exists. A brief search found none.
- Whether extension services in Nepal already teach a seed-count check.
- The contest's position on AI tools. No page mentions it.
