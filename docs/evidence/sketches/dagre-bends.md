# Two arrow changes recover sketch order on dagre maps 4-3 and 6-1

On both original-size maps, the public drawing misses two within-rank pairs
that a safe solver placement can preserve. The cheapest such placement costs
three bends above the engine count. Changing the ends of two arrows on that
placement clears the cap on each map.

| Map | Drawing or arrow changed | Exit → entry   | Within-rank matches | Bends | Hard defects | Crossings |
| --- | ------------------------ | -------------- | ------------------: | ----: | -----------: | --------: |
| 4-3 | Public drawing           |                |                 2/6 |    10 |            0 |         0 |
| 4-3 | Solver placement         |                |                 4/6 |    13 |            0 |         0 |
| 4-3 | limit                    | bottom → left  |                 4/6 |    11 |            0 |         0 |
| 4-3 | parallelShard            | bottom → right |                 4/6 |    10 |            0 |         0 |
| 6-1 | Public drawing           |                |                 4/6 |     8 |            0 |         0 |
| 6-1 | Solver placement         |                |                 6/6 |    11 |            0 |         0 |
| 6-1 | save                     | top → left     |                 6/6 |     9 |            0 |         0 |
| 6-1 | dom                      | right → right  |                 6/6 |     7 |            0 |         0 |

The changes within each map are cumulative. On 4-3, the solver route for
`limit` uses three bends and `parallelShard` uses two. Their replacements
use one each. On 6-1, `save` drops from three bends to one and `dom` from four
to two. That last arrow leaves and enters on the same side.

After building the layout at `0e6345b`, run
`node scripts/sketches/trace-dagre-order.mjs --bends` with this trace script.
It lists the bend counts of every engine and proposed arrow. It selects the
first safe candidate with the fewest bends among those that beat the public
drawing's within-rank order. Holding its boxes fixed, it tries each arrow
with all 16 pairs of box sides. It keeps the largest bend reduction that passes
the route safety checks against both the engine and the preceding drawing,
then repeats until it clears the engine bend cap or finds no improvement.
The public rows come from the original-size dagre sketch scorer. The engine
on 6-1 starts with two hard defects, which public layout already removes.

The trial covers the original-size drawings. A production change would also
need to preserve the 39 em scores and account for the cost of testing port
choices across all sketches.
