# Seed Check

A phone web page that tells an apple grower whether their trees are getting enough
pollination. The grower cuts apples, counts the seeds, and compares apples from flowers
they pollinated by hand with apples from flowers they left alone.

Built from scratch for HackTheCure (Nutrition and Food Security track),
27 December 2026 to 2 January 2027.

## The problem

A tree that gets too few insect visits still makes apples, so a pollination shortage is
invisible. In ten smallholder villages in Jumla, Nepal, insect pollinators were responsible
for 44% of farming income and more than 20% of vitamin A, folate and vitamin E intake.
Only 3% of people there met their vitamin A requirement. Apples and beans are the two main
cash crops, and pollinators are declining
([Timberlake and others, Nature, 2026](https://doi.org/10.1038/s41586-026-10421-x)).
The same paper notes that without seed measurements nobody knows which flower visitors
truly pollinate.

## Who it helps, and how

The first user is an extension worker or farmer-group leader in a smallholder apple area.

1. **Spring.** Tie two colours of thread on flower clusters. Hand-pollinate one colour with
   pollen from a different variety. Leave the other colour alone.
2. **Harvest.** Cut one apple per cluster across the middle and count the seeds. Tap each
   count into the page.
3. **Answer.** The page says one of three things: pollination is short, no sign of a
   shortage, or cannot tell yet.

If pollination is short, the page lists what the Nature paper names: native bee hives,
nesting places, and fewer pesticides with none during bloom.

The path to health is: see the shortage, act on it, protect the income and the nutrients
that depend on pollinators. Seed Check does the first step only. It has not been shown to
improve anyone's income or diet.

## Try it

Open the page, choose **Does it work?** and press **Try it on a real orchard**. It loads the seed counts researchers
recorded in one real UK orchard and runs the same check. Move the slider to cut fewer
apples and watch the answer become less sure.

To run it yourself:

```bash
python3 -m http.server 8123
```

Then open http://localhost:8123. There is nothing to install and no build step.

## The evidence

Every number below is computed from two open University of Reading datasets, both in the
page and in the tests. Each pass mark was written down before the result was seen
(`docs/test-rules.txt`). Failures are shown with the passes.

| Question | Pass mark | Result | |
|---|---|---|---|
| Does seed count tell unpollinated apples from hand-pollinated ones? | AUC 0.70 | 0.92 | passes |
| Does one apple's seed count tell an untouched apple from a hand-pollinated one? | AUC 0.70 | 0.65 | fails |
| Does the shape grade? | AUC 0.70 | 0.61 | fails |
| Does width? | AUC 0.70 | 0.58 | fails |
| Does weight? | AUC 0.70 | 0.56 | fails |
| In how many orchards and years do unpollinated apples have fewer seeds? | none set | 58 of 58 | |
| In how many studies do untouched apples have fewer seeds than hand-pollinated ones? | none set | 16 of 19 | |
| Can an orchard's own seed count show a shortage, with no hand-pollinated apples? | rank correlation -0.5 or stronger | -0.33 | fails |
| Are there fewer apples at harvest when flowers are left to insects? | true in 70% of studies | 10 of 17 | fails |
| Are there fewer young fruit? | true in 70% of studies | 14 of 15 | passes |

What the failures changed:

- The project began as a fruit-shape check. Shape failed, so the check uses seeds.
- A shortcut without hand pollination failed, so the comparison group is required.
- Harvest numbers failed, so the page never promises more apples.
- One apple alone cannot tell untouched from hand-pollinated (0.65), so the check compares
  the averages of two groups and asks for 15 apples in each.

How many apples to cut, from drawing apples at random out of real orchards:

| Apples per group | Real shortage caught | Orchards that could be used | False alarm |
|---|---|---|---|
| 5 | 41% | 25 of 25 | 4% |
| 10 | 71% | 25 of 25 | 4% |
| 15 | 92% | 9 of 25 | 4% |

A real shortage here is a gap of 1.5 seeds or more. Only 9 orchard-years have 15 apples in
both groups, so the 92% is weak. The steadier figure uses every apple (about 16 per group):
the answer was "pollination is short" in 21 of the 25 orchard-years with a real shortage,
and in none of the 17 with a gap under half a seed.

Run the tests:

```bash
node --test
```

## Limits

- Most orchards in the data are commercial. No smallholder orchard data was found.
- Tested on apples only. Pumpkins, beans, mustard and buckwheat matter more for vitamins
  and are the next crops to test.
- The shape grade is one person's 1-to-4 score on UK apples. Shape may matter in other fruit.
- False-alarm rates for 10 and 15 apples reuse apples, because orchards have about 16 per group.
- The false-alarm rate assumes all apples are entered before the answer is read. Checking
  after every apple and stopping at the first alarm raised it to about 11% in a simulation.
- The pass marks are in `docs/test-rules.txt`. The 1.5-seed gap and the 15-apple rule are
  this project's own choices and were not fixed beforehand.
- The bundled data has 30 studies from 13 countries; 19 of them report seeds for both
  untouched and hand-pollinated apples.
- The real check takes a season. It has not been tried by growers.
- English only. A translation needs a native speaker's check.
- Seeds are counted by eye. The page does not read photos.

## How it is built

Plain HTML, CSS and JavaScript with no dependencies.

- `stats.js`: the maths (AUC, rank correlation, permutation test).
- `evidence.js`: the tests on the open data.
- `verdict.js`: the three-answer rule.
- `app.js`, `index.html`, `style.css`: the page.
- `tests/`: 24 checks, including that the code reproduces every number in the tables above.
- `docs/`: the design, the build plan and the pass marks.

Counts stay in the browser on the grower's device. Nothing is sent anywhere.

## Sources

- Timberlake and others (2026). Pollinators support the nutrition and income of vulnerable
  communities. Nature. https://doi.org/10.1038/s41586-026-10421-x
- Garratt and others, University of Reading. https://doi.org/10.17864/1947.000400 (CC BY 4.0)
- Garratt and others, University of Reading. https://doi.org/10.17864/1947.314 (CC BY 4.0)

Details are in `data/SOURCES.md`.

## AI disclosure

AI tools (Claude) helped with research, and wrote much of the code and text under the
author's direction.

## Licence

Code: MIT. Data: Creative Commons Attribution 4.0, credited above.
