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

Open for the review: a sparse or graph representation for difference-only
blocks (where the nearest point is a min-cost flow), and whether the pulled
boxes can be limited to those the rows touch.

Reproduce: `npm run build && node docs/evidence/unification/state-scaling.mjs`.
