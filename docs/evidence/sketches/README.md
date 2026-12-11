# Book sketches with preferred pins

## Results with the relation solver

Each row covers 23 hand-drawn maps and 283 pinned boxes. Within-rank agreement
counts pairs that keep their order across a hand-drawn rank. Rank agreement
counts pairs that keep their order along the reading direction. Distance is
the mean Euclidean distance per box after removing each map's average shift.
Defects, crossings and bends are totals for the preferred drawings.

| Engine | Width    | Within-rank pairs | Rank pairs | Distance | Hard defects | Crossings | Bends |
| ------ | -------- | ----------------- | ---------- | -------: | -----------: | --------: | ----: |
| ELK    | Original | 103/114           | 1440/1559  |   164.63 |            0 |         0 |   506 |
| ELK    | 39 em    | 99/114            | 1432/1559  |   217.55 |            0 |         0 |   550 |
| dagre  | Original | 64/114            | 1289/1559  |   220.23 |            8 |         6 |   154 |
| dagre  | 39 em    | 79/114            | 1293/1559  |   226.40 |            7 |         8 |   251 |

The joint proposal is selected on 2 original-size ELK maps, 13 narrow ELK maps,
1 original-size dagre map and 15 narrow dagre maps. Every other map keeps its
previous drawing exactly. Each accepted proposal preserves raw and refined hard
defect and crossing counts and both order counts. Natural drawings also keep
their previous bend ceiling. When guarded counts tie, lower translated pin
distance or fewer bends can decide. Exact ties keep the previous drawing.

Compared with 0.4.1, narrow ELK gains 10 within-rank pairs, removes 250 bends and
reduces distance from 250.84 to 217.55. Narrow dagre gains 26 within-rank pairs,
removes 8 hard defects and 1 crossing, and reduces distance from 431.08 to 226.40.
Its 87 extra bends are allowed by the guarded order and defect gains. ELK stays
free of hard defects and crossings at both widths. Both engines place all 23
required sketches exactly in the separate original-size check.

The 90% within-rank target remains unmet for narrow ELK (86.84%) and dagre at
either width (56.14% and 69.30%). Dagre still has defects and crossings. Shared
channel spacing can add crossings to otherwise certified placements: on two
diagnosed dagre maps, 0-1 increases from 2 to 8 and 1-3 from 0 to 2. Consistent
shared-track ordering is a separate next step. This comparison keeps the safe
per-map gains rather than claiming one accepted joint optimum for every map.

The [solver reports](solver/) are grouped by engine and width. Each directory
holds one JSON file per map and a summary for the corresponding table row.
Each map's `selection` records the chosen variant, reason, decisive measures,
both candidates' independent measurements and the fixed/free counts when a
certified proposal survives routing and safety. `pinDistance` in this record is
a sum; the table reports its per-box mean. A rejected proposal has null counts.
Summary files also count joint selections and retained existing drawings.
Run these commands from the repository root to reproduce the reports. The 39 em run
uses width-aware layout and refinement with the server font table.
CI runs all four scorers on each change. The original ELK guards remain;
additional guards retain the measured levels above for order, translated pin
distance, hard defects, crossings and bends. Count limits are exact; distance
ceilings round up to the next millionth of a drawing unit.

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

[The pair trace](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/overlapping-pairs.md) follows each within-rank miss whose
drawn boxes still overlap on the rank axis. The first table records the trace
before port selection changed (commit `0769597`). To reproduce the second table,
use commit `0f47e1c` and run
`npm run build` and then `node scripts/sketches/trace-order.mjs` from the
repository root. The script uses the same server measurements as the scorer.

[The separate-rank trace](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/disjoint-pairs.md) covers the other 17 misses.
It records whether the rank-group proposal aligns each pair and which forward
arrows require a gap between the boxes. After building commit `0f47e1c`, run
`node scripts/sketches/trace-order.mjs --disjoint` to reproduce the table.

## Pin distance and arrow straightness

[The weight comparison](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/weights.md) scores three ratios on the 23 book sketches
with both engines, at the original size and at 39 em. It records the weights
selected for preferred pins and how to reproduce the measurements.

## Dagre routes on sketch 4-4

The [route trace for 4-4](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/dagre-4-4.md) records which box placements could be
routed and compares a single-arrow repair at two widths. After building, run
`node scripts/sketches/trace-dagre-routes.mjs` to reproduce it.

## Dagre order across all sketches

The [dagre order trace](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/dagre-order.md) measures the best within-rank agreement
at each placement and routing check for the 23 original-size maps. To reproduce
the table, build the layout from commit `1a0e0a7` and run
`node scripts/sketches/trace-dagre-order.mjs` with that build.

The [return-arrow trace for 2-1](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/dagre-2-1.md) compares aligned ports on two
arrows separately and together, at the original size and at 39 em. Run
`node scripts/sketches/trace-dagre-2-1.mjs` after building commit `a6f6671`.

The [bend trace for 4-3 and 6-1](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/dagre-bends.md) identifies the individual arrows
that can recover sketch order within the engine bend count. Build the layout
at `0e6345b` and run `node scripts/sketches/trace-dagre-order.mjs --bends`.

## Dropped sketch relations

The [contradiction reports](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/contradictions/README.md) list every dropped order
pair and rank-group relation by map for both engines at original size, with
the checked cycles and the affected pins reported through `onUnsupportedHints`.
They include reproduction commands and a summary of the counts.

## Why a joint drawing is not selected

[The selection trace](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/selection/README.md) records every retained existing
book drawing at both widths with both engines. It separates placement,
routing and safety rejections from losses in the final guarded comparison,
and lists the checks or measures that decide each case.

The [acceptance automaton](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/automaton/README.md) names the ordered guards and
accounts for all 92 outcomes, including selected joint drawings. It separates
crossing losses at proposal safety from crossing losses in final comparison,
and records the unobserved rejection paths before certificate mapping.
