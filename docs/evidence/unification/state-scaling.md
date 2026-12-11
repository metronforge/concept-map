# Placement state on larger maps

Input for the review of the mathematics after unification (ADR 0034, item 6):
how the placement state scales towards the target of about 100 nodes. One
axis, generated rows: a chain of separations, an alignment per five boxes, a
midpoint per ten boxes and one pin; every box is pulled to its engine position.
Median of three runs on a two-core cloud machine, `68db101`.

| Boxes | Rows | Result | Insert and solve |
| ----: | ---: | ------ | ---------------: |
|    10 |   11 | point  |            12 ms |
|    20 |   24 | point  |            41 ms |
|    50 |   63 | point  |           386 ms |
|   100 |  128 | point  |         4,052 ms |
|   150 |  193 | point  |        13,554 ms |

At 100 boxes (80 free parameters after the equalities) inserting all rows
into the affine state takes 38 ms, finding any point 225 ms, and the point
nearest the engine drawing 4,981 ms. The cost is the dense exact simplex with
two rows and one column per pulled box, not the equality state. Book maps have
at most 20 nodes, where the state stays under 50 ms per axis.

Since 11 Dec 2026 an axis whose rows are all difference bounds takes the
flow mode instead: the nearest point is the dual of a min-cost flow, whole
ticks without rounding. On a difference-only variant of these rows (chain,
alignments, pin and 2n further separations) it takes 9.5 ms at 100 boxes and
72 ms at 200. Rows with three coordinates (the midpoints) keep the general
path above until it is made fast.

Reproduce: `npm run build && node docs/evidence/unification/state-scaling.mjs`.
