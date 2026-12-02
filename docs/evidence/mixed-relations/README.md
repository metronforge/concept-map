# Mixed relation catalogue

This is the research-first step toward solving difference inequalities and
linear equalities together. It changes no solver, map, drawing or public API.
The baseline had 46 book-axis benchmark systems with 890 relations, but no
mixed-system catalogue. The new catalogue covers 136 axis systems, checks
408 output-only derived positions and evaluates 260 prospective constraints.

## Inputs and what the counts mean

| Profile               | Axis systems | Prospective probes | Proven contradictions | Missed by substitution | Smaller equality dimension |
| --------------------- | -----------: | -----------------: | --------------------: | ---------------------: | -------------------------: |
| Book, authored        |           46 |                 92 |                     0 |                      0 |                          0 |
| Book, benchmark hints |           46 |                 92 |                    33 |                     33 |                         42 |
| Examples, dagre       |           22 |                 38 |                     5 |                      1 |                          2 |
| Examples, ELK         |           22 |                 38 |                     5 |                      1 |                          2 |
| Total                 |          136 |                260 |                    43 |                     35 |                         46 |

The base systems have 132 underdetermined and four determined cases, with no
contradictions. Status uses checked two-sided bounds, not the compact placement
solver's older meaning of determined. The four fixed cases are the two axes of
the required-pin sketch example in each engine. Origins and lane boundaries
count as variables; counts are not just boxes.

The 23 book maps use unchanged hand geometry and source constraints. A second
profile adds the existing benchmark's first-node required pin and same-rank
groups inferred from equal hand centre heights. Those are **research hints**,
not authored requirements. The benchmark groups use the rank builder's existing
leading-edge equality semantics, even when hand box heights differ. This profile
also adds lane bounds and scenario intent, so it does not replace or claim to
reproduce the old benchmark's 890 relations. The authored profile keeps these
research hints out. Both profiles use the established comparison copy of 2-1,
which omits the frame-endpoint arrow; the case reports retain that note.

Examples are all 11 variants in `scripts/comparison/maps.mjs`, including plain
and required-pin controls, laid out once with each engine. Framework wrapper
copies are not separate semantic examples. `buildProblem` supplies source and
scenario constraints. Rank systems use `laneRankRelations` and cross systems
use `crossRelations`, with 16-unit gaps. These are diagnostic systems built from
final geometry, not captures of every intermediate production placement or
preferred-sketch recovery cycle. Cross-lane widening stays outside this model.
Preferred pins are recorded but are not converted to hard anchors.

## Existing derivations and prospective constraints

There is no production layout caller of `solveWithDifferences` or
`derivePositions`: their current callers are tests. Source maps have no general
midpoint or equal-spacing field. The classifier report's scalar special case
therefore remains the relevant existing derivation model.

For every feasible axis system, the audit takes the first two source-order
nodes in the checked compact placement and requests a midpoint and the two
third-points. All 408 results pass `checkDerivedPositions`. These are output-only
positions computed from a chosen placement; they do not fix any free box.
An underdetermined supporting system can produce a determined scalar value
without determining the underlying layout. This is intended behavior.

Separately, the audit imposes a midpoint on the first three source-order boxes,
`a - 2b + c = 0`, and an equal-spacing chain on the first four,
`a - 2b + c = 0`, `b - 2c + d = 0`. Coordinates are leading edges, in exact
ticks. These are deliberately prospective constraints on **existing** boxes,
not output-only derived points and not claims about what an author intended.
There is no probe for fewer than three boxes, and no chain for fewer than four.
This fixed selection is reproducible but not an exhaustive survey of possible
triplets, chains, centre-based symmetry or user-intended spacing groups.

For each probe the report records the equations, free coordinates in their
support, incident difference relations, the current helper's status and the
rank of the equality remainder. It then uses existing exact elimination and
its independent checker on anchors, checked fixed coordinates, source difference
equalities and the probe together. It does not turn minimum gaps into equalities.

A smaller dimension in 46 probes means that forwarding the source equalities
retains information that the helper's equality certificate alone omits. This
counts probes, not dimensions lost or incorrect published results. The helper
is intentionally conservative and does not promise a joint certificate.

## What the apparatus can already prove

An inconsistent equality subset proves contradiction. Otherwise, an inequality
is impossible when its endpoint difference is constant across the complete,
independently checked equality nullspace and that constant is smaller than its
minimum gap. This is an exact sufficient contradiction test, not a mixed solver.
A bad arbitrary particular solution alone is never treated as a contradiction.

Of the 260 probes, 43 have a proved contradiction. Eight are detected by the
current helper after substituting required pins. Another 35 remain
`underdetermined` there, although the retained equality information proves an
incompatible gap. No general mixed feasibility conclusion is drawn for the
remaining 217: combinations of inequalities may still conflict. The audit
checks equality certificates on replay; it does not emit a mixed Farkas vector.

A small concrete case is `examples/dagre/same-rank/rank.json` (also ELK).
`quick = finish` is authored; `start`, `quick`, `prepare` and `finish` are all
free in the difference bounds. The prospective equal-spacing chain and that
same-rank equality force all four coordinates to coincide. The forward gaps
`start -> quick`, `start -> prepare` and `prepare -> finish` are positive, so
this is impossible. The substitution helper still reports underdetermined.
This is a reproducible prospective mixed contradiction, not a bug in today's
same-rank drawing. In the required-pin sketch control, conflicting prospective
spacing is already caught by substitution; adding a mixed solver helps nothing
in those eight probes.

## Next implementation priority

The counts support carrying free difference equalities through elimination
before introducing a general backend. Use equality components with offsets for
same-rank and pin rows, as described by the classifier report's incidence special
case. Reduce midpoint/chain rows against those components; check resulting
fixed differences against minimum gaps. Keep original-row combination weights
so a future mixed contradiction has a separately checked source certificate.

Then measure the remaining non-difference rows and their coupling to lane
containment/order and forward gaps. The 217 undecided probes are inputs for that
next step, not evidence of feasibility or justification for skipping them.
A general exact LP or Fourier–Motzkin fallback, all three joint statuses,
independent Farkas certificates and rational-to-grid behavior remain unfinished.
Do not adopt the removed streaming-classifier prototype or change drawing
acceptance based on these counts.

## Files and reproduction

Run from the repository root with locked dependencies installed:

```sh
npm run build
node scripts/benchmark-relations.mjs > /tmp/relations-baseline.json
node scripts/mixed-relations/test.mjs
node scripts/mixed-relations/catalogue.mjs
node scripts/mixed-relations/catalogue.mjs /tmp/relations-replay
diff -r --exclude=README.md docs/evidence/mixed-relations /tmp/relations-replay
npm run verify
```

- `summary.json`: total and per-profile counts.
- `book/{authored,benchmark}/index.json`: per-case status and diagnostic counts.
- `examples/{dagre,elk}/index.json`: the same index for comparison examples.
- Each profile's `<map>/{rank,cross}.json`: one axis report, including source
  constraints, bounds, derivations and prospective probe results. Bounds use
  integer 1/64 ticks; derived placements use drawing units. `null` is an
  unbounded endpoint. `equalityDimensions` gives dimensions before/after adding
  the probe to the retained equality subsystem; `remainderDimension` is the
  current helper's remainder dimension. `violations` names universally violated
  normalized source bounds, or is null for an inconsistent equality subset.

Six focused diagnostic cases cover an arbitrary bad particular, a feasible fixed
gap, a conflicting fixed gap with another coordinate still free, equality
propagation, inconsistent equalities and rational-only feasibility.

The runner asserts independent placement, bound, derivation and equality checks
and refuses evidence files over 500 lines. Replaying into a separate directory
must match byte for byte. No runtime/timing gain is claimed. Browser behavior,
resolved fixtures and recorded quality baselines are unchanged, so this research
iteration needs no browser specs or screenshots. The full Chromium suite remains
a gate before declaring the complete mixed-solver task done.

## Source certificates for the existing contradictions

The diagnostic certificate pass now emits and independently checks a sparse
Farkas vector for all 43 contradictory probes, including all 35 missed by
substitution. Before this pass, the catalogue emitted no mixed contradiction
vectors. The 217 undecided probes remain undecided. Production solver behavior
and the original catalogue reports are unchanged.

The producer eliminates only source anchor/difference equalities and probe
rows. It tries each source bound against that equality subsystem. It carries
elimination weights back to those input rows; it never treats a derived fixed
coordinate as an unproved input. A negative weight on a source equality uses
its opposite normalized bound, so all emitted bound weights are nonnegative.
Probe equality weights may have either sign. Fractional weights stay exact.

The separate checker does no elimination or feasibility solving. It retrieves
the referenced normalized input bounds and prospective equality rows, checks
nonnegative bound weights, and adds their exact rational multiples. Acceptance
requires every variable coefficient to cancel and the constant to be strictly
positive: the resulting inequality is `0 >= positive`. This proves rational
infeasibility and therefore also rules out grid placements. It is a sufficient
contradiction test, with no claim of general mixed feasibility or uniqueness.

`certificates/<profile>/<map>/<axis>-<probe>.json` holds one proof per conflicting
probe. Row indices refer to the normalized graph rebuilt by the replay script;
`bounds` also records those rows and their source names for inspection. Rational
weights use `[numerator, denominator]` decimal strings. `certificates/summary.json`
records 260 probes, 43 contradictions, 43 checked certificates and 35 missed by
substitution. Each report stays below 500 lines.

Reproduce and independently replay the added reports with:

```sh
npm run build
node scripts/mixed-relations/test-certificate.mjs
node scripts/mixed-relations/certify.mjs
node scripts/mixed-relations/certify.mjs /tmp/mixed-certificates-replay
diff -r docs/evidence/mixed-relations/certificates /tmp/mixed-certificates-replay
```

The focused checks cover source equality propagation, equality-only conflicts,
feasible systems, fractional multipliers and rejection of missing terms,
negative bound multipliers and changed input constants. The next research step
still needs to reduce and decide the 217 remaining mixed probes; these proof
vectors do not provide that solver.

## Constructive feasibility witnesses

The initial construction pass proved rational feasibility for 77 of the original
217 undecided probes. Together with the 43 checked contradictions, that left
140 of 260 probes undecided before the direction search described below. The original catalogue and contradiction reports
are unchanged; their counts describe the earlier passes.

| Profile               | Checked feasible | Still undecided |
| --------------------- | ---------------: | --------------: |
| Book, authored        |               31 |              61 |
| Book, benchmark hints |               31 |              28 |
| Examples, dagre       |                8 |              25 |
| Examples, ELK         |                7 |              26 |
| Total                 |               77 |             140 |

The producer solves source anchor/difference equalities and the prospective
probe together. In source variable order, it tries fixing each coordinate to
its value in the existing compact difference placement, retaining that equation
only if the equality subsystem stays consistent. It then proposes the exact
particular solution of those retained rows. These temporary coordinate choices
are construction hints, not extra input constraints or uniqueness proofs.

The independent checker imports no solver. It substitutes the proposed exact
rational coordinates into every normalized input bound and every prospective
input equality. It accepts only if all bounds and equalities hold, including
both orientations of pins and source equalities. A report therefore proves the
whole mixed system feasible, rather than just its equality subsystem. All 77
retained witnesses happen to have integer tick coordinates. The checker and
focused tests also support fractional tick coordinates; rational feasibility
alone does not in general imply feasibility on the output grid.

This is a sufficient construction, not a general mixed solver. A rejected
candidate leaves the probe undecided. For example, take an origin at zero,
`a >= 10`, `b >= 0`, `c >= 0` and `a - 2b + c = 0` (all in ticks). Greedily
keeping `a = 10` and `b = 0` forces `c = -10`, which the checker rejects.
The feasible point `(a,b,c) = (10,5,0)` shows why that failure cannot prove a
contradiction. The focused diagnostic checks both results explicitly.
No determined/underdetermined status is inferred from one feasible witness.

`feasibility/<profile>/<map>/<axis>-<probe>.json` holds the input probe,
normalized variable order, and checked coordinates as decimal-string
`[numerator, denominator]` pairs in ticks. `feasibility/summary.json` records
all outcomes and profile counts. Each file remains below 500 lines. Reproduce
and replay into a separate directory with:

```sh
npm run build
node scripts/mixed-relations/test-feasible.mjs
node scripts/mixed-relations/feasibility.mjs
node scripts/mixed-relations/feasibility.mjs /tmp/mixed-feasibility-replay
diff -r docs/evidence/mixed-relations/feasibility /tmp/mixed-feasibility-replay
```

The checker tests reject altered minimum gaps, source equalities, pins, probe
constants, missing coordinates, unknown variables and invalid rational values.
At the end of that pass, 140 probes still needed reduced inequality analysis and general
exact feasibility, with independent contradiction and status certificates.
This pass changes no production source, drawings, quality checks or thresholds;
no runtime improvement is claimed.

## Exact intervals along equality directions

The next construction pass raises checked feasible probes from 77 to 126 and
reduces undecided probes from 140 to 91. The 43 checked contradictions remain
unchanged. The earlier catalogue and contradiction reports are byte-identical;
all 77 earlier feasibility witnesses also retain exactly the same coordinates.
The feasibility folder adds 49 proofs and updates its summary for this pass.

| Profile               | Checked feasible | Still undecided |
| --------------------- | ---------------: | --------------: |
| Book, authored        |               44 |              48 |
| Book, benchmark hints |               47 |              12 |
| Examples, dagre       |               20 |              13 |
| Examples, ELK         |               15 |              18 |
| Total                 |              126 |              91 |

When the greedy candidate fails an input bound, try each basis direction of the
original source/probe equality nullspace, starting at both the greedy candidate
and the original equality particular solution. Temporary coordinate-retention
rows do not restrict these directions. On each line, substitute the candidate
plus a rational multiple of the direction into every normalized bound. Each
bound gives a lower endpoint, an upper endpoint, or a constant condition.
Intersect those exact intervals and choose the parameter nearest zero when the
intersection is nonempty. The unchanged independent checker then verifies all
input inequalities and probe equalities before any witness is accepted.

This fixes the recorded greedy miss: with `a >= 10`, `b >= 0`, `c >= 0` and
`a - 2b + c = 0`, keeping `a = 10` and `b = 0` forces the invalid `c = -10`.
A single original nullspace direction from that greedy point still cannot
satisfy every bound. Starting instead at the original zero particular and
moving along `(a, b, c) = (2t, t, 0)` reaches a checked point at `t = 5`.

An empty line interval rejects only that line. This search neither combines
basis directions nor proves infeasibility or uniqueness; the remaining 91
probes stay undecided. All 126 corpus witnesses still use integer ticks, while
focused cases exercise fractional coordinates and parameters. Production
solving, drawings, quality thresholds and public contracts are unchanged.

Reproduce the updated feasibility reports with the commands above; also run
`node scripts/mixed-relations/test-line-witness.mjs`. Its nine literal cases
check both slope signs, negative and fractional parameters, tight bounds,
unbounded intervals, violated constant rows and empty intersections. The
feasibility regressions check the greedy miss against every original input row
and retain an undecided result for a feasible pair of independent triples that
requires movement along multiple basis directions.

## Exact intersections of two equality directions

A further diagnostic construction raises checked feasible probes from 126 to
177 and reduces undecided probes from 91 to 40. All 43 contradiction proofs,
the original catalogue, and all 126 earlier feasible proof files are unchanged.
The feasibility folder adds 51 proofs and updates its summary.

| Profile               | Checked feasible | Still undecided |
| --------------------- | ---------------: | --------------: |
| Book, authored        |               63 |              29 |
| Book, benchmark hints |               55 |               4 |
| Examples, dagre       |               30 |               3 |
| Examples, ELK         |               29 |               4 |
| Total                 |              177 |              40 |

After trying the existing points and single lines, try each pair of original
equality-nullspace basis directions from the same two starting points. Each
input bound becomes `a*t + b*u >= c`. Eliminate `u` by comparing every lower
bound with every upper bound, keeping rows independent of `u` as well. Their
exact interval gives a value of `t`; substitution into the original plane
bounds then gives an exact interval for `u`. One-sided bounds on `u` impose no
restriction on `t`. The separate input-row checker validates every resulting
point against all source bounds and probe equalities before acceptance.

This repairs the regression with two independent midpoint triples: both can
move together to satisfy their minimum gaps. Ten literal plane tests exercise
coupled bounds, both parameter signs, fractional coordinates and parameters,
empty intersections, constant rows and one-sided or absent bounds. Reversing
input row order preserves the result in those fixtures.

Three new corpus witnesses have fractional ticks. Rational feasibility does
not establish that a grid placement exists; no rounding is applied. Searching
planes is still a sufficient construction: failure rejects only those planes,
not the complete mixed system. The remaining 40 probes stay undecided. General
feasibility, uniqueness and status certificates remain unfinished. Production
solving, drawings, acceptance thresholds and public contracts are unchanged.

Reproduce and replay with the feasibility commands above, also running
`node scripts/mixed-relations/test-plane-witness.mjs`. Earlier single-line counts
and limitations describe the preceding pass, not the combined search.

## Full nullspace projection for witness construction

The next diagnostic fallback raises checked feasible probes from 177 to 209
and reduces undecided probes from 40 to eight. All 177 earlier witnesses,
43 contradiction proofs and original catalogue reports are unchanged. This
pass adds 32 separate feasible proof reports and updates their summary.

| Profile               | Checked feasible | Still undecided |
| --------------------- | ---------------: | --------------: |
| Book, authored        |               91 |               1 |
| Book, benchmark hints |               58 |               1 |
| Examples, dagre       |               30 |               3 |
| Examples, ELK         |               30 |               3 |
| Total                 |              209 |               8 |

After the existing points, lines and planes fail, substitute the original
equality particular solution and its full nullspace into every input bound.
Use exact rational Fourier–Motzkin elimination on the parameters. Choose the
parameter with the fewest lower/upper pairs at each step; positively normalize
parallel rows and keep their strongest constant. Rows independent of a parameter
survive projection. Compare every lower bound with every upper bound, then
back-substitute feasible parameter values, choosing nearest zero in each interval.
The existing independent checker accepts the reconstructed point only after
substitution into every original bound and prospective equality.

This fixes a feasible regression with three independent midpoint triples, where
moving at most two original basis directions cannot satisfy all minimum gaps.
Nine literal projection cases also cover coupled contradictions, both signs,
fractional coordinates, strongest parallel bounds, constant conditions,
unbounded parameters, empty bases and reconstruction after changing variable order.
Each literal case is replayed with input rows reversed.

Null still means undecided: projection does not yet carry elimination weights
back to original source rows, so it emits no new contradiction certificate.
The eight remaining probes need source certificates or further investigation.
All 32 added witnesses use integer ticks; the earlier three fractional corpus
witnesses are unchanged. Rational feasibility does not establish grid feasibility.
Fourier–Motzkin can grow exponentially; this offline construction is not a
bounded-cost production solver. General statuses, uniqueness certificates and
production integration remain unfinished. Drawings and thresholds do not change.

Reproduce and replay with the feasibility commands above, also running
`node scripts/mixed-relations/test-project-witness.mjs`. Earlier search counts
and limitations describe their respective passes.

## Source certificates after full projection

The final eight undecided corpus probes now have independently checked Farkas
vectors. Together with the unchanged 43 earlier contradiction certificates and
209 feasible witnesses, these cover all 260 prospective probes: 51 contradictory,
209 feasible over rationals, none undecided. This completes corpus feasibility
classification, not the production mixed solver or its uniqueness contract.

| Profile               | Earlier contradictions | Added contradictions | Checked feasible |
| --------------------- | ---------------------: | -------------------: | ---------------: |
| Book, authored        |                      0 |                    1 |               91 |
| Book, benchmark hints |                     33 |                    1 |               58 |
| Examples, dagre       |                      5 |                    3 |               30 |
| Examples, ELK         |                      5 |                    3 |               30 |
| Total                 |                     43 |                    8 |              209 |

This diagnostic projects the original variable space, representing every probe
as two opposite inequalities. Each row carries exact weights on original input
bounds and probe equalities. Positive normalization, strongest-parallel-row
selection and lower/upper pairing preserve those weights. A positive constant
row with all variable coefficients zero produces a contradiction certificate.
The existing separate checker sums original rows, requiring nonnegative bound
weights, zero variable coefficients and a strictly positive constant. It does
not trust projection or any inferred status. Null alone remains undecided.

All eight added proofs need combinations of two or three source bounds; no
single-bound test could find them. The book case is the cross-axis spacing probe
in map 4-5, in both profiles. Its two spacing rows sum to the negative of the two
positive separation gaps between `default`/`config` and `reset`/`describe`.
The example cases are the cross-axis spacing probes for `free` and `free-plain`,
and the rank-axis midpoint probe for `same-rank`, in both engines. These are
prospective constraints on existing boxes, not errors in the current drawings.

`projection-certificates/<profile>/<map>/<axis>-<probe>.json` stores one added
proof per probe, with input row references and source bounds, using the earlier
certificate format. Its `summary.json` counts existing checked contradictions,
checked feasible witnesses, added checked contradictions and undecided probes.
All earlier catalogue, certificate and feasibility reports remain unchanged.
Focused tests cover a conflict requiring two inequalities, feasible tight and
slack systems, signed probe weights, fractional multipliers, strongest parallel
rows, source equalities, constant conflicts, repeated terms, one-sided bounds,
empty systems, reversed bound order and tampering.

```sh
npm run build
node scripts/mixed-relations/test-project-certificate.mjs
node scripts/mixed-relations/certify-projection.mjs
node scripts/mixed-relations/certify-projection.mjs /tmp/mixed-projection-replay
diff -r docs/evidence/mixed-relations/projection-certificates /tmp/mixed-projection-replay
```

Projection can grow exponentially and is restricted to offline diagnostics.
The three fractional feasible witnesses still establish rational feasibility
only. Production status handling, independent uniqueness/variation proofs and
grid feasibility remain unfinished. No public API, drawing or acceptance
threshold changes; no runtime speedup is claimed. Earlier undecided counts in
this report describe the preceding passes.

## Checked nonzero shifts

The [variation reports](variations/README.md) now prove underdetermination for
all 209 rationally feasible probes by checking two distinct feasible
points, including five requiring coupled directions. All 51 contradictions and
209 earlier feasibility witnesses remain unchanged.

## Checked fixed coordinates

The [fixed-coordinate reports](fixed/README.md) add two-sided motion-cone
contradiction proofs for 281 coordinate occurrences in the 209 feasible probes.
The existing distinct point pairs show 425 moving coordinates; another 1,934
coordinate questions remain undecided by this pass. All 209 systems retain their
underdetermined status. Focused tests also certify whole-system uniqueness for
mixed inequalities and equalities. No production status or grid claim is added.

## Checked moving coordinates

The [moving-coordinate pass](moving/README.md) closes the 1,934 remaining
coordinate questions with independently checked, coordinate-specific point
pairs. All 2,640 occurrences are now classified: 281 fixed and 2,359 moving
over the rationals, none undecided. System totals stay at 209 underdetermined
and 51 contradictory probes. Earlier evidence is unchanged. The full proof
output is reproduced under `/tmp`; a summary and four samples are recorded.
Production solving and grid feasibility remain open.

## One checked result for all three statuses

The [status classifier](classification/README.md) composes the existing proof
searches into one offline result contract with a separate checker. It checks
all 136 base systems and all 260 prospective systems: 4 determined, 341
underdetermined and 51 contradictory, none undecided. Whole-system uniqueness
requires a checked point and signed motion-cone certificates for every
coordinate. All earlier probe statuses agree; no production behavior changes.

## Checked integer-tick feasibility

The [grid feasibility pass](grid/README.md) adds integer-tick points for the
three previously fractional witnesses. All 209 rationally feasible prospective
probes now have checked points on the placement grid; the other 51 have checked
rational contradictions. Earlier rational points and status proofs are unchanged.
This is a bounded local witness search, with no general integer infeasibility
claim, production change or grid underdetermination claim.

The [integer-point pair pass](grid-variations/README.md) checks that all 209
feasible probes have two distinct grid solutions: 173 existing rational pairs
are integral, and a bounded nearby search supplies 36 new pairs. Search failure
remains undecided. These system-level proofs do not establish grid motion for
every coordinate or change production solving.

## Bounded internal contradiction projection

The [bounded projection pass](bounded/README.md) moves exact contradiction
projection into a typed internal module with a separate source-row checker and
an explicit total row budget. It proves all 51 existing corpus contradictions
within 1,671 rows each, without changing earlier proofs or rational statuses.
The full mixed solver and bounded feasibility/status searches remain open.

## Bounded internal fixed-coordinate proofs

The [bounded fixed-coordinate pass](bounded-fixed/README.md) moves two signed
tight-motion-cone searches and independent input reconstruction into typed
internal modules. All 281 existing fixed-coordinate proofs replay identically
through the new search and both checkers; the largest minimum row budget is
625 per sign. Full bounded status orchestration and production integration
remain open. No public API, drawing or acceptance threshold changes.

## Bounded internal whole-system statuses

The [bounded classifier](bounded-classification/README.md) now composes the
existing typed proof searches and checks all 396 corpus statuses independently:
four determined, 341 underdetermined and 51 contradictory, with zero budget
misses at 10,000 rows per search. Uniqueness requires fixedness proofs for every
coordinate; failed searches remain undecided. Production integration remains
open. Earlier classifications, drawings and acceptance thresholds are unchanged.

## Checked source-system entry

The [source-system boundary](bounded-system/README.md) accepts existing relation
systems with drawing-unit sizes, gaps and pins, plus caller tick equalities.
It retains source equalities for elimination and independently checks all 396
corpus results, with complete proofs identical to the earlier JavaScript
preparation. No layout caller, public export or drawing changes.

## Bounded internal integer-point witnesses

The [typed grid search](bounded-grid/README.md) checks integer points for all
345 rationally feasible corpus systems within 10,000 search nodes each. Five
seeds need local search; 340 are already integral. Each answer matches the
offline search on the same seed and passes both independent input checkers.
Failure remains undecided; this does not classify integer infeasibility or
uniqueness and does not change layout callers or earlier rational proofs.

## Bounded internal integer-point pairs

The [typed distinct-pair pass](bounded-grid-variation/README.md) checks integer
motion for all 341 rationally underdetermined corpus systems at 10,000 visited
nodes per search. Of these, 303 existing pairs are integral and 38 need local
construction, matching the offline reference. An excluded checked grid point
is compared by exact value; an independent checker checks both original-row
points, integrality and distinctness. Local failure remains undecided. General
grid classification and production integration remain open.

## Ablation of late grid fallbacks

`node scripts/mixed-relations/ablate-grid.mjs` reconstructs the pre-cleanup
modules from commit `7aaa38f1bdd4443b3b1557c1a9c3e987f95d6bd3` in an ignored
copy, disables each fallback separately, and independently checks every
returned source-system result. It also disables all seven together and runs
the current implementation. Output goes to
`.cache/mixed-relations/grid-ablation/summary.json`; no archive branch is changed.
The raw map catalogue remains on `archive/mixed-relations-94` at `0d92b63f`.

| Disabled mechanism                 | Determined | Underdetermined | Contradictory | Undecided | Checked integer points | Changed classifications |
| ---------------------------------- | ---------: | --------------: | ------------: | --------: | ---------------------: | ----------------------: |
| None (reference)                   |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Primitive seed line                |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Fractional singleton               |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Single-row divisibility            |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Reduced-row divisibility           |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Pairwise divisibility              |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Parity elimination                 |          4 |             341 |            51 |         0 |                    686 |                       0 |
| Odd-prime elimination              |          4 |             341 |            51 |         0 |                    686 |                       0 |
| All seven / current implementation |          4 |             341 |            51 |         0 |                    686 |                       0 |

All seven mechanisms and their synthetic controls were removed: none meets
the author's minimum of three changed map-corpus classifications. A failed
nearby grid search now stays undecided. This changes internal diagnostic
coverage outside this corpus, with no public export or placement caller.
Earlier mechanisms still need ablation before this cleanup is complete.
General integer solving, grid-only uniqueness and placement integration are
known gaps. Placement integration belongs to the stated-relations work after
the proposed source format is approved.
