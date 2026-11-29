# Weights for preferred sketch pins

Keep the pin and arrow multipliers at 1. Across 283 boxes, this gives the
lowest mean translated pin distance on the original drawings for both engines.
Giving arrows four times their usual weight recovers three within-rank pairs
and removes 82 bends for ELK, but increases its mean distance by 2.68 units.
Dagre gains no matching pairs. Giving pins four times their usual weight
raises dagre's raw hard defects from 14 to 22.

Each row covers the same 23 maps. Within-rank matches are out of 114 pairs,
rank matches out of 1,559. Distance is the mean Euclidean distance in drawing
units after removing each map's average translation. Defects, crossings and
bends are totals. Required pin centres were exact on all 23 maps for both
engines in the separate, original-size required-pin check.

| Engine | Width    | Pin / arrow multiplier | Within-rank matches | Rank matches | Distance | Hard defects | Crossings | Bends |
| ------ | -------- | ---------------------- | ------------------- | ------------ | -------- | ------------ | --------- | ----- |
| ELK    | Original | 1/4                    | 106                 | 1421         | 171.1301 | 0            | 0         | 444   |
| ELK    | Original | 1                      | 103                 | 1421         | 168.4475 | 0            | 0         | 526   |
| ELK    | Original | 4                      | 103                 | 1421         | 169.0047 | 0            | 0         | 544   |
| ELK    | 39 em    | 1/4                    | 88                  | 1398         | 255.5992 | 0            | 0         | 766   |
| ELK    | 39 em    | 1                      | 89                  | 1401         | 250.8443 | 0            | 0         | 800   |
| ELK    | 39 em    | 4                      | 87                  | 1398         | 253.2620 | 0            | 0         | 804   |
| dagre  | Original | 1/4                    | 54                  | 1277         | 230.2859 | 14           | 9         | 155   |
| dagre  | Original | 1                      | 54                  | 1277         | 230.2829 | 14           | 9         | 155   |
| dagre  | Original | 4                      | 50                  | 1276         | 244.3748 | 22           | 11        | 158   |
| dagre  | 39 em    | 1/4                    | 51                  | 1265         | 432.2220 | 19           | 11        | 164   |
| dagre  | 39 em    | 1                      | 51                  | 1265         | 432.2220 | 19           | 11        | 164   |
| dagre  | 39 em    | 4                      | 47                  | 1265         | 433.2210 | 22           | 12        | 165   |

## Reproduction

Use the placement code from commit `ebb830f` and the accompanying
`scripts/sketches/score.mjs`. For each trial, start with the original
`src/layout/relations/sketch-placement.ts` in a scratch copy.

- For 1, use the original weights.
- For 1/4, multiply each weight returned by `arrowObjective` in
  `sketchPlacement` by 4. This preserves the relative weights of free,
  ordinary and main-path arrows and keeps all weights integral.
- For 4, set the weight returned by `pinObjective` to 4.

Run the following for each ratio, setting `ratio` to a distinct directory
name such as `quarter`, `one` or `four`. Each directory receives one JSON
report per map and a summary with the totals used above. The width argument
applies to preferred layouts.

```sh
npm run build
for engine in elk dagre; do
  node scripts/sketches/score.mjs "/tmp/sketch-weights/$ratio/$engine/raw" "$engine"
  node scripts/sketches/score.mjs "/tmp/sketch-weights/$ratio/$engine/narrow" "$engine" 39
done
```
