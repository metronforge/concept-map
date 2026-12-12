# ADR 0034: one placement component, one state

Status: accepted by the author on 11 Dec 2026, in the review of #367.
Implemented in #367 for stated relations, same-rank groups and required pins;
the preferred-pin sketch stage keeps its own optimisation until the review of
the mathematics. Amends [ADR 0032](0032-shared-exact-placement-state.md) and
[ADR 0033](0033-authoritative-exact-placement.md).

## Context

ADR 0032 chose one exact placement state per axis and branch, read by every
operation. It was not implemented. ADR 0033 replaced it as the integration
contract with an authority design: a source ledger, scoped receipts,
independent replay of every claim and accounted work.

The result on 10 Dec 2026, measured on the integration branch of #367
([inventory](https://github.com/metronforge/concept-map/blob/13fac88f/docs/evidence/unification/README.md)):

- About twenty functions still compute coordinates, each from its own model
  of the problem, in `relations/`, `difference/`, `exact/`, `math/` and the
  top-level placement stages. The pipeline still places stated relations as
  a later stage over the drawing of the other hints.
- The new exact layer (`math/`, `shadow/`) mostly admits and checks what
  those functions propose. It does not compute the placement itself.
- `math/` and `relations/` import each other (22 and 18 imports).
- The admission gate of the measured request accepts at most 24 coordinates
  (12 nodes). The number was the envelope of the first pilot slice, not a
  measured production limit. It refuses 11 of the 23 book maps.
- Acceptance was judged on proofs and receipts. Drawing quality and layout
  time were not part of it.

## Decision

1. **ADR 0032 is the target again.** One state per axis and branch, held by
   one component; every operation reads it and none rebuilds it. Its items
   stand unless this record changes them.
2. **ADR 0033 becomes diagnostics.** Ledger, receipts, scoped authority,
   replay and per-operation accounting leave the placement path. They
   survive only as an explanation built when placement fails: which hints
   contradict each other, checked against the original rows. A successful
   placement is accepted by the existing drawing checks.
3. **One component.** `src/layout/math` is the only place that solves. It
   owns the rows with their source identity and strength, the state, insert
   and withdraw of hint groups, a feasible point, the representative closest
   to the engine drawing, rounding to the grid and the explanation of a
   failure. It imports nothing from the rest of the layout; everything else
   may import it. A dependency rule enforces the direction.
4. **Hints become rows, they do not solve.** Code for a hint kind translates
   the hint into rows and reads the result back. It does not keep its own
   solver or its own model of the problem. Specialised algorithms (graph
   paths, flows, pivots) are representations inside the one state, not
   separate entry points.
5. **No staged placement.** All hints of a map enter the one state:
   required groups first, then preferences in a fixed order. Engine
   coordinates are a starting point and an objective, never a fact.
6. **Mathematics after unification.** The representation inside the state,
   exactness, limits and size targets (maps up to about 100 nodes) are
   decided in a separate review once the component exists, with no
   duplicates. Until then the existing algorithms are moved, not rewritten.
7. **Acceptance in user terms.** Changes to the placement core are judged
   on drawing quality on the current measured geometry, layout time and
   determinism, together with the existing tests and checks.

## Consequences

- #367 carries the unification as a sequence of changes. The bounded retry
  experiment and the extension of the admission layer are not continued.
- Modules that no production path uses are removed, together with tests and
  research scripts that exist only for them. Evidence pinned to a commit
  stays reproducible at that commit.
- The pilot admission gate disappears with the admission layer. Whatever
  limits the state needs are explicit and global per layout call.
- Recalibrating the quality thresholds, which were recorded on drawings
  with stale box sizes, is a separate author decision.
- The stated model and the source rows of the state follow one lane policy:
  the source charges no room for empty lanes, and the room the engine keeps
  for them is a conditional row (certificate model v3, policy
  `emptyLaneExtent: 0`). This matches the placements the authority accepted;
  the author confirmed it on 11 Dec 2026.
