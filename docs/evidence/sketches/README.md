# Book sketches with preferred pins

## Results with the relation solver

Each row covers 23 hand-drawn maps and 283 pinned boxes. Within-rank agreement
counts pairs that keep their order across a hand-drawn rank. Rank agreement
counts pairs that keep their order along the reading direction. Distance is
the mean Euclidean distance per box after removing each map's average shift.
Defects, crossings and bends are totals for the preferred drawings.

| Engine | Width    | Within-rank pairs | Rank pairs | Distance | Hard defects | Crossings | Bends |
| ------ | -------- | ----------------- | ---------- | -------: | -----------: | --------: | ----: |
| ELK    | Original | 103/114           | 1421/1559  |   168.45 |            0 |         0 |   526 |
| ELK    | 39 em    | 89/114            | 1401/1559  |   250.84 |            0 |         0 |   800 |
| dagre  | Original | 64/114            | 1289/1559  |   220.35 |            8 |         6 |   154 |
| dagre  | 39 em    | 53/114            | 1266/1559  |   431.08 |           15 |         9 |   164 |

At original size, ELK meets the 90% within-rank and 89.9% rank targets
(90.35% and 91.15%). Dagre reaches 56.14% and 82.68%. Both engines beat the
234-unit distance target at original size. At 39 em, both exceed that distance
and fall below both order targets. ELK draws every map without hard defects
or crossings at both widths. On dagre, six original-size maps account for
the remaining defects and crossings. In the separate required-pin check,
both engines place every centre exactly on all 23 maps.

The [solver reports](solver/) are grouped by engine and width. Each directory
holds one JSON file per map and a summary for the corresponding table row.
Run these commands from the repository root to reproduce the reports. The 39 em run
uses width-aware layout and refinement with the server font table.
CI runs the original-size ELK scorer on each change. It requires at least
103/114 within-rank agreement and 1,421/1,559 rank agreement, with zero
hard defects and zero crossings.

```sh
npm run build
for engine in elk dagre; do
  node scripts/sketches/score.mjs "docs/evidence/sketches/solver/$engine/raw" "$engine"
  node scripts/sketches/score.mjs "docs/evidence/sketches/solver/$engine/narrow" "$engine" 39
done
```

## Historical ELK baseline (0.3.2)

The JSON files beside this README record the engine drawings from commit
`5045feb`, before the shared solver placed preferred pins.

Each `<map-id>.json` scores one of the 23 book maps against its hand drawing.
The source map keeps the book's nodes, arrows, lanes, labels and scenarios,
removes resolved geometry, and pins each box at the hand drawing's centre.
The `hand` and `preferredElk` fields contain the same `check()` quality figures:
hard defects, crossings, bends and first-scenario reading share. The ELK field
also records mean and maximum distance from the pin to each drawn box centre.
`sketchOrder` compares every pair of box centres with the hand drawing. Pairs
at different hand ranks test order along the reading axis; pairs at the same
hand rank test order across it. Pairs tied on the tested axis are omitted.
Each report gives matching and eligible pair counts and their share;
`summary.json` weights every eligible pair equally across maps.
`requiredElk` and `requiredDagre` attempt the same source map with exact pins.
A drawn result records whether every centre is exact (within 0.000001 drawing
units), whether its hard defect count stays within the hand drawing's count,
and its quality figures. A failed result records the error type and message;
it contributes to neither success count in `summary.json`.

`pinDistance.absolute` uses the stated drawing coordinates. The optional
`afterTranslation` figure removes only the average x and y offset between the
two drawings; it helps distinguish a shifted drawing from a changed arrangement.
It does not affect the required absolute distance or any layout output. The
summary also totals crossings and bends, and gives the mean reading share
across maps. Each map has equal weight in that mean. These figures keep an
option that moves boxes nearer its pins from hiding a loss in arrow clarity.

At commit `5045feb`, run `npm run build` and then
`node scripts/sketches/score.mjs /tmp/book-sketch-baseline` to reproduce these reports. `summary.json` aggregates the 23 per-map files.
The measurements use the server font table, as in the comparison page. The
browser visual checks use real fonts separately.

In that baseline, preferred sketches used the engine drawing directly. The post-ELK straightening
pass was disabled because it reduced agreement within hand-drawn ranks. The
baseline scorer required preferred ELK to preserve at least 84 of 114 such pairs.
All 23 required sketches remain exact with both engines.

Across 283 boxes, preferred ELK has 0 hard defects, 0 crossings and 962
bends, versus 14, 19 and 260 in the hand drawings. Its mean absolute pin
distance is 305.75 drawing units; the maximum is 1,306.73. After removing
translation, the mean is 201.54. Mean reading share is 0.852 for ELK and
0.667 for the hand drawings. Interactive layering alone kept 45 of 114
within-rank pairs (39.5%) with no crossings. Interactive crossing minimization
alone kept 84 pairs (73.7%) with 228 crossings; interactive node placement
alone kept 84 pairs with no crossings. Using both kept 110 pairs (96.5%) with
228 crossings. Interactive cycle breaking did not change that result.
Replacing interactive crossing minimization with semi-interactive crossing
minimization kept 84 pairs (73.7%) and no crossings, even with interactive
node placement. ELK's global interactive flag gave the same figures. Adding
semi-interactive crossing minimization to the interactive crossing strategy
left the 110 pairs and 228 crossings unchanged.

Preferred pins keep about 90% of the sketch's rank order and about 74% of the
order within ranks: 1,402 of 1,559 box pairs (89.9%) keep their hand rank
order, and 84 of 114 pairs (73.7%) keep their order within a hand-drawn rank.
The selected interactive layering and node placement set has zero hard defects
and zero crossings. The alternative with interactive crossing minimization
kept 110 within-rank pairs (96.5%) but made 228 crossings, above the hand
drawings' 19. Exact positions need `required` pins.

Required pins draw all 23 maps with both ELK and dagre. Every map has exact
box centres and no more hard defects than its hand drawing. Selecting arrow
ports from the pinned box positions lets the channel router draw horizontal
peer arrows that previously retained vertical engine ports. Where pinned
boxes overlap, arrows use ports outside both boxes instead of facing ports
inside their neighbour. Label placement also keeps arrow labels clear of step
numbers drawn on boxes.

## Where preferred sketch order is lost

[The pair trace](overlapping-pairs.md) follows each within-rank miss whose
drawn boxes still overlap on the rank axis. The first table records the trace
before port selection changed (commit `0769597`). To reproduce the second table,
use commit `0f47e1c` and run
`npm run build` and then `node scripts/sketches/trace-order.mjs` from the
repository root. The script uses the same server measurements as the scorer.

[The separate-rank trace](disjoint-pairs.md) covers the other 17 misses.
It records whether the rank-group proposal aligns each pair and which forward
arrows require a gap between the boxes. After building commit `0f47e1c`, run
`node scripts/sketches/trace-order.mjs --disjoint` to reproduce the table.

## Pin distance and arrow straightness

[The weight comparison](weights.md) scores three ratios on the 23 book sketches
with both engines, at the original size and at 39 em. It records the weights
selected for preferred pins and how to reproduce the measurements.

## Dagre routes on sketch 4-4

The [route trace for 4-4](dagre-4-4.md) records which box placements could be
routed and compares a single-arrow repair at two widths. After building, run
`node scripts/sketches/trace-dagre-routes.mjs` to reproduce it.

## Dagre order across all sketches

The [dagre order trace](dagre-order.md) measures the best within-rank agreement
at each placement and routing check for the 23 original-size maps. To reproduce
the table, build the layout from commit `1a0e0a7` and run
`node scripts/sketches/trace-dagre-order.mjs` with that build.

The [return-arrow trace for 2-1](dagre-2-1.md) compares aligned ports on two
arrows separately and together, at the original size and at 39 em. Run
`node scripts/sketches/trace-dagre-2-1.mjs` after building commit `a6f6671`.

The [bend trace for 4-3 and 6-1](dagre-bends.md) identifies the individual arrows
that can recover sketch order within the engine bend count. Build the layout
at `0e6345b` and run `node scripts/sketches/trace-dagre-order.mjs --bends`.

## Dropped sketch relations

The [contradiction reports](contradictions/README.md) list every dropped order
pair and rank-group relation by map for both engines at original size, with
the checked cycles and the affected pins reported through `onUnsupportedHints`.
They include reproduction commands and a summary of the counts.
