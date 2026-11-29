# Why dagre keeps five defects on sketch 4-4

Three arrows cross boxes in the original drawing. `stop_budget` crosses
`collect` and `failed`, `dispatch_fresh` crosses `copies` and `outcome`, and
`retry_outcome` crosses `fresh`. Together these account for five of dagre's
14 hard defects across the 23 original-size book sketches.

The channel router completed eight of the 18 routes it tried on solver
placements. All eight clear the five defects. Each exceeds both the original
drawing's two crossings and its 13 bends. The closest candidate that preserves
all six within-rank pairs has three crossings and 16 bends. All three crossings
involve `stop_budget`.

| Box placement                | Within-rank matches (of 6) |     Moved arrows | All arrows | Moved arrows with new sides |
| ---------------------------- | -------------------------: | ---------------: | ---------: | --------------------------: |
| Engine                       |                          5 | Original: 2 / 13 |     3 / 30 |                           — |
| Cross axis, engine order     |                          4 |           4 / 32 |     4 / 32 |                      4 / 34 |
| Cross axis, sketch order     |                          6 |          15 / 28 |    15 / 28 |                      8 / 24 |
| Rank axis                    |                          — |         No route |   No route |                    No route |
| Rank then cross axis         |                          6 |         No route |   No route |                      3 / 16 |
| Grouped rank axis            |                          — |         No route |   No route |                    No route |
| Grouped rank then cross axis |                          5 |         No route |   No route |                      3 / 22 |

Cells give crossings / bends at original size. “No route” means the router
could not return a path for every requested arrow.

## Changing one arrow

With the engine boxes fixed, connecting the right sides of `dispatch` and
`fresh` lets their arrow avoid both intervening boxes. Keeping every other
arrow yields the same result at the original size and at 39 em.

| Route                           | Within-rank matches | Hard defects | Crossings | Bends |
| ------------------------------- | ------------------: | -----------: | --------: | ----: |
| Original                        |                   5 |            5 |         2 |    13 |
| Only dispatch to fresh rerouted |                   5 |            3 |         1 |    13 |

The single-arrow trial passes the existing route safety check at both widths.
It identifies a candidate the layout could consider when an engine arrow
crosses a box. The current whole-map comparison would also need to recognize
the defect reduction on a tie in order, bends and pin distance.

From the repository root, run `npm run build` followed by
`node scripts/sketches/trace-dagre-routes.mjs`. The script uses dagre and
the server font table. For the 39 em trial it remeasures from the first
single-arrow drawing and refines annotations at the resulting width.
