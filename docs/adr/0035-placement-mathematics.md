# ADR 0035: the mathematics of the placement state

Status: proposed. Decisions taken by the author on 11 Dec 2026 in the review
of the mathematics that followed the unification of #367. Builds on
[ADR 0034](0034-one-placement-component.md).

## Context

After #367, stated relations, same-rank groups and required pins go through
one placement state per axis: an affine state x = p + N·t for the
equalities, an exact rational simplex for the point nearest the engine
drawing in L1, then rounding to the 1/64 grid with a lattice or
neighbourhood search when rounding fails. The preferred-pin sketch keeps its
own longest-path and min-cost-flow optimisation.

Three problems remain:

- Non-overlap is a disjunction (separate a pair on x or on y). It is decided
  by a heuristic: take the engine's order, reverse a pair or defer it to the
  other axis when it conflicts. A bad first choice cannot be repaired by the
  second axis, so a map can be refused although a drawing exists.
- The objective is a weighted L1 distance to the engine drawing, with hint
  boxes 16 times cheaper to move than other boxes. It does not say what a
  good drawing is.
- Exact rational arithmetic on a dense simplex takes about 4 s per axis on a
  100-node map.

## Decision

1. **What must never happen.** Boxes never merge: no two boxes overlap, and
   a placement that cannot avoid it is refused with the hints that force it.
   How this is achieved is secondary.
2. **A lexicographic objective.** In order of priority:
   1. hard hints, non-overlap and lane containment;
   2. the logical structure: connections, alignments and order are kept, and
      nothing leaves its container;
   3. the sketch: pins and straight arrows together, in one weighted sum;
   4. closeness to the engine drawing.

   Each level is optimal given the levels before it. Where a solver needs a
   single objective, dominating weights reproduce this order exactly, since
   all quantities are bounded integers in ticks.

   Amended on 12 Dec 2026: pins and straight arrows were two levels, pins
   first. On the book maps that order made every sketch score worse,
   including pin distance (Dagre natural: 220.8 → 241.3, bends 154 → 164,
   crossings 6 → 9). After routing, a candidate is published only if it adds
   no bends or crossings, so candidates pulled harder to the pins are
   refused. The opposite strict order cuts bends (ELK natural 516 → 434) but
   is mixed on the other measures. Level 3 therefore keeps the current
   weights (pins 1; arrows 1, 2 or 4); tuning them is issue #372.

3. **Two axes: solve separately, search jointly only on conflict.** Each
   axis is solved on its own, which is fast and covers almost every map.
   When that fails, a bounded search branches only on the pairs named in the
   explanation of the conflict, over the four sides of each pair. A box that
   blocks an arrow is such a pair too. The search finds a placement without
   merged boxes if one exists, or names the hints that force a merge.
4. **Two modes, chosen by the rows of the map.**
   - _Flow mode._ When every row is a difference `x_v - x_u ≥ g` or `= g`
     (rank gaps, separations, lanes, pins, edge alignment, the sketch and
     its straight-arrow terms), the problem is the dual of a min-cost flow.
     Its matrix is totally unimodular, so the optimum is integral in ticks:
     no rounding and no lattice search. The existing min-cost flow moves
     inside the component and serves both stated hints and the sketch.
   - _General mode._ Rows with three or more coordinates (`between`,
     `equalSpacing`) keep the current exact path until issue #368 makes it
     fast: solve in floating point, round to the grid, check the rounded
     point exactly against the original rows, and fall back to the exact
     path only when the check fails.

   The mode follows from the rows, so the same map always lays out the same
   way. Comparing drawings by eye is part of acceptance, never a switch.

5. **Exactness.** Every published point is checked exactly against the
   original rows; a failed check never publishes. Floating point may find a
   point, but never certifies one.
6. **Speed.** A whole layout of a 100-node map takes under 1 s in Node.
7. **Duplicates.** Procedures in `src/layout/math` that the state covers are
   removed only after an audit and only when drawings and sketch scores stay
   the same. A change of method is shown to the author first. The audit of
   11 Dec 2026 removed the procedures that only tests called; the grid search
   waits for #368, the longest paths of the sketch for flow mode, and the
   retry with the source order for the joint search.

## Consequences

- The sketch stage stops being a second solver: it becomes flow mode of the
  one state, and its scores are the acceptance measure for that change.
- The refusal of one ELK case in #367 (an arrow the old stage routed after
  trying several cross-axis orders) is resolved by the joint search on
  conflict.
- The weights 1 and 16 of #367 are replaced by the lexicographic levels;
  the weights inside the sketch level stay until #372.
- Exact certificates stay for refusals: the explanation names source paths
  checked against the original rows.

## Amendment of 12 Dec 2026: what was built, and where it differs

The solver epic closed on 12 Dec 2026. This section records the decisions
taken while finishing it, and where the code still differs from the
decision above.

- **The sketch in mixed maps.** Where preferred pins sit beside stated
  relations, required pins or same-rank groups, only the pins that the
  drawing already honours (box centre on the pin) enter the state. They form
  the sketch level, with a weight of one more than the sum of the closeness
  weights. Pins the sketch stage turned down stay out: pulling them back made
  arrows unroutable and refused 5 of the first 12 test maps. Maps whose only
  hints are preferred pins keep the separate sketch stage (#378).
- **Joint search.** Sides are chosen within budgets of 32 placements for
  overlapping pairs and 9 for blocked arrows (#408). A placement that needs more
  choices is refused, so the search does not yet find every drawing that
  exists.
- **Closeness.** Inside level 4, boxes that a hint places still weigh 1 and
  the other boxes 16. The levels above it are separate.
- **Exact order of levels.** One more than the closeness sum makes the order
  exact on difference rows, where moving a set of boxes by one tick is
  enough to reach the optimum. On rows with three coordinates the same
  weight is used without that proof.
- **Flow mode.** Alignments whose anchors differ by a whole number of ticks
  are differences; a narrowed set of them is checked by a positive-cycle
  search instead of the simplex, with the same answers.
- **Speed.** Decision 6 holds only on part of the maps. On random 100-node
  maps with 1–3 required hints, layouts take 0.06–2.1 s, and some take over
  60 s. The remaining causes are tracked in #368.

## Amendment of 12 Dec 2026: simpler presentation rules

Decided after research #390; only centre alignment is built (#393). A
narrow layout **converges** when page-sized text does; 849 of 1,488 did not.

- **Centre alignment** rounds to a whole tick: every alignment is a difference.
- **Narrow presentation.** Text is never shown below page size, and the
  library adds no scrolling: a narrow layout is used only when it converges,
  otherwise the natural drawing keeps page-sized text and the host scrolls.
  Nothing is judged at an unreachable scale (1,188 of 1,384 Dagre
  judgements at 39 em were, #391). The wide → narrow → panel order stays.
- **Visit numbers** keep the reservation made at natural size. In a narrow
  layout they take a free slot along their node's border after
  placement, top-right corner first; with none free they stay in the corner
  and the contact is reported. Boxes and arrows never move for them. No
  converged drawing had a visit-number or callout defect, so rank gaps do
  not follow the occupied extent (#264 item 1).
- **The sketch** is to give discrete facts, not coordinates: each node's
  rank, the order within a rank, the side of neighbours in other ranks and
  the order of box sizes, as difference rows in flow mode. Proportions are a
  weaker level below them. The sketch stage stays until this is measured.
