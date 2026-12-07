# One exact placement state: design report

Report for #154, for the author's review. No code changes. Baseline:
`main` at eeb2734 (6 Dec 2026). The proposal is recorded as ADR 0032 with
status _proposed_; nothing is implemented until the author approves it.

Evidence used here comes from a counterexample search on the same baseline,
recorded with reproductions in #275, #199, #200, #95 and #164. Raw scripts
are attached to those issues; this report keeps only the findings.

Measurements for the open questions (decomposition method, integer lattice):
[insertion-and-grid.md](insertion-and-grid.md).

The later [integer-grid acceptance sweep](integer-grid/README.md) records the
denominator-64 results after lattice rounding, with a reproducible slow test
and separate reports for each engine.

## 1. What exists today

### Entry points and callers

| Entry point                                                 | Model                                                                  | Callers in `src/`                                                                     |
| ----------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `solveRelations` (`relations/solve.ts`)                     | Difference graph in ticks, two-sided bounds, path witnesses            | `align`, `align-layout`, `align-lanes`, `sketch-order`, `sketch-placement`, `explain` |
| `placeStated` (`relations/stated-solve.ts`) → `stated-axis` | Mixed: difference bounds plus integer equalities, per axis, per branch | `place-relations`, `relation-selection`, `relation-lanes`, `stated-errors`            |
| `classifyMixed` (`relations/mixed-classify.ts`)             | Rational classification: contradictory, underdetermined, determined    | `stated-axis` (placement), `mixed-system`, `mixed-grid-system`                        |
| `nearbyMixedGrid` (`relations/mixed-grid.ts`)               | Integer ticks within floor−1 … ceil+1 of a rational point              | `stated-axis`, `mixed-grid-system`                                                    |
| `jointSketchPlacement` (`relations/joint-placement.ts`)     | Own graph model, fixed-coordinate reduction, min-cost flow             | `propose-joint-sketch`                                                                |
| `optimise*` (`relations/optimise.ts`)                       | Min-cost-flow objectives on difference graphs                          | `align-layout`, `joint-optimise`, `sketch-placement`                                  |
| `solveLinearEqualities` (`relations/linear.ts`)             | Gaussian elimination over Q with row-origin weights                    | `mixed-feasible`, `mixed-variation`, `linear-differences`, `derive`                   |

Unused by `layout()` today: `mixed-system.ts` and `mixed-grid-system.ts`
(tests only), `linear-differences.ts` (tests only), `derive.ts`
(`derivePositions` has no caller) and with it the matrix rank in
`check-linear.ts` (#200).

### State representations

- `RelationSystem` / `RelationGraph`: difference relations in 1/64 ticks,
  vertex 0 the origin.
- `LinearRelation[]`: integer equalities; `MixedGraph` + rows for the mixed
  classifier.
- The affine decomposition `x = p + N t` exists only inside one call:
  `projectMixedFeasible` and `projectMixedVariation` each run
  `solveLinearEqualities` again; `projectMixedFixed` and
  `projectMixedContradiction` do not use it at all and run Fourier–Motzkin on
  every coordinate, with each equality written as two inequalities.
- No integer lattice is represented; the grid is searched in a window of four
  values per coordinate.

### Mathematical contracts and checkers

The independent checkers were reviewed and hold:

- contradiction: a nonnegative combination of bounds plus a signed
  combination of equalities with zero left side and positive right side
  (Farkas);
- fixedness: a checked feasible point and, for both signs, a contradiction
  of the tight cone with `±x_c ≥ 1`. The tight cone at `p` contains `F − p`,
  so this proves the coordinate fixed;
- variation: two distinct checked feasible points;
- grid: integrality on top of the rational checks.

The compiled rows of all four stated hint kinds (`relation`, `align`,
`between`, `equalSpacing`) match the drawing checker's semantics, apart from
the deliberate 1/128 tolerance of the checker.

No false status was found. The problems are completeness and wasted work.

## 2. What the missing shared state costs

1. **Undecided where linear algebra decides** (#199). An 11-variable system
   of ten `between`-shaped rows, one pin and one tight bound has a unique
   solution by rank alone, but `classifyMixed` returns `null`: the fixedness
   search for one coordinate generates 22 897 rows in one elimination step
   (216 × 106), compaction leaves 2, and the budget of 20 000 counts rows
   before compaction. The same system without the bound is classified.
2. **Placement asks for more than it needs.** `stated-axis` documents "one
   checked grid point is enough to place", yet calls the full classifier, so
   item 1 also blocks placement.
3. **Engine order acts as a source fact** (#275). Ten 3-node maps (pin plus
   `between` with k/n such as 13/50, 17/41, 20/61) fail on dagre or ELK,
   although the same map with one extra pin is placed and that drawing
   satisfies the original map (`check()`: 2/2 required, 0 hard defects).
   Causes: the engine's order is kept as a hard row, and the grid window
   misses the solution lattice, whose period is `n` half-ticks.
4. **The grid is searched instead of reached by rounding.** A pinned
   `between` at 3/7 has no tick solution, so it is "not placed", although
   the nearest grid drawing deviates by at most 1/256 unit and passes
   `check()` (tolerance 1/128).

The insertion calculus itself is sound: `p' = p + (ρ/q_j) N_j`,
`N_i' = N_i − (q_i/q_j) N_j` was checked exactly on 2 969 random systems,
including 365 redundant and 379 contradictory rows in the `q = 0` branch.

## 3. Proposal

### One state per axis and branch

`S = (rows, E, p, N, origin, lattice?)`:

- **rows** — every source row with stable id, path, strength, tier, axis,
  role and origin (as `RowOrigin` today). Preferences never become required
  facts; engine rows are tier 3.
- **equality decomposition** — `p` and `N` with `im(N) = ker(E)`, plus, for
  every pivot, its exact combination of original rows (the origin weights
  `solveLinearEqualities` already carries).
- **lattice** (lazy) — an integer parametrisation `x = x₀ + U z` of the
  integer solutions of `E x = e` (Hermite normal form; the extended gcd for a
  single stencil row), or an integer certificate that none exists.
- **components** — difference-only components keep the graph path of
  `solveRelations`; the state records which variables they cover.

Inequalities (difference bounds, separations) stay rows; they are projected
into `t` (or `z`) when an operation needs them.

### Operations on the state

| Operation                      | Method                                                                                                                                                                                                      | Certificate checked on original rows                |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| insert / withdraw a hint group | The update above, transactional per group; withdrawal restores a snapshot                                                                                                                                   | —                                                   |
| equality contradiction         | `q = 0`, `ρ ≠ 0`                                                                                                                                                                                            | combination of original equalities (origin weights) |
| feasible rational point        | Fourier–Motzkin in `t` (dimension = nullity)                                                                                                                                                                | substitution                                        |
| quantize                       | the only rounding step: rational point to the nearest grid point                                                                                                                                            | the existing drawing checker on the grid point      |
| grid refusal                   | the rounded point fails the check                                                                                                                                                                           | the failing row reported by the checker             |
| fixed coordinate               | row `c` of `N` zero → fixed by equalities; otherwise the signed tight cone in `t`                                                                                                                           | as today (Farkas vectors on original rows)          |
| variation                      | as today (already in `t`)                                                                                                                                                                                   | two points                                          |
| representative                 | over the rationals, in `x`: minimum L1 distance in ticks to the engine drawing (min-cost flow on difference components, a linear objective otherwise); ties broken lexicographically in `x` in source order | objective checker for the declared model only       |

Placement uses only _representative_ and _quantize_; full
classification is a separate request (diagnostics, certificates for the
author). Budgets apply per operation and to the whole placement call
(#162); rows are counted after compaction.

### Order and branches

Separation order is derived from a feasible point of tiers 1–2, then kept as
a branch assumption. The engine drawing supplies the objective (stay close)
and the first branch to try, never a hard row. A contradiction whose support
contains a tier-3 row is a branch conflict, as today, but the next step is a
point of the source model, not failure.

### What stays, adapts or retires

| Piece                                                                                              | Verdict                                                             |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Independent checkers (`check-mixed-*`, `check-witness`, `check-objective`)                         | Keep unchanged; they are the acceptance boundary                    |
| `solveRelations` and min-cost-flow objectives                                                      | Keep as the execution path for difference-only components           |
| `solveLinearEqualities` with origin weights                                                        | Adapt: build the state once, reuse it                               |
| `projectMixedFeasible`, `projectMixedVariation`                                                    | Adapt to take the state                                             |
| `projectMixedFixed`, `projectMixedContradiction`                                                   | Adapt: work in `t`, map weights back through origins                |
| `nearbyMixedGrid`                                                                                  | Replace by lattice rounding; keep as a fallback search in `z`       |
| `classifyMixed`                                                                                    | Keep as an explicit diagnostic operation, not a placement step      |
| Joint sketch model (`joint-*`)                                                                     | Later: express its reduction as fixed coordinates of the same state |
| `mixed-system`, `mixed-grid-system`, `linear-differences`, `derive`, matrix rank in `check-linear` | Retire, or keep only with a caller and Bareiss rank (#200)          |

## 4. Measurements still needed

Before the first implementation step, on the book maps, the examples and
generated systems, with fixed seeds, one change at a time:

- equality decompositions per placement call, nullity, component sizes;
- projected rows before and after compaction, per operation;
- maximum rational bit length, time distribution, peak memory;
- grid search nodes, and how often the window search fails while the lattice
  has a point (the #275 class);
- outcomes: placed, branch conflict, undecided, contradiction, per map.

Already measured: the #199 system (22 897 → 2 rows), the ten #275 maps,
#200's bit growth (557 317 bits for the unused checker; 50 bits with Bareiss).

## 5. Implementation order (after approval)

0. **Types and the trusted kernel.** Branded types `Units`, `Ticks`,
   `HalfTicks` and `Rational`; one module for every change of space
   (measurement to ticks with an explicit rounding direction, ticks to
   units, and `quantize`). No behaviour change; the compiler then rejects
   mixed spaces.
1. Fixedness and contradiction in `t`, with origin-weight certificates; the
   #199 system becomes `determined` within the default budget.
2. A feasible rational point and the representative for placement;
   `stated-axis` stops calling the classifier.
3. `quantize`, then the existing checker on the grid point; a failed check
   refuses the layout with its reason. The target is that the pinned 3/7
   case and the free cases of #275 are placed. First measure how often the
   rounded point fails the check on the book maps, the examples and
   generated maps; a lattice search (#286) follows only if that is needed.
4. Two separation branches per axis; all ten #275 maps are placed. Add the
   public monotonicity property: if `layout(M + C)` succeeds, `layout(M)`
   succeeds.
5. Transactional preference insertion and rollback (#152 E3), then components
   (E4), each with its measured effect.

Each step keeps the checkers unchanged, both engines, narrow layouts and the
sketch guards; a guard change needs the author.

## 6. Author's decisions (6 Dec 2026)

1. **Solve exactly, round once.** SVG accepts real coordinates; the 1/64
   grid is the library's own contract, for exact checking, reproducible
   output and finite decimals in files (as TeX uses integer scaled points).
   An exact rational solution such as 1800/7 cannot be written as a finite
   decimal anyway. So the solver works over the rationals, and rounding to
   the grid is the last step. No error bound is proved in advance: the
   existing checker checks the rounded point against the drawing tolerance,
   and a failed check is reported with its reason. How often this happens
   is measured before its public form is fixed, and only then is a lattice
   search considered (#286). Amended on 7 Dec 2026: the library applies
   established methods and checks each result instead of proving new
   bounds.
2. **The representative lives in `x`, not in `t`.** `t` are coordinates in
   an arbitrary kernel basis, so an order in `t` depends on elimination
   choices. The representative minimises the L1 distance in ticks to the
   engine drawing, over the rationals; ties are broken lexicographically in
   `x` in source order. The engine drawing always exists in the pipeline.
3. **Bounded, deterministic branches.** Per axis: the engine's separation
   order first, then the order read from the feasible point of the source
   model nearest the engine drawing; if that order leaves no room, the order
   with every free box after the pinned ones, which is always solvable. At
   most three orders; stop at the first success. Every attempt counts
   against the call's budget (#162); a failure lists every order tried. The
   third order is temporary until the exact simplex reads the second order
   from the L1-nearest feasible point; it then stays as a safeguard.
   Amended on 7 Dec 2026 (#298).
4. **Explicit types for spaces and structures, not a number class.** Branded
   types (zero runtime cost) for units, ticks, half-ticks and rationals;
   explicit types with pure functions for the affine state `{p, N, origin}`,
   the lattice `{x₀, U}` and certificates. Changes of space happen only in
   one small module, together with `rational.ts` the trusted kernel shared
   by solver and checkers; it is kept minimal and tested exhaustively on
   small inputs. A runtime class wrapping arithmetic was rejected: it adds
   allocations and bundle bytes and tree-shakes worse, while the clarity
   comes from the types, not from method syntax.
