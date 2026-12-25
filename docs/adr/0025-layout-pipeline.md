# ADR 0025: layout is a pipeline of stages with a shared problem description

Status: accepted (author, 2026-11-15), including the November amendments below.

## Context

A single engine port duplicates repairs for labels, visit numbers and loops in each adapter.
Hand drawings need the same checks. An engine can propose positions but cannot establish that
the author's constraints hold.

## Decision

### One problem

Every engine receives the same `LayoutProblem`, built by pure functions from
the source map:

- nodes with measured sizes, edges with measured label sizes, groups (lanes; nested nodes are
  an option);
- **constraints**, each `required` or `preferred`:

| Constraint  | Meaning                                                                  | Source                                                     |
| ----------- | ------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `direction` | reading direction, down or right                                         | map                                                        |
| `order`     | keep nodes in the given order                                            | first scenario, or as written                              |
| `mainPath`  | these edges run as straight as possible                                  | first scenario, or stated                                  |
| `free`      | this edge does not influence ranks (return arrows, loops back)           | derived for edges that return to a visited node, or stated |
| `sameRank`  | these nodes share a row or column                                        | stated                                                     |
| `relation`  | A is right of / left of / above / below B, with a gap; A aligns with B   | stated (`at`)                                              |
| `pin`       | position of a node: `preferred` for a sketch, `required` for hand layout | stated                                                     |
| `side`      | an edge leaves or enters a box on a given side                           | stated                                                     |

ADR 0021 distinguishes four degrees of constraint: none, hints, relations and pins.

Adapters declare capabilities. Name unsupported requirements in errors and report unsupported
preferences. Load shared hint stages only on demand.

### Stages

```text
source map
  → validate        references, ids                          (pure)
  → measure         text sizes                               port Measurer
  → intent          constraints from scenarios and the map   (pure)
  → place           node boxes, reserved label boxes         port Placer
  → route           point lists around boxes, loops, sides   port Router
  → label           arrow labels and step numbers            (pure)
  → shape           points → SVG path                        (pure)
  → report          defects as numbers                       (pure)
resolved map
```

Keep intermediate stages pure over immutable data (ADR 0001). Separate problem types and
capabilities, intent, ports, stages and adapters. Stages depend on problem types and schema.
Adapters use ports and problem types. Only adapters import engines. Keep adapters behind entry
points and dynamic element imports (ADRs 0003 and 0011).

- Measure with server font tables or browser metrics. Save measurement metadata to preserve
  label centres. Refine annotations after fonts load.
- Accept placed boxes from dagre, ELK, relations or manual placement. Normalise supplied
  routes. Try compact self-loops on free sides.
- Try the suggested label position first. Rank positions along and beside routes by
  interference with boxes, lines and labels. Include step numbers.
- Use the same independent report for authors, visual tests and comparisons. Report contacts,
  crossings, reading direction and scale separately. Exclude timing from comparisons. Judge
  hard defects first, then inspect.

### Pins, alignment and routing

- `layout.hints` pins specify `kind: "pin"`, a node and centre `at: [x, y]`. Default strength
  is `preferred`. Measure centre distance. Use shared sketch placement for both engines ([ADR
  0029](0029-preferred-sketch-placement.md)).
- Required pins fix both coordinates even at the cost of overlap. Yield derived positions and
  gaps, including forward gaps between fixed pins. Prove conflicts with stated requirements
  independently.
- Load alignment for `sameRank` or a required pin. Preserve lane order, containment and
  applicable forward gaps. Apply requirements before preferences.
- For stated `free`, place again without those arrows, including in combination with
  alignment. Keep the full engine drawing as the defect reference.
- Route free arrows and moved boxes through orthogonal channels. Spread parallel paths and
  check geometry. Try stretched engine routes if channels add a hard contact. Report routing
  failure separately from contradiction.
- Keep ordinary placement independent of optional stages. Measure their downloads separately.

### Exact relations

Relations are linear constraints on box coordinates, one system per axis; box sizes are
measured before solving, so they are constants.

- **Difference constraints** are the base: `x_B − x_A ≥ c` ("B is right of A by at least the
  gap") and `x_B − x_A = c` (alignment, exact gap), an equality being two inequalities. When
  every variable is reachable from the fixed origin, longest paths select the componentwise
  least feasible placement. Other feasible placements can still exist: a tight lower bound
  alone does not prove uniqueness. Equal finite lower and upper bounds establish fixedness
  (ADR 0027).
- **Arrow straightening** uses a weighted absolute difference between box centers on the 1/64
  grid. An odd width difference places the true center offset halfway between ticks; round
  that offset toward minus infinity, as for derived positions below. This changes alignment by
  at most half a tick (1/128 drawing unit). Integer offsets preserve the network constraint
  matrix and an integral optimum, so an exact flow dual can certify the grid result without a
  separate integer-programming bound.
- **Derived positions** after placement use ticks. Check the rational solution of
  `n * position = (n - k) * a + k * b` first. Then take `a + round(k * (b - a) / n)`
  by integer division, ties toward minus infinity (midpoint: k = 1, n = 2).
  Independently recompute and compare exactly. Error is at most 1/128 unit.
- **Stated relations** use exact grid rows for `relation`, `align`, `between` and
  `equalSpacing`. Double centres (`2x + s`) to retain half ticks. Rational feasibility
  alone cannot establish grid feasibility. Check certificates against source rows.
  Judge drawings separately within 1/128 unit even if exact requirements contradict.
  For automatic drawings with these relations, round engine positions to nearest
  tick (ties toward positive infinity) and sizes up. Use these boxes for solving
  and output. Rounding shifts by at most half a tick and grows sizes by less than
  a tick. Solving may move positions further. Keep required centres exact.
  Off-grid implied leading edges give `undecided`. Never normalise hand geometry.

### Propose and check

`layout` proposes a drawing. `strict` turns hard defects into errors. `check(source,
resolved)` judges geometry from any producer. Verify requirements against the source
regardless of capability claims. Recompute evidence without trusting a stage's conclusions.
Keep failure, timeout and refusal separate from checked mathematical facts. Explanations carry
independently checkable witnesses.

Process relations in written order. Each adds information, agrees redundantly or contradicts,
closing the state. The final mathematical status is order-independent. Which relation is
redundant may depend on order.

| Status          | Witness                                                            | Check                          |
| --------------- | ------------------------------------------------------------------ | ------------------------------ |
| feasible        | the coordinates                                                    | substitute into every relation |
| determined      | equal finite lower and upper bounds for every coordinate           | check both tight bound paths   |
| most compact    | for each coordinate, a chain of tight relations back to the anchor | add the gaps along the chain   |
| contradictory   | a cycle of relations whose sum states `0 ≥ c` with `c > 0`         | add the relations of the cycle |
| underdetermined | a set of boxes that can shift together without breaking a relation | substitute the shift           |

Use exact integer difference weights and exact linear and grid checks for stated relations.
Bounded search may be `undecided`. See [ADR 0027](0027-two-sided-relation-bounds.md) and [ADR
0028](0028-exact-placement-objectives-and-equalities.md).

For drawn text use font-relative thresholds. Sum boundary allowances (DOM 1/64 em, tables
zero). Only a whole gap interval at or above the margin is `clear` and only overlap beyond
tolerance throughout is `defect`. Otherwise report `tight`. Retain nominal gap and allowance.
Never trust saved metrics as evidence or guarantee identical results across fonts.

### Invariants

| #   | Invariant                                                                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I11 | Every stage is deterministic; equal input gives equal output (extends I10 to each stage)                                                                 |
| I12 | After _place_: no two node boxes overlap, every node lies in its group                                                                                   |
| I13 | Every `required` constraint holds in the result, or layout fails naming it                                                                               |
| I14 | _Label_ returns the cheapest candidate; a remaining hard overlap appears in the report                                                                   |
| I15 | The report is a pure function of the source map and the resolved map and reads nothing a proposer produced; tests and diagnostics call the same function |
| I17 | Every status of relative placement comes with a witness that `check` accepts, for all generated systems                                                  |
| I18 | Scaling a map leaves its report unchanged                                                                                                                |
| I16 | `refine` never changes a node box or the view box                                                                                                        |

## Options

- Keeping a single port duplicates fixes. No one engine handles intent, relative placement,
  routing and step numbers. Reuse dagre and ELK as optional peers instead of implementing
  another layered engine.
- Avoid Graphviz's download and general constraint dependencies (WebCola, Kiwi). Prefer the
  dependency-free channel router to the WASM and distribution cost of libavoid. A [separate
  adapter](https://github.com/metronforge/concept-map/issues/107) requires a concrete need.

## Consequences

- ADR 0011's single `LayoutEngine` port becomes `Measurer`, `Placer` and `Router`; ADR 0021's
  levels become constraints; the open questions of 0021 (routing after relative placement,
  overlap) are decided by independent checks.
- Fixes for labels, numbers and loops apply to every engine and to hand layouts.
- The source format gains optional fields only; maps without them lay out as before.

The exact placement integration in [ADR 0033](0033-authoritative-exact-placement.md) separates
adopted measured models from browser display refinement. The existing fixed-geometry
refinement rule (I16) and separate drawing checks remain in force. See the [responsive
transformation
classes](../placement-architecture/responsive-geometry.md#transformation-classification).
