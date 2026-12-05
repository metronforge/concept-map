# Test strength

Research completed on 5 December 2026; production behavior is unchanged.
All four mutation groups were rerun with both unit suites and static mutants.
The results favor independent output checks and missing input partitions;
none of the 396 manual reviews identifies a snapshot assertion as the cause.
Raw reports and scripts remain in `.cache/test-strength/`; each linked report
contains reproduction commands, run times, manual classes and limitations.
Earlier figures and the run chronology are in [history](history.md).

## 1. Mutation baseline

2,598 mutants: 2,154 killed, 42 timed out, 364 survived, 32 uncovered and six
inconclusive parser runner errors. Score: **84.72%** excluding errors;
84.53% detected over all generated mutants. Timeouts count as detections,
not asserted mismatches. All 396 undetected mutants were reviewed individually:
49 equivalent, 212 untested input partitions, 94 missing oracles, 41 unread
messages and zero snapshot cases. Counts describe mutants, not distinct bugs.

Paths below are relative to `src/`. K/T/S/N/X = killed/timed out/survived/
uncovered/runner errors; classes E/U/O/M = equivalent/input gap/oracle/message.
Every row has zero snapshot cases. Score excludes runner errors. Links give the per-module review.

| Module                                                                      | Mutants | K/T/S/N/X     |   Score | E/U/O/M   |
| --------------------------------------------------------------------------- | ------: | ------------- | ------: | --------- |
| [color/check.ts](mutation.md)                                               |      20 | 17/0/3/0/0    |  85.00% | 0/1/1/1   |
| [render/url.ts](mutation.md)                                                |      27 | 24/0/3/0/0    |  88.89% | 1/2/0/0   |
| [schema/references.ts](mutation.md)                                         |     204 | 188/0/16/0/0  |  92.16% | 1/10/0/5  |
| [layout/routing-defects.ts](composition.md)                                 |      52 | 30/0/15/7/0   |  57.69% | 0/10/12/0 |
| [layout/inspect-routes.ts](composition.md)                                  |      99 | 84/0/15/0/0   |  84.85% | 2/9/4/0   |
| [layout/joint-safety.ts](composition.md)                                    |      31 | 30/0/1/0/0    |  96.77% | 0/1/0/0   |
| [layout/place-with-hints.ts](composition.md)                                |      78 | 77/0/1/0/0    |  98.72% | 0/1/0/0   |
| [layout/select-sketch.ts](composition.md)                                   |      44 | 41/0/3/0/0    |  93.18% | 1/1/1/0   |
| [layout/sketch-preferences.ts](composition.md)                              |      33 | 24/0/9/0/0    |  72.73% | 1/8/0/0   |
| [layout/stages/contact-inputs.ts](checker-domain.md)                        |      48 | 42/0/6/0/0    |  87.50% | 1/0/2/3   |
| [layout/stages/finite-domain.ts](checker-domain.md)                         |      26 | 21/0/5/0/0    |  80.77% | 0/3/0/2   |
| [layout/stages/node-overlaps.ts](checker-overlaps.md)                       |      32 | 30/0/1/1/0    |  93.75% | 1/1/0/0   |
| [layout/stages/contacts.ts](checker-contacts.md)                            |      57 | 57/0/0/0/0    | 100.00% | 0/0/0/0   |
| [layout/stages/hard-check.ts](checker-contacts.md)                          |      27 | 27/0/0/0/0    | 100.00% | 0/0/0/0   |
| [layout/stages/report.ts](checker-report.md)                                |      60 | 50/0/9/1/0    |  83.33% | 0/2/2/6   |
| [layout/stages/edge-routes.ts](checker-routes.md)                           |     116 | 107/0/9/0/0   |  92.24% | 2/4/3/0   |
| [layout/stages/hints.ts](checker-hints.md)                                  |     162 | 143/0/18/1/0  |  88.27% | 0/17/0/2  |
| [layout/stages/relation-check.ts](checker-relations.md)                     |     157 | 128/0/25/4/0  |  81.53% | 3/17/0/9  |
| [layout/stages/path-syntax.ts](checker-path.md)                             |     125 | 108/3/8/0/6   |  93.28% | 0/8/0/0   |
| [layout/relations/stated-measurements.ts](relation-foundations.md)          |      33 | 25/0/7/1/0    |  75.76% | 0/7/0/1   |
| [layout/relations/stated-parts.ts](relation-foundations.md)                 |       3 | 3/0/0/0/0     | 100.00% | 0/0/0/0   |
| [layout/relations/stated-types.ts](relation-foundations.md)                 |      13 | 13/0/0/0/0    | 100.00% | 0/0/0/0   |
| [layout/relation-selection.ts](relation-selection.md)                       |      77 | 54/0/19/4/0   |  70.13% | 4/9/2/8   |
| [layout/relations/stated-proof-source.ts](relation-proof-source.md)         |      58 | 51/0/6/1/0    |  87.93% | 0/5/2/0   |
| [layout/relations/stated-support.ts](relation-support.md)                   |      67 | 52/11/3/1/0   |  94.03% | 0/4/0/0   |
| [layout/relations/stated-rows.ts](relation-rows.md)                         |     143 | 134/0/8/1/0   |  93.71% | 0/1/7/1   |
| [layout/relations/stated-structure.ts](relation-structure.md)               |      75 | 56/2/17/0/0   |  77.33% | 0/2/15/0  |
| [layout/relations/stated-solve.ts](relation-solve.md)                       |      80 | 62/2/13/3/0   |  80.00% | 0/10/6/0  |
| [layout/place-relations.ts](relation-certificate-placement.md)              |     102 | 80/2/19/1/0   |  80.39% | 4/10/5/1  |
| [layout/relations/stated-certificate.ts](relation-certificate-placement.md) |     228 | 156/0/71/1/0  |  68.42% | 17/55/0/0 |
| [layout/relations/stated-axis.ts](relation-axis-model.md)                   |     178 | 128/17/28/5/0 |  81.46% | 11/6/14/2 |
| [layout/relations/stated-model.ts](relation-axis-model.md)                  |     143 | 112/5/26/0/0  |  81.82% | 0/8/18/0  |

Composition was measured before the overlap-gap fix in #218; later checker and
relation slices were measured after it. All 32 stored module sources still
match this checkout. The slices are a staged baseline, not one simultaneous run.

## 2. Invariants and input boundaries

| Survey                                                   | Counted result                                                                                               | Evidence                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| Layout promises                                          | 21: ten drawing/input oracles, six comparisons, three witness checks, two gaps                               | [Inventory](invariants.md)     |
| Full `layout` → `refine` corpus, both engines and widths | 140 attempts, 136 checked drawings, four source rejections; 29 drawings with 263 hard defects                | [Pipeline](pipeline.md)        |
| Hard defects                                             | 218 label/number contacts, 45 line/box contacts; zero overlaps, route defects or broken required constraints | [By kind](pipeline.md#results) |
| Public inputs                                            | Eight paths × six check categories; 20 focused observations; no resource caps                                | [Boundary table](inputs.md)    |

The two oracle gaps are minimum-cost label placement and returned `free`-hint
rank exclusion. Comparisons and certificates cannot all be checked on a single
drawing. Book 2.1's arrow to a frame is allowed by the format and renderer but
rejected by reference validation; its four comparison copies are labeled in
the corpus. Browser-font acceptance and player/color promises are outside this
layout survey; corpus failures are measured limitations, not new regressions.

## 3. Hint interactions

| Measurement                       | Covered                                                | Failing or changed outcomes                                                                                                  | Evidence                                 |
| --------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Existing placement-boundary tests | 110/448 nominal cells; seven kind pairs absent         | Inventory is execution coverage, not a failure experiment                                                                    | [Inventory](interactions.md)             |
| Controlled seven absent pairs     | 112 cells / 448 attempts; 96 comparable joint drawings | Zero new refusals, hard cases, false required verdicts or changed verdicts/reasons; 16 existing Dagre required-side refusals | [Experiment](controlled-interactions.md) |

These compatible minimal maps do not reproduce interference. Free verdicts
remain unknown in 48 joint observations; unchanged nulls prove no preservation.
No controlled book-map experiment or increase in regression coverage is claimed.

## 4. Compound decisions

Pairs are existing execution witnesses, not proof that assertions kill mutants.
Reports distinguish logical-flag, unique-cause and masking obligations.

| Decision                  | Witnessed / feasible conditions | Missing distinction                                         | Evidence                           |
| ------------------------- | ------------------------------: | ----------------------------------------------------------- | ---------------------------------- |
| URL scheme                |                             2/2 | Internal-space preprocessing still untested                 | [URL](mcdc.md)                     |
| Mixed-hint dispatch       |                             4/5 | Free flag alone changes dispatch                            | [Dispatch](mcdc-composed.md)       |
| Joint safety              |                             3/3 | Measurement input remains a separate gap                    | [Safety](mcdc-safety.md)           |
| Honored preference filter |                             1/3 | Strength and kind; two path flags infeasible                | [Preferences](mcdc-preferences.md) |
| Arrow route decisions     |                             8/8 | Exact tolerance equality absent                             | [Routes](mcdc-routes.md)           |
| Path parser               |                           10/11 | Repeated non-moveto arguments                               | [Parser](mcdc-path.md)             |
| Contact tolerance         |                             4/5 | Summed uncertainty overflow; exact band boundaries absent   | [Contacts](mcdc-contacts.md)       |
| Reference checks          |                           12/13 | Agreeing repeated required sides                            | [References](mcdc-references.md)   |
| Schema refinements        |                             3/3 | Single-condition callbacks; fraction/axes partitions absent | [Schema](mcdc-schema.md)           |

## 5. Assertion audit

| Scope                                                | Result                                                                                                                           | Evidence                                                                                     |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 220 unit files                                       | 146 numeric literals, 108 object literals, 432 array literals, 25 approximate comparisons, 55 properties, zero snapshot matchers | [Syntax scan](snapshots.md)                                                                  |
| 26 sampled assertion sites, all four mutation groups | Retain all sampled examples; add independent oracles and input partitions                                                        | [Composition](snapshots-composition.md), [checker/relations](snapshots-checker-relations.md) |

Translation invariance can preserve the same wrong boundary verdict; JSON
round-trip equality cannot establish that populated lanes survived recording.
The sample is deliberate, not an estimate of defective assertions in the suite.

## Findings and proposed follow-ups

- Most misses are input partitions (212) or output-oracle gaps (94), including
  fields shared between producers and checkers; more example assertions alone
  would leave those distinctions unchecked.
- Complete Boolean execution pairs can coexist with missing token, numeric or
  preprocessing inputs. Mutation and MC/DC answer different questions.
- Zero snapshot-class reviews and 26 useful sampled sites support extending
  inputs and independent checks, rather than deleting exact-value assertions.

## Recommendation and follow-up issues for the author

Keep full mutation runs off the per-PR critical path. On one group, the full
seed took 1049.43 s (229 killed/22 survived); changed-file mode took 23.23 s
(24/3); incremental after a temporary rename took 122.73 s (229/22, 247/251
reused). Excluding strings took 835.19 s (176/12), hiding four validation gaps
and six unread messages; 31 additional call deletions were killed. Use strings
in report-only changed-file/incremental feedback; run complete groups weekly
and before release on the author's laptop. [Cost method and caveats](mutation-cost.md).

| Proposed separate issue                                      | Evidence and acceptance requirement                                                                                                                                                                                                                                          |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strengthen checker boundary oracles                          | Vertical overlap equality survives; add independent fast-check geometry predicates and exact tolerance partitions; preserve existing bands ([overlaps](checker-overlaps.md), [contacts](mcdc-contacts.md))                                                                   |
| Check certificate source preservation and candidate metadata | Lane erasure, row tags and flags survive; generate populated lanes, tamper related fields together and compare independently rebuilt rows ([proof source](relation-proof-source.md), [certificate](relation-certificate-placement.md), [axis/model](relation-axis-model.md)) |
| Cover hint preservation and dispatch partitions              | Seven pairs absent; free exclusion unobservable; add fast-check interactions and the missing dispatch/preference independence pairs ([interactions](controlled-interactions.md), [dispatch](mcdc-composed.md), [preferences](mcdc-preferences.md))                           |
| Define input trust checks                                    | Boundary checks differ and caps are absent; implement the accepted frame-endpoint policy and decide shared validation/caps ([inputs](inputs.md))                                                                                                                             |
| Expand parser, reference and metric input partitions         | Generate numeric/separator forms, all reference positions and every metric record; add MC/DC for changed compound guards ([parser](checker-path.md), [references/color](mutation.md))                                                                                        |
| Make mutation feedback reliable and affordable               | Investigate six worker errors; retain static mutants/both suites; use measured cheap modes as reports ([parser errors](checker-path.md), [cost](mutation-cost.md))                                                                                                           |
| Calibrate test and mutation gates                            | Use a fixed reference runner and per-test duration trends rather than portable wall-clock claims; review equivalents/errors before any per-module mutation floor                                                                                                             |

No numeric mutation floor is recommended yet: runner errors, equivalent mutants
and shared-oracle gaps make an aggregate gate misleading. Retain the existing
60 s unit budget pending the author's decision. This iteration ran
1,733 fast tests in 14.2 s including startup; historical free four-core times were 37 s fast and
48 s slow. A fresh CI duration was not obtained; it remains an explicit gap.
Require fast-check properties and MC/DC for compound conditions in follow-ups.
The internal overlap-gap defect was found by survivor classification and fixed
separately in #218. No sampled test needs deletion. No production changes,
test rewrites, thresholds or follow-up issues are created by this report.
