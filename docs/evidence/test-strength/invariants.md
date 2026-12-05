# Layout invariant inventory

Measured on 4 December 2026. This inventories **21 layout and input-integrity
properties** from the architecture, the accepted layout decisions and the
public layout contract. It counts obligations, not test cases: one property
can need several assertions. It does not inventory player state, DOM lifecycle,
escaping or colour promises. Those remain outside this inventory's count.
The separate [input-boundary inventory](inputs.md) records which public paths
actually invoke validation; an available oracle does not mean every path uses it.

## What can be checked

Of 21 properties, **10 have drawing or input oracles**, **six need comparisons
between executions or drawings**, and **three need solver witnesses or candidate
records**. **Two have no independent oracle located**. Thus 19 have at least
an applicable check, but only ten can be judged from source and one arbitrary
drawing. This is availability, not measured mutation strength or complete test
coverage. Names below are functions under `src/layout/` unless stated otherwise.

The promises come from [architecture invariants](../../ARCHITECTURE.md#6-invariants),
[layout validity and determinism](../../adr/0011-source-map-and-layout.md),
[stage invariants and amendments](../../adr/0025-layout-pipeline.md),
[two-sided bounds](../../adr/0027-two-sided-relation-bounds.md),
[exact objectives](../../adr/0028-exact-placement-objectives-and-equalities.md),
[sketch acceptance](../../adr/0029-preferred-sketch-placement.md) and
[the public layout contract](../../LAYOUT.md). The table separates a promised
check from a universal guarantee of clean geometry: non-strict layout can return
reported contacts, and required pins can intentionally preserve overlaps.

### Drawing and input oracles: ten

| Property                                                                                          | Oracle and limits                                                                                                                                       | Existing unit evidence under `test/unit/`                                                       |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Returned layout is structurally valid and has valid references                                    | `ResolvedMapSchema` and `validateReferences` from schema; neither proves drawing quality                                                                | `layout/layout.test.ts`, `layout/references.test.ts`                                            |
| Node boxes do not overlap                                                                         | `stages/node-overlaps.ts`: `nodeOverlaps`; overlap must exceed 1/128 unit on both axes                                                                  | `report/node-overlaps.test.ts`                                                                  |
| Lanes contain their nodes and remain ordered and disjoint                                         | `stages/constraints.ts`: `checkConstraints`; this is lane containment, not arbitrary frame containment                                                  | `layout/constraints.test.ts`, `layout/lane-rank-properties.test.ts`                             |
| Required pin, same-rank, side and stated relation hints hold on the returned drawing              | `stages/hints.ts`: `checkHints`; required `free` is excluded here and listed below                                                                      | `layout/pin-check.test.ts`, `layout/side.test.ts`, `layout/relation-required-contracts.test.ts` |
| Arrow text has no hard contact with labels, lines or boxes; remaining contacts are reported       | `check().labels`, independently measured with contact bands                                                                                             | `report/check.test.ts`, `report/uncertainty.test.ts`                                            |
| Step numbers have no hard contact with text, boxes or each other; remaining contacts are reported | `check().steps`; node numbers intentionally sit on their own box                                                                                        | `report/check.test.ts`, `layout/number-placement.test.ts`                                       |
| Lines and self-loops do not cross unrelated boxes; remaining contacts are reported                | `check().lines.boxes`                                                                                                                                   | `layout/self-transitions.test.ts`, `report/check.test.ts`                                       |
| Arrows draw a connected line, reach their endpoint boxes and avoid penetrating those boxes        | `stages/edge-routes.ts`: `routeDefects`, also `check().routes`; endpoint tolerance is 0.4 em                                                            | `report/edge-routes.test.ts`                                                                    |
| Drawn coordinates remain finite and supported, and paths consume valid SVG grammar                | `stages/finite-domain.ts`: `requireFiniteDrawing`; `stages/path-syntax.ts`: `parsePath`; invoked while `check` builds shapes, throwing on invalid input | `report/finite-geometry.test.ts`, `layout/path-syntax.test.ts`                                  |
| A drawing preserves source node/edge identities and edge endpoints                                | `stages/drawn.ts`: `sameStructure`, invoked by `check`; does not compare all semantic text or metadata                                                  | `report/check.test.ts`, `report/finite-geometry.test.ts`                                        |

### Comparisons: six

| Property                                                                                                          | Applicable check and limits                                                                                                                          | Existing unit evidence under `test/unit/`                                 |
| ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Equal input and engine version give equal output; stages are deterministic                                        | Repeat and compare output; `check` repeat equality covers only reporting, not every stage                                                            | `layout/layout.test.ts`, `layout/problem.test.ts`, `report/check.test.ts` |
| Refinement preserves node boxes and the view box                                                                  | Compare those fields before and after `refine`                                                                                                       | `layout/label-placement.test.ts`, `layout/refine.test.ts`                 |
| Reporting is independent of proposer claims and saved measurements                                                | Fresh `check(source, drawing, options)`; change/remove saved measurements and compare; this does not prove absence of all side effects               | `report/hard-check.test.ts`, `report/uncertainty.test.ts`                 |
| Scaling drawing and text together preserves report                                                                | Scale geometry and text size, then compare reports; existing property covers book drawings, not arbitrary hinted sources                             | `report/check.test.ts`                                                    |
| Sketch selection preserves required hints, hard contacts, crossing/order counts and honoured relation preferences | `safeJointSketch`, `measureSketch`, `compareSketches`, `losesPreferences`; needs both candidate drawings and acceptance context, not just the winner | `layout/joint-safety.test.ts`, `layout/select-sketch.slow.test.ts`        |
| Dropping a rejected preferred hint leaves no residual constraints or damage to other hints                        | Compare with the hint removed and check remaining verdicts; no general reusable oracle found; existing tests exercise particular combinations        | `layout/relation-atomic.test.ts`, `layout/relation-priority.test.ts`      |

The last row records the task's intended regression property. A dropped hint
need not be false in the final drawing: diagnostics describe a proposal,
whereas geometry can satisfy a preference incidentally. Neither diagnostic
presence alone nor identical overall defect counts prove atomic rejection.
The existing atomic-rejection tests assert required/other-preference outcomes;
they do not universally compare every drawing with the hint removed.

### Witness checks: three

| Property                                                                             | Independent check and required input                                                                                                                                 | Existing unit evidence under `test/unit/relations/`                                                        |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Relation status has a valid feasibility, contradiction or freedom/uniqueness witness | `checkRelations`, `checkRelationBoundStatus`, `checkLinearEqualities` and mixed-system checkers; require the relation system and witness, not arbitrary map geometry | `check-properties.test.ts`, `explain-properties.test.ts`, `mixed-classify-properties.test.ts`              |
| Claimed axis optimum has feasible primal/dual values and equal objectives            | `checkObjectiveCertificate`; checks that objective only, not routed drawing acceptance                                                                               | `objective.test.ts`, `optimise.test.ts`                                                                    |
| A stated contradiction certificate matches rows rebuilt from source                  | `checkStatedCertificate`; rebuilds hints, pins, groups and lanes without engine rows, validates shape/measurements and checks weighted contradiction                 | `stated-certificate-oracle.test.ts`, `stated-certificate-shape.test.ts`, `stated-structure-oracle.test.ts` |

### No independent oracle located: two

| Property                                       | Gap                                                                                                                                                                                        | Existing partial evidence                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Label placement returns the cheapest candidate | `labelCost` and candidate search are proposer machinery. Contact checks show remaining defects but cannot certify minimum cost without enumerating the same candidate domain independently | `layout/label-placement.test.ts` compares selected costs and clear slots; no universal minimum check located |
| A `free` edge is excluded from rank assignment | `checkHints` deliberately returns `holds: null`: rank assignment history cannot be recovered from geometry. `reading().returns` describes direction, not rank exclusion                    | `layout/free.test.ts`, `layout/dagre-free.test.ts` check examples of routing/engine behaviour                |

No independent oracle located is a research gap, not evidence of a production
bug. The inventory does not run solvers on reconstructed arbitrary drawings
and claim to have checked their original certificates.

## Corpus observations

Before this documentation change, the existing full-pipeline harness took
37.83 seconds: **140 attempts, 136 drawings, four original-input rejections,
29 hard cases and 263 hard defects**. Mutation recount remains one of four
fresh groups, 251 mutants and 22 manually reviewed survivors.

The rerun uses the same corpus, width-aware independent measurements, layout
then refinement, both engines, natural width and 24 em described in the
[pipeline survey](pipeline.md). It adds report repetition, removal of saved
measurement metadata, and equality of the hard-only and full report fields.
These are research observations, not committed new tests or thresholds.
The rerun took **41.14 seconds** and retained all 140 outcomes, all 136
drawing hashes and all 272 raw/refined reports exactly. All three added
observations passed on every completed drawing (408 comparisons).

All completed drawings pass schema/reference checks, finite-domain/path parsing
and source-identity checks. They retain node boxes/view box during refinement.
No overlaps, broken lane constraints, broken required hints or route defects
were observed. Label, step-number and line contact properties fail somewhere:
21 label/label, 86 label/line, 82 label/box, 29 step/label and 45 line/box defects.
Those are **three inventory rows with observed contact violations**, not three
newly discovered production bugs: the checker already reports these defects.
Four invalid original book inputs remain explicit rejections, not clean results.

Corpus success cannot cover absent hint kinds or prove minimum label cost,
rank exclusion, stage determinism, scale invariance, hint rejection atomicity,
or solver witness validity. The existing related tests remain separate evidence.
The aggregate constraint observations include 104 holding lane verdicts,
four holding required verdicts each for `equalSpacing`, `relation` and
`sameRank`, and four required `free` verdicts with `holds: null`. No required
pins, sides, alignment or midpoint hints occur in this corpus. Preferred
observations include four holding alignments, three holding and one broken
midpoint, three holding and one broken relation, eight holding and eight broken
sides, and 16 pin verdicts with `holds: null`. These count repeated engine/width
cases, not distinct authored hints. In particular, a zero required-failure
count with no required hints is vacuous.

## Reproduce

Run `npm run build`, then run the command in [the pipeline survey](pipeline.md#reproduce).
Its discovery covers every example and original book map, plus the explicitly
separate comparison copy. Before that command's `const dir = ...` line, insert
the following observations inside the completed-case `try` block. Add the two
imports at the top. Each assertion must pass for every completed case; rejected
inputs still go through the existing rejection branch.

```js
import { isDeepStrictEqual as equal } from "node:util";
import { checkHard } from "./dist/layout/stages/hard-check.js";

const report = check(source, final, { measureLabel });
const copy = structuredClone(final);
delete copy.measurement;
const observations = {
  repeat: equal(report, check(source, final, { measureLabel })),
  metadata: equal(report, check(source, copy, { measureLabel })),
  hard: Object.entries(checkHard(source, final, { measureLabel })).every(
    ([field, value]) => equal(value, report[field]),
  ),
};
if (Object.values(observations).some((value) => !value))
  throw new Error(`${key}: ${JSON.stringify(observations)}`);
console.log(key, observations);
```

The measured scripts and raw observations stay in
`.cache/test-strength/invariants/`: `baseline.json`, `before.mjs`, `after.mjs`,
per-case checker reports and `before/summary.json`, `after/summary.json`.
The after summary also records per-kind/strength/verdict constraint counts so
vacuous coverage can be distinguished from a passing hint observation.
No recorded quality evidence is regenerated, and no drawing code changes.

## Follow-up research

Count the hint interactions before proposing general atomic-rejection properties.
Rerun and classify the other three mutation groups before recommending floors.
Candidate-minimum checks need an independently specified candidate domain; free
rank exclusion needs an engine/stage observation, not a fabricated geometric
verdict. Any follow-up property tests must use fast-check, and compound decisions
need MC/DC as the author requires. These are provisional directions, not the
completed author recommendation or authorization to rewrite tests.

## Validation

Build, type check and lint passed. Related unit tests for reporting, refinement,
hints, witness checks and sketch selection passed: **1,150 tests in 114 files,
9.57 seconds**. Command:

```sh
npx vitest related src/layout/stages/report.ts src/layout/stages/hard-check.ts src/layout/stages/refine.ts src/layout/stages/hints.ts src/layout/relations/stated-certificate.ts src/layout/relations/check-witness.ts src/layout/select-sketch.ts --run
```

Prettier, source-link existence checks and `git diff --check` passed. No sketch
scorer or pictures are needed: the drawing implementation is unchanged, and
the rerun confirms identical resolved maps and reports. No browser tests ran.
Iteration 5 does not require full verification; the research remains incomplete
and is not marked done. Raw validation logs accompany the observations in the
cache directory above.
