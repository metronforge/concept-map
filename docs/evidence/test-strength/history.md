# Test-strength research history

Archived on 5 December 2026. The [current summary](README.md) supersedes
this chronological narrative and its preliminary recommendations. Statements
about unfinished work describe the point when each slice was added.

## Rerun chronology

Partial result of the research on how strong the unit tests are. Raw Stryker
reports stay in `.cache/test-strength/` and are not committed.

**Current rerun: four of four mutation groups measured; all 396 undetected
mutants reviewed by hand (364 survivors and 32 without coverage).**
**Six parser mutants have inconclusive runner errors.** See
[the schema, colour and URL baseline](mutation.md) and
[the composition and selection baseline](composition.md) for counts,
classifications, examples and reproduction commands. The latter identifies
an original-code unit mismatch in internal overlap-contact gaps, found by
survivor classification and fixed in #218. Its numbers were measured before
that fix; the author has authorized continued research. A [partial checker baseline](checker-domain.md) adds 74 mutants across the
coordinate-domain and checker-option modules: 63 killed and eleven survivors,
all reviewed. Two survivors expose a negative test accepting a later geometry
exception after threshold validation is removed. The [node-overlap baseline](checker-overlaps.md)
adds 32 mutants: 30 killed, one vertical-boundary survivor and one equivalent
uncovered replacement, both manually reviewed. The [hard-defect and contact baseline](checker-contacts.md) adds 84 mutants:
all 57 contact mutants and all 27 hard-check mutants were killed. No survivors
need classification in this slice. The [full-report and description baseline](checker-report.md)
adds 60 mutants: 50 killed, nine survived and one uncovered. All ten undetected
mutants are reviewed: six unread messages, two missing contact-filter oracles
and two untested disconnected-route description cases. The [arrow-route baseline](checker-routes.md) adds 116 mutants:
107 killed and nine survived, all reviewed. Two are equivalent, four expose
untested input partitions and three lack numeric depth oracles. The [hint-checker baseline](checker-hints.md)
adds 162 mutants: 143 killed, eighteen survived and one uncovered, all reviewed.
Seventeen expose missing input partitions and two change unread message suffixes.
The [stated-relation checker baseline](checker-relations.md) adds 157 mutants:
128 killed, 25 survived and four uncovered. All 29 are reviewed: three equivalent,
seventeen untested input partitions and nine unread messages. The [path-grammar baseline](checker-path.md) adds 125 mutants: 108 killed, three
timed out, eight survived and six runner errors. All eight survivors expose
missing input partitions; all ten requested checker modules now have fresh runs.
The [relation measurements and bookkeeping baseline](relation-foundations.md) adds
49 mutants across three modules: 41 killed, seven survived and one uncovered.
All eight are reviewed: seven untested input partitions and one unread message.
The [relation selection baseline](relation-selection.md) adds 77 mutants: 54 killed,
nineteen survived and four uncovered. All 23 are reviewed: four equivalent, nine
untested input partitions, eight unread messages and two missing result oracles.
The [proof-source preservation baseline](relation-proof-source.md) adds 58 mutants:
51 killed, six survived and one uncovered. All seven are reviewed: two missing
lane-preservation oracles and five untested primitive or array/object partitions.
The [relation proof-support baseline](relation-support.md) adds 67 mutants:
52 killed, eleven timed out, three survived and one uncovered. All four
undetected replacements expose untested proof-row input partitions. Six relation
modules had fresh runs. The [stated-relation row compiler baseline](relation-rows.md)
adds 143 mutants: 134 killed, eight survived and one uncovered. All nine are
reviewed: seven missing row-tag/tier oracles, one untested missing-size branch
and one unread diagnostic. Seven relation modules had fresh runs. The [same-rank and lane row baseline](relation-structure.md)
adds 75 mutants: 56 killed, two timed out and seventeen survived, all reviewed.
Fifteen lack independent candidate-padding or row-metadata oracles; two expose
untested equality or exterior-empty-band partitions. Eight relation modules now
had fresh runs. The [relation solver wrapper baseline](relation-solve.md) adds
80 mutants: 62 killed, two timed out, thirteen survived and three uncovered.
All sixteen are reviewed: ten untested input/outcome partitions and six missing
first-result preservation oracles. Nine relation modules had fresh runs. The [certificate and placement baseline](relation-certificate-placement.md)
adds 330 mutants: 236 killed, two timed out, 90 survived and two uncovered.
All 92 are reviewed: 21 equivalent, 65 untested input partitions, five missing
oracles and one unread message. Eleven relation modules had fresh runs. The [axis solving and model construction baseline](relation-axis-model.md) adds
321 mutants: 240 killed, 22 timed out, 54 survived and five uncovered. All 59
are reviewed: eleven equivalent, fourteen untested input partitions, 32 missing
oracles and two unread messages. All thirteen requested relation modules now
have fresh runs, completing the fourth mutation group under the author's
eight-iteration wrap-up limit. The
[full-pipeline corpus survey](pipeline.md) now records 140 attempts,
136 checked drawings and four explicit rejections, with 29 drawings retaining
hard defects. The [public-input check inventory](inputs.md) now documents
eight input paths against six check categories, with 20 focused observations.
The [assertion audit](snapshots.md) now counts 220 unit-test files and samples
eight assertion sites against the first 22 fresh survivors. The
[composition assertion sample](snapshots-composition.md) adds ten sites against
the next 51 undetected mutants; 36 replay comparisons demonstrate unchecked
penetration gaps despite passing selected-field assertions. The [checker and relation assertion sample](snapshots-checker-relations.md) adds
eight sites, bringing the total to 26 across all four groups. Three reviewed
survivors illustrate missing boundary inputs and nonempty lane-preservation
oracles; no sampled assertion needs deletion. The [layout invariant inventory](invariants.md) now distinguishes 21 properties:
ten drawing/input checks, six comparisons, three witness checks and two gaps.
Player/model and colour promises are outside that inventory. The [mutation-cost comparison](mutation-cost.md) measures all three cheaper
modes: changed files 23.23 s, incremental reuse 122.73 s and string exclusion
835.19 s, against a 1049.43 s full group run. String exclusion hides four
validation gaps as well as six unread messages; all 31 additionally enabled
call deletions are killed. The controlled interaction experiment remains
unfinished. The first
[MC/DC decision audit](mcdc.md) records both URL-policy condition pairs in
existing tests. The [mixed-hint dispatch audit](mcdc-composed.md) records
four of five logical-flag independence obligations; the free-hint pair is
missing, corroborating a surviving composition mutant. Other requested
decisions still need analysis. The [joint drawing safety audit](mcdc-safety.md)
finds all three outer-condition independence pairs in direct tests; a surviving
measurement-input mutant illustrates the limits of those pairs.
The [preference preservation audit](mcdc-preferences.md) finds one of three
feasible filter-condition pairs in existing tests; strength and kind exclusions
are missing, corroborating three survivors. Two path guards are fixed by the
checker producer contract.
The [arrow-route audit](mcdc-routes.md) records eight condition obligations
across six decisions, all with existing witnesses. Four decisions have a single
condition. The two compound callbacks use masking pairs with explicit skipped
operands; exact attachment-tolerance equality is absent from the trace.
The [SVG path parser audit](mcdc-path.md) records ten of eleven condition
obligations across five compound decisions. Repeated arguments after a
non-moveto command have no existing independence witness.
The [contact tolerance audit](mcdc-contacts.md) records four of five condition
obligations across three decisions. Summed uncertainty overflow lacks an existing
independence witness; a separate probe confirms correct rejection. Neither exact
interval-band boundary occurs in the trace.
The [semantic reference audit](mcdc-references.md) records twelve of thirteen
condition obligations across five compound decisions. Agreeing repeated required
sides lack an existing independence witness, corroborating a surviving mutant.
Complete dispatch pairs still leave invalid-reference input partitions untested.
The [schema refinement audit](mcdc-schema.md) finds three custom single-condition
decisions, all with existing true/false witnesses. No compound callback is present;
complete Boolean pairs still leave fraction and axes boundaries unobserved.
The [existing hint-pair inventory](interactions.md) records 110 of 448 nominal
kind/strength/engine/direction cells exercised at the placement boundary.
Seven kind pairs are entirely absent. The [controlled seven-pair experiment](controlled-interactions.md)
adds 112 research cells: 96 comparable returned drawings, 16 existing required-side
capability refusals and no changed verdicts or diagnostic reasons. No hard defects
or new refusals occur. Free verdicts stay unknown; this does not prove their
rank-exclusion behavior. Existing regression-test coverage remains 110/448.
Nothing here changes a threshold or rewrites a test.

The figures and recommendations below are **historical partial results from
before the 4 December validation merges**, retained for comparison. They are
not the current baseline or a completed recommendation for the author.

## Pre-4-December measurements

The following measurements excluded static mutants and used older sources.
They are retained for comparison, not as the current baseline.

## 1. Mutation baseline

Totals over 27 files: 2130 mutants, 1762 killed, 37 timed out, 307 survived,
24 without coverage. Score (killed + timed out) / all: **84.5%**.

Commands (run after `npm run build`; the sandbox needs `dist/`):

```sh
npx stryker run --mutate "src/layout/stages/{report,hard-check,contacts,node-overlaps,relation-check,hints}.ts" --reporters clear-text,json --coverageAnalysis perTest --ignoreStatic --concurrency 4 --timeoutMS 20000
npx stryker run --mutate "src/layout/relations/stated-*.ts,src/layout/place-relations.ts,src/layout/relation-selection.ts" ...
npx stryker run --mutate "src/layout/{place-with-hints,select-sketch,sketch-preferences,joint-safety,inspect-routes,routing-defects}.ts" ...
npx stryker run --mutate "src/schema/references.ts,src/color/check.ts" ...
```

Run time on a 4-core container, whole suite as the test set: schema and
colour 19 min, stage composition 29 min, checker 24 min, relation stage 46 min.
Each run starts with a 2 minute dry run. The relation stage is the slowest
because it has 1102 mutants. A run only survives if the session stays active.

| Module                                    | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ----------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `layout/stages/hints.ts`                  |     162 |    143 |         0 |       18 |           1 |  88.3% |
| `layout/stages/node-overlaps.ts`          |      32 |     29 |         0 |        2 |           1 |  90.6% |
| `layout/stages/relation-check.ts`         |     157 |    124 |         0 |       29 |           4 |  79.0% |
| `layout/stages/contacts.ts`               |      57 |     57 |         0 |        0 |           0 | 100.0% |
| `layout/stages/hard-check.ts`             |      24 |     24 |         0 |        0 |           0 | 100.0% |
| `layout/stages/report.ts`                 |      43 |     35 |         0 |        8 |           0 |  81.4% |
| `layout/place-relations.ts`               |     102 |     80 |         2 |       19 |           1 |  80.4% |
| `layout/relation-selection.ts`            |      77 |     54 |         0 |       19 |           4 |  70.1% |
| `layout/relations/stated-axis.ts`         |     178 |    126 |        16 |       31 |           5 |  79.8% |
| `layout/relations/stated-certificate.ts`  |     130 |     89 |         0 |       40 |           1 |  68.5% |
| `layout/relations/stated-measurements.ts` |      33 |     27 |         0 |        5 |           1 |  81.8% |
| `layout/relations/stated-proof-source.ts` |      58 |     51 |         0 |        6 |           1 |  87.9% |
| `layout/relations/stated-rows.ts`         |     143 |    134 |         0 |        8 |           1 |  93.7% |
| `layout/relations/stated-solve.ts`        |      80 |     64 |         0 |       13 |           3 |  80.0% |
| `layout/relations/stated-support.ts`      |      67 |     50 |        11 |        5 |           1 |  91.0% |
| `layout/relations/stated-model.ts`        |     143 |    111 |         5 |       27 |           0 |  81.1% |
| `layout/relations/stated-parts.ts`        |       3 |      3 |         0 |        0 |           0 | 100.0% |
| `layout/relations/stated-structure.ts`    |      75 |     55 |         2 |       18 |           0 |  76.0% |
| `layout/relations/stated-types.ts`        |      13 |     12 |         0 |        1 |           0 |  92.3% |
| `layout/inspect-routes.ts`                |      99 |     84 |         0 |       15 |           0 |  84.8% |
| `layout/joint-safety.ts`                  |      31 |     30 |         0 |        1 |           0 |  96.8% |
| `layout/place-with-hints.ts`              |      78 |     77 |         0 |        1 |           0 |  98.7% |
| `layout/routing-defects.ts`               |      44 |     34 |         0 |       10 |           0 |  77.3% |
| `layout/select-sketch.ts`                 |      44 |     41 |         0 |        3 |           0 |  93.2% |
| `layout/sketch-preferences.ts`            |      33 |     24 |         0 |        9 |           0 |  72.7% |
| `color/check.ts`                          |      20 |     17 |         0 |        3 |           0 |  85.0% |
| `schema/references.ts`                    |     204 |    187 |         1 |       16 |           0 |  92.2% |

Survivors by kind of change (all 307): string literal 98, conditional
expression 81, method expression 21, arrow function 20, array declaration 17,
arithmetic operator 16, equality operator 16, logical operator 14, other 24.

**Classification is by kind of mutation, not a manual review of each
survivor.** Reading it: about a third (string literals) are most likely
messages or labels no test reads. About a quarter (conditional expressions)
are untested branches or equivalent mutants. Sorting the 307 into equivalent /
untested branch / snapshot / missing oracle by hand is still to do.

Weakest files: `stated-certificate.ts` 68.5%, `relation-selection.ts` 70.1%,
`sketch-preferences.ts` 72.7%, `stated-structure.ts` 76.0%,
`routing-defects.ts` 77.3%, `relation-check.ts` 79.0%. The strongest checker
parts (`contacts.ts`, `hard-check.ts`) are at 100%.

## 2. Oracle on every example (partial)

`check(source, layout(source))` on the 11 examples and 23 book maps, two
engines, natural width and 24 em: 124 runs, 22 with hard defects (dagre 20 of
62, elk 2 of 62: `coffee` and `door` at 24 em). This runs `layout` alone,
without `refine`, so label and number defects may be removed later in the
pipeline; the figures are raw. The invariant inventory (promised / with oracle)
is not written yet.

## 5. Snapshot audit (counts only)

887 test blocks in 214 files (1827 cases with parameterised tests). Exact
number assertions `toBe(<number>)`: 148. `toEqual({…})` on objects: 106.
`toBeCloseTo`: 25. Property tests (`fc.property`): 55. No snapshot files. Not
yet sampled against the survivors.

## Unit test budget

The fast unit suite must finish within 60 seconds (`npm test` fails
otherwise). Nine slow files are named `*.slow.test.ts` and run with
`npm run test:slow`; CI runs both. Measured on a free 4-core container: fast
suite 37 s (1631 tests), slow suite 48 s (196 tests). Before the split the
whole suite took 78 s. Mutation testing uses both (`vitest.all.config.ts`).

## Recommendation (for the author to decide)

1. A mutation score floor for the checker modules: 80% would pass everything
   but `relation-check.ts` (79.0%) today; raise it after the first fixes.
2. Add tests for the weakest files above before adding a floor for them.
3. Do not rewrite tests yet: the manual classification of survivors is needed
   first, so the rewrite targets are chosen from evidence.
