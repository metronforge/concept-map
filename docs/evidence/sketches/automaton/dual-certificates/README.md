# Can the existing dual bound certify no improvement?

This mapping checks all 92 map × engine × width cases with the existing
solver and changes no layout. All 92 joint placements have independently
checked primal/dual certificates. Those certificates prove the optimum of
the solver's weighted objective. They do not certify the automaton's
no-improvement transition.

## Numerical test and proof status

The tested predicate is `dual >= existingCost`, where both sides use the
same joint objective: absolute L1 pin offsets plus weighted absolute arrow
centre differences, over both axes, in 1/64-unit ticks. `existingCost` is
that expression evaluated at the actual existing box coordinates. It is
not the comparison's translated Euclidean pin distance, and contains no
routed bend count.

The following table compares the predicate with the terminal outcome
`no improvement`. A negative prediction agrees with any other terminal
that reaches comparison; this does not mean it explains that terminal.
The 30 earlier crossing safety rejections are not expressible by this
predicate, regardless of their numerical result.

| Engine | Width   | Rows | Checked certificates | Agrees | Disagrees | Not expressible | Positive predictions | No-improvement terminals |
| ------ | ------- | ---: | -------------------: | -----: | --------: | --------------: | -------------------: | -----------------------: |
| ELK    | natural |   23 |                   23 |      8 |         7 |               8 |                    5 |                        4 |
| ELK    | 39 em   |   23 |                   23 |     14 |         1 |               8 |                    0 |                        1 |
| dagre  | natural |   23 |                   23 |     14 |         2 |               7 |                    3 |                        0 |
| dagre  | 39 em   |   23 |                   23 |     16 |         0 |               7 |                    1 |                        0 |
| Total  |         |   92 |                   92 |     52 |        10 |              30 |                    9 |                        5 |

Of the nine positive predictions, two stop at safety. Of the other seven,
only one is a no-improvement terminal. Five lose order and one reaches the
bend ceiling after improving rank. The predicate misses four of the five
no-improvement terminals. It therefore cannot replace that transition even
as an empirical classifier on this corpus.

**Proof mapping:** agrees 0, disagrees 0, not expressible 92. This is separate
from the numerical agreement table: the current dual has no demonstrated
implication for the acceptance measures, even in the 52 matching cases.
Each JSON records both `verdict` (the empirical comparison) and `proofStatus`
(the certificate's scope). Numerical agreement is not proof of impossibility.

## Concrete disagreements

For [ELK map 4-3 at natural size](elk/4-3-natural.json), the checked optimum
is 874,988 weighted ticks, below the existing objective cost of 964,560.
Both order counts and all hard/crossing counts tie. Yet translated pin
distance increases from 2,938.5853 to 3,166.8196 and bends from 16 to 22.
The automaton correctly reports no improvement; the objective test misses it.
This example has no off-grid baseline coordinates.

For [ELK map 2-5 at natural size](elk/2-5-natural.json), the checked optimum
is 584,569, above the existing cost of 512,210. Rank agreement nevertheless
improves from 44 to 45, so comparison accepts the improvement. Only the
later natural-size bend ceiling rejects it, for 6 → 8 bends. Treating the
objective bound as proof that no acceptance measure can improve would give
the wrong reason. No selected joint drawing is suppressed by the predicate
in this corpus; that absence does not establish a safe routing shortcut.

## Why the implication is missing

The independent checker certifies a sum of nonnegative weighted terms under
the recovered joint relations. Acceptance is a different statement:

- A gain in a guarded count can accept a drawing without any distance gain.
- When those counts tie, either lower translated Euclidean pin distance or
  fewer routed bends suffices. A lower bound on their sum would not rule out
  improvement in either component, and this objective is not even that sum.
- Absolute L1 distance depends on common translation; the accepted distance
  removes the mean translation and uses Euclidean lengths. For example,
  equal pin offsets of (100, 100) have zero translated distance, despite a
  large absolute cost. Offsets of (1, 0) and (-1, 0) have positive translated
  distance with a smaller absolute cost.
- Arrow centre offsets are not routed bends. Ports, obstacles and shared
  channels affect the route after placement.

The existing drawing also need not satisfy the recovered joint relations.
All 92 evaluated baseline extensions violate at least one bound, and 71
contain off-grid box coordinates. Thus an existing cost below the dual is
not a contradiction: the dual bounds the joint feasible set, not arbitrary
existing drawings. Bounds involving non-box variables are evaluated using
those variables from the joint optimum; a violated bound in this particular
extension does not prove that every extension of the existing boxes fails.
The objective references only boxes and the fixed origin, which the replay
asserts, so its existing cost is independent of that extension choice.

## Reports and reproduction

- [ELK, natural](elk-natural.md)
- [ELK, 39 em](elk-39.md)
- [dagre, natural](dagre-natural.md)
- [dagre, 39 em](dagre-39.md)
- [Machine-readable counts](summary.json)

Each table links one JSON report per map. Reports contain exact primal and
dual values as decimal strings, the existing objective cost, the numerical
predicate, both candidates' acceptance measures when safety survives, and
the two distinct verdicts. All files have fewer than 500 lines. Reproduce
outside recorded evidence:

```sh
npm run build
node scripts/sketches/map-dual-certificates.mjs /tmp/sketch-dual-certificates
```

The replay builds the production joint placement, calls the independent
`checkObjectiveCertificate`, and separately sums the dual flows and slopes
with exact integers. It asserts equality with `objectiveCost`. The existing
objective evaluation retains actual coordinates without rounding; its
floating-point value is a diagnostic comparison, not a new certificate.
Production selection supplies terminal measures. Every terminal is asserted
against the previous order-mapping catalogue. A safety fallback is never
reported as the joint placement. Server font tables and the existing
frame-endpoint omission on map 2-1 are unchanged.

## Decisions taken and next work

Keep no-improvement acceptance outside the solver. Do not skip routing using
the existing weighted-objective dual. This finding concerns the current
objective, not every possible reformulation or future lexicographic bound.
Production layout, downloads and run time are unchanged; this research adds
no routing shortcut and produces no drawing change.

The straight-arrow equality mapping remains unmeasured. Complete that
mapping before assessing whether the hypothesis fails for most transitions
or whether any proven guard can move into the solver. The order cycles
still explain dropped relations; their failed stronger rejection rule and
this objective mismatch do not settle the remaining hypothesis.
