# Sketch acceptance automaton

This describes the current acceptance rules without changing layout. The
catalogue covers 23 book maps × two engines × two widths = 92 cases. There
are 31 joint selections and 61 retained existing drawings. A case is an
input map, engine and width, not a contradiction cycle or a routing attempt.

## States and ordered guards

`original` is the natural engine start. `fallback` is that start resolved
with label reservation at the requested width. `existing` is the final
preferred-sketch drawing after its placement and width passes. `joint` is
the proposed joint placement, routed once and resolved at the requested
width. Safety compares joint with fallback; comparison and the bend ceiling
compare joint with existing. These baselines must remain distinct.

The entry state is **placement**. Rejection at any state returns existing.
Only the last state can select joint. Counts below are numbers of cases
traversing an edge, not numbers of internal retries. Zero means unobserved
in this corpus, not impossible for another map.

| From          | Guard, evaluated in this order                                            | To                      | Cases |
| ------------- | ------------------------------------------------------------------------- | ----------------------- | ----: |
| placement     | Required relations remain contradictory after sketch recovery             | contradiction rejection |     0 |
| placement     | No checked optimum survives after relation recovery                       | placement rejection     |     0 |
| placement     | A checked joint optimum exists                                            | routing                 |    92 |
| routing       | Router returns no complete route                                          | route rejection         |     0 |
| routing       | Complete route exists                                                     | certification           |    92 |
| certification | Routed boxes fail the independent objective certificate                   | certificate rejection   |     0 |
| certification | Routed boxes pass the certificate                                         | safety                  |    92 |
| safety        | Required constraints, crossing counts or individual contacts fail         | safety rejection        |    30 |
| safety        | All required constraints hold, crossings do not increase, no new contacts | comparison              |    62 |
| comparison    | Any guarded measure worsens                                               | regression              |    11 |
| comparison    | No guarded measure worsens and at least one improves                      | ceiling                 |    39 |
| comparison    | All guarded measures tie and pin distance or bends decreases              | ceiling                 |     7 |
| comparison    | All guarded measures tie and neither secondary measure decreases          | no improvement          |     5 |
| ceiling       | Natural size and joint bends exceed existing bends                        | bend limit              |    15 |
| ceiling       | Narrow size, or natural size with bends at most existing bends            | joint selected          |    31 |

Placement includes repeated positive-cycle recovery. Each checked cycle drops
exactly its sketch relations and restores associated engine bounds where
present, then retries. A cycle with no recoverable sketch member rejects the
placement. A dropped preference alone is not a proposal rejection. Recovery
retry counts are not measured here; [the cycle reports](../contradictions/README.md)
record dropped relations separately. None of the 92 cases ends in a placement
rejection. This is why a contradiction-rejection category has zero cases here.

Routing certification checks the primal/dual objective certificate against
the actual routed box coordinates. Passing that certificate says nothing
about whether the subsequent safety or comparison guards accept the drawing.

Safety checks raw drawings, then refined drawings at 39 em. At natural size
there is only the raw safety view. Every observed safety rejection adds
crossings; none fails completeness, certification, required constraints or
new contacts. The diagnostic replay lists every safety failure, while
production short-circuits. A narrow safety failure that disappears at natural
label sizes is classified as label reservation; there are zero such cases.
The 30 safety rejections are all crossing rejections.

Comparison minimizes `rawHard`, `refinedHard`, `rawCrossings` and
`refinedCrossings`, and maximizes `withinRank` and `rank`. Any loss defeats
all gains. Of the 11 comparison regressions, 7 lose order and 4 add crossings;
no case loses both or increases hard defects. Among the 46 otherwise improving
cases, 39 gain on guarded counts and 7 gain only on secondary measures.

When guarded counts tie, the secondary test accepts a decrease in either
translated Euclidean pin distance or bends. It does not require both to
improve, and does not compare a weighted sum. Exact ties retain existing.
The natural-size ceiling is checked only after an improving comparison;
it can override an order, distance or other gain. At 39 em there is no bend
ceiling. The selected drawing is returned with its saved label reservation.

## Terminal counts and catalogue

| Engine | Width   | Joint selected | Safety crossing rejection | Comparison crossing regression | Order regression | No improvement | Bend limit |
| ------ | ------- | -------------: | ------------------------: | -----------------------------: | ---------------: | -------------: | ---------: |
| ELK    | natural |              2 |                         8 |                              0 |                4 |              4 |          5 |
| ELK    | 39 em   |             13 |                         8 |                              0 |                1 |              1 |          0 |
| dagre  | natural |              1 |                         7 |                              3 |                2 |              0 |         10 |
| dagre  | 39 em   |             15 |                         7 |                              1 |                0 |              0 |          0 |
| Total  |         |             31 |                        30 |                              4 |                7 |              5 |         15 |

Each report contains all 23 cases, including accepted proposals, and the
measures that decide their terminal transition:

- [ELK, natural](elk-natural.md)
- [ELK, 39 em](elk-39.md)
- [dagre, natural](dagre-natural.md)
- [dagre, 39 em](dagre-39.md)

The table extends [the selection catalogue](../selection/README.md): its
30 route rejections are safety crossing rejections here, and its 11 final
regressions are split by the actual guarded measure. Rejection precedence
matters: a safety-rejected case never reaches comparison, even if its boxes
would also lose order. Terminal counts do not count these latent losses.

## Reproduce and check

Run from the repository root, with destinations outside recorded evidence:

```sh
npm run build
node scripts/sketches/trace-selection.mjs /tmp/sketch-automaton-selection
node scripts/sketches/score.mjs /tmp/sketch-automaton-elk-natural elk
node scripts/sketches/score.mjs /tmp/sketch-automaton-elk-39 elk 39
node scripts/sketches/score.mjs /tmp/sketch-automaton-dagre-natural dagre
node scripts/sketches/score.mjs /tmp/sketch-automaton-dagre-39 dagre 39
```

The trace asserts agreement with production proposals and selection, then
writes all 61 rejection rows and the four selection totals. Each scorer writes
23 map reports with `selection.variant`, `reason`, `measures`, `existing` and
`joint`, plus a summary, and enforces the existing collection guards. Match
rows by engine, width and map id. Split trace `regression` rows into crossing
and order losses by their listed measures. Trace `route rejected` rows all
list crossings. Add every scorer row with `selection.variant: "joint"` as
`ceiling → joint selected`, using its `measures` and unrounded values for the
comparison. This accounts for each of the 92 keys exactly once. Distances in
the human catalogue round to two decimals; decisions use full precision.

To recover the 39/7 split into ceiling, inspect each scorer's joint selections
and bend-limit cases: a decrease in any of the four minimized guarded counts,
or increase in either order count, is a guarded gain. Otherwise its improvement
is secondary. Other zero-count guards are confirmed by the diagnostic replay
and the production functions it checks.

The source of guard precedence is `proposeJointSketch`, `safeJointSketch`,
`compareSketches` and `selectSketch`; the replay is in
`scripts/sketches/selection-proposal.mjs`. Measurements use the server font
table, natural engine starts and the existing omission of the frame-endpoint
arrow on map 2-1. These are research measurements, not browser visual proof.

## Decisions taken and next measurement

Keep unobserved rejection edges explicit, and separate safety crossings from
comparison crossings because they use different baselines. Leave layout,
quality bands, recorded solver reports and public contracts unchanged.
There is no drawing change and no screenshot is needed.

The [order certificate mapping](order-certificates/README.md) now covers all
92 cases. Checked dropped cycles explain every lost previously matching pair,
including all seven terminal order regressions. Their presence alone is too
broad as a guard: 23 comparisons agree, 39 disagree and 30 earlier crossing
rejections are not expressible by this certificate. Keep the distinction
between explaining a drop and certifying a net loss against the existing drawing.

The [dual-bound mapping](dual-certificates/README.md) also covers all 92 cases.
Every primal/dual certificate checks, but the current weighted-objective
predicate agrees numerically on 52 comparison outcomes and disagrees on 10;
30 earlier safety rejections remain outside its scope. It detects only one
of the five no-improvement terminals. None of these objective bounds proves
no improvement in the acceptance measures, so no routing shortcut is justified.

The [straight-arrow equality mapping](straight-certificates/README.md) now
covers all 92 outcomes. All 31 infeasibility cycles and 61 feasible solutions
check. The numerical ceiling predicate agrees on seven cases, disagrees on
two, and is not expressible on 83. A feasible fixed-port alignment can still
route with bent arrows; preserving all selected straight arrows can still
increase total bends. An infeasible chosen set can belong to an accepted
joint drawing. No bend-budget guard can move on this evidence.

## Certificate conclusions and stopping decision

| Outcome             | Certified now                                                                                                              | Acceptance still checked from the drawing       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Order contradiction | Existing independently checked positive cycle; zero terminal cases after recovery                                          | No new guard needed                             |
| Order regression    | Dropped cycles explain all seven terminal losses, but presence of drops gives 39 false positives in the comparison mapping | Net within-rank and rank counts                 |
| No improvement      | All 92 weighted-objective primal/dual certificates check; none proves the acceptance measures cannot improve               | Translated distance, bends and guarded gains    |
| Bend ceiling        | All 92 chosen equality systems have checked feasibility or cycle certificates; none certifies the total bend budget        | Natural-size total routed bends                 |
| Crossing regression | No linear certificate proposed                                                                                             | Safety crossings and final comparison crossings |

The tested implication fails for three of the four outcomes proposed for
solver certification: dropped orders do not imply net order regression,
the current objective bound does not imply no improvement, and a fixed set
of straight-arrow equalities does not encode a total bend budget. Crossings
were explicitly left outside the solver from the start. This satisfies the
task's research stop condition; do not proceed to moving acceptance guards.
This conclusion concerns these tested objects, not every possible future
formulation or computing net order counts directly from solver coordinates.

The author chose to keep routed checks as the judge of drawing quality and
retain certificates as explanations of solver decisions. The
[ADR addendum](../../../adr/0029-preferred-sketch-placement.md#amendment-certificates-explain-placement-routed-drawings-decide-acceptance)
records this boundary: the placement objective does not model acceptance of
the final routed drawing. No acceptance guard moves into the solver. Joint
placement and routing is a separate research idea, outside this task.
Production joint selections, within-rank order, rank order and bends stay
unchanged. No routing is skipped, no product execution path changes, and
there is no claimed run-time gain. The targeted natural ELK scorer's 24 JSON
reports are identical before and after this research; no screenshots are
needed because no drawing changed.
