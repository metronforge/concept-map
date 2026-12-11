# Placement code before unification

Inventory of the integration branch of #367 at `92626df`, 11 Dec 2026. It
backs [ADR 0034](../../adr/0034-one-placement-component.md) and is the
starting point of the unification. Line counts exclude tests.

## Size by layer

| Layer                      | Files | Lines | Role today                                   |
| -------------------------- | ----: | ----: | -------------------------------------------- |
| `src/layout/relations`     |   107 | 9,160 | hint models and most coordinate producers    |
| `src/layout/math`          |    53 | 5,318 | exact operations, proofs, budgets, receipts  |
| `src/layout/shadow`        |    13 | 1,532 | measured request, admission, source compiler |
| `src/layout/difference`    |    16 | 1,300 | difference-graph proposals, correspondence   |
| `src/layout/exact`         |     3 |   173 | singleton envelope                           |
| `src/layout/policy`        |     4 |   371 | preference order and scopes                  |
| `src/layout/*.ts` (stages) |   105 | 7,839 | stages, sketch, rank, stated adapters        |
| `src/layout/stages`        |    34 | 2,547 | labels, numbers, checks (not placement math) |

## Functions that compute coordinates

Each builds its own model of the problem from hints or rows.

| Function                                                                                           | Module                                 | What it produces                                            |
| -------------------------------------------------------------------------------------------------- | -------------------------------------- | ----------------------------------------------------------- |
| `solveRelations`                                                                                   | `relations/solve`                      | difference-graph proposal for relation hints                |
| `solveAxis`                                                                                        | `relations/stated-axis`                | one axis of stated relations, retries with offsets          |
| `solveFromSource`                                                                                  | `relations/stated-source-order`        | retry with the order read from the source rows              |
| `placeMixed`                                                                                       | `relations/mixed-place`                | mixed equalities and inequalities, then grid search         |
| `projectMixedFeasible`, `projectMixedFixed`, `projectMixedVariation`, `projectMixedContradiction`  | `relations/mixed-*`                    | feasibility, fixedness, motion, contradiction by projection |
| `searchGrid`                                                                                       | `relations/grid-search`                | grid points near a rational point                           |
| `optimiseArrows`, `optimiseAligned`, `optimiseSingleArrow`                                         | `relations/optimise`                   | min-cost placement on the grid                              |
| `optimiseJointSketch`                                                                              | `relations/joint-optimise`             | joint sketch placement on both axes                         |
| `projectStatedSource`                                                                              | `relations/stated-projection`          | stated rows projected from the measured source              |
| `solve`                                                                                            | `relation-selection`                   | relation selection over preferences                         |
| `proposeDifference`, `proposeFixedDifference`                                                      | `difference/graph`, `difference/fixed` | difference proposals in the admitted scope                  |
| `solveSingleton`                                                                                   | `math/singleton`                       | fixed coordinates from unary equalities                     |
| `solveGridTransform`, `searchGridView`                                                             | `math/grid-solve`, `math/grid-search`  | grid points through the integer lattice                     |
| `solveLp`                                                                                          | `relations/exact-simplex`              | exact simplex used by the affine program                    |
| stage entries `placeRelations`, `placeSameRank` (two), `placeSketch`, `placeFree`, `placeComposed` | top level                              | call the functions above in stages                          |

`place-with-hints.ts` still places the engine, free or sketch stage first and
stated relations, same-rank groups and required pins afterwards, over that
drawing.

## Dependency direction

Before this change `math/` imported 7 modules from `relations/` (33 import
lines: `rational`, `rational-operations`, `linear`, `affine-state`,
`exact-simplex`, `simplex-tableau`, `integer-hermite`), and `relations/`
imported `math/` in 22 module edges. The first unification change moves these
seven modules into `math/` and adds the dependency rule `math-is-the-core`.
A later change moves the 31 algorithm modules of `relations/` that use no
hint or map vocabulary (difference graphs, longest paths, the lattice and grid
searches, the checkers, the explanation of relation verdicts) into `math/`;
`relations/` keeps the hint models and the stage logic.

## Admission limit

`differenceLimits.maxDimension = 24` in `shadow/request.ts` (2 coordinates per
node) came from the first pilot slice (`94d701a`, "at most 12 nodes"). The
resource envelope evidence of that slice states that it is not a production
admission gate. On the 23 Dagre book maps at 39 em, 11 maps need 26–40
coordinates and are refused before any solver runs (#367 comments of 10 Dec).

## Modules without a production importer

Imported only by their own tests or by research scripts:

- Removed in the second unification change, with their tests and
  `scripts/mixed-relations/`: `relations/derive`, `relations/check-derived`,
  `relations/derived-input`, `relations/mixed-system`,
  `relations/check-mixed-system`, `relations/mixed-grid-system`,
  `relations/check-mixed-grid-system`, `relations/linear-differences`.
- `relations/affine-simplex`, the exact simplex over the parameters that ADR
  0032 planned for feasibility and that was never connected, became the
  placement state and was then removed as a duplicate.
- Kept for now: `relations/explain` (verdicts of redundant or contradicting relations with
  exact bounds) is the candidate for the failure explanation.
- Leave with the admission layer: `math/affine-fixedness`,
  `math/affine-objective`, `math/logical-walk`, `shadow/source`.

## After unification

State of the branch after the same-rank groups and required pins joined the
placement state, 11 Dec 2026.

| Layer                      | Files | Lines | Role now                                      |
| -------------------------- | ----: | ----: | --------------------------------------------- |
| `src/layout/relations`     |    34 | 2,861 | hint models, stated rows, sketch optimisation |
| `src/layout/math`          |    44 | 3,344 | the placement component and pure algorithms   |
| `src/layout/*.ts` (stages) |    88 | 5,859 | stages, sketch, routing, refusal explanation  |
| `src/layout/stages`        |    34 | 2,547 | labels, numbers, checks (not placement math)  |

`shadow/`, `difference/`, `exact/` and `policy/` are removed, with the proof,
ledger, scope, budget and receipt modules of `math/`.

Coordinate producers left:

- The placement state (`math/placement-*`, `math/state-place`), used by
  stated relations, same-rank groups and required pins (`relations/stated-*`)
  and by the refusal explanation (`source-exclusion.ts`).
- The preferred-pin sketch stage: longest paths (`math/solve`), min-cost
  arrow optimisation (`relations/optimise`, `math/min-cost-flow`) and the
  joint sketch (`relations/joint-optimise`). Moving it into the state would
  replace these methods; the author left that to the review of the
  mathematics.
- The free-arrow stage places with the engine and routes the excluded
  arrows; it has no solver of its own.

## Layout time

Baseline of layout time before and after the stated relations moved to the
placement state: [timing.md](timing.md). How the state scales towards 100
nodes: [state-scaling.md](state-scaling.md).

## Reproduce

```sh
npx depcruise src --no-config --output-type json > deps.json
find src/layout/<layer> -name '*.ts' | xargs cat | wc -l
grep -rnE '^export (async )?function (place|solve|optimi[sz]e|propose|project|search)' src/layout
```
