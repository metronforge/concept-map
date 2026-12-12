## Commit and commands

Measured `fb745ef4793142124606a2aab474ad9962de1a07` on Linux with Node 24.22.3 at natural width, one timed run per case with a 120 s timeout and one child at a time.

```sh
npm ci && npm run build && node scripts/research/placement-tail/tail.mjs
node scripts/research/placement-tail/summary.mjs q1
node scripts/research/placement-tail/summary.mjs q2
node scripts/research/placement-tail/summary.mjs q3
```

## Q1 table

Median / maximum seconds per layout include refusals and charge nested work to the outermost phase, so Sketch includes the adapter on facts and Relations includes routing on random maps.

| Set    | Engine | OK / refused / timeout | Total         | Adapter       | Relations     | Sketch        | Routing       | Annotations   | Other         |
| ------ | ------ | ---------------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- | ------------- |
| facts  | dagre  | 23 / 0 / 0             | 0.503 / 3.389 | 0.000 / 0.000 | 0.128 / 0.926 | 0.305 / 2.136 | 0.004 / 0.026 | 0.012 / 0.224 | 0.049 / 0.076 |
| facts  | elk    | 23 / 0 / 0             | 0.456 / 2.246 | 0.000 / 0.000 | 0.036 / 1.295 | 0.327 / 0.820 | 0.005 / 0.016 | 0.012 / 0.191 | 0.048 / 0.082 |
| random | dagre  | 6 / 4 / 0              | 0.264 / 6.958 | 0.027 / 0.030 | 0.212 / 6.909 | 0.000 / 0.000 | 0.000 / 0.000 | 0.004 / 0.004 | 0.021 / 0.022 |
| random | elk    | 8 / 2 / 0              | 0.483 / 9.221 | 0.140 / 0.237 | 0.288 / 9.063 | 0.000 / 0.000 | 0.000 / 0.000 | 0.003 / 0.004 | 0.022 / 0.024 |

## Q2 table

Each cell gives median / maximum calls per layout and median / maximum inclusive seconds, with preferred trials, prefix restores and side retries counted separately within `relation-selection.solve`.

| Calls · seconds               | facts dagre                | facts elk                  | random dagre                | random elk                 |
| ----------------------------- | -------------------------- | -------------------------- | --------------------------- | -------------------------- |
| placeModel                    | 270 / 1778 · 0.015 / 0.121 | 126 / 1036 · 0.012 / 0.097 | 11.5 / 1017 · 0.033 / 0.815 | 12.5 / 825 · 0.029 / 0.483 |
| Flow point                    | 48 / 120 · 0.005 / 0.028   | 38 / 120 · 0.005 / 0.031   | 4 / 51 · 0.015 / 0.364      | 2 / 55 · 0.015 / 0.159     |
| Cycle proof                   | 222 / 1658 · 0.010 / 0.093 | 84 / 916 · 0.007 / 0.066   | 8.5 / 966 · 0.019 / 0.451   | 10.5 / 770 · 0.015 / 0.326 |
| Exact via placeModel          | 0 / 0 · 0.000 / 0.000      | 0 / 0 · 0.000 / 0.000      | 0 / 0 · 0.000 / 0.000       | 0 / 0 · 0.000 / 0.000      |
| Direct placeInState           | 0 / 0 · 0.000 / 0.000      | 0 / 0 · 0.000 / 0.000      | 0 / 17 · 0.000 / 1.548      | 0 / 37 · 0.000 / 3.491     |
| solveLp                       | 0 / 0 · 0.000 / 0.000      | 0 / 0 · 0.000 / 0.000      | 0 / 17 · 0.000 / 1.433      | 0 / 37 · 0.000 / 3.171     |
| selectRelations               | 1 / 1 · 0.023 / 0.127      | 1 / 1 · 0.018 / 0.094      | 1 / 1 · 0.042 / 0.397       | 1 / 1 · 0.044 / 0.253      |
| All solve calls               | 24 / 60 · 0.025 / 0.225    | 19 / 60 · 0.021 / 0.178    | 2 / 17 · 0.050 / 3.725      | 1 / 17 · 0.044 / 5.099     |
| Preferred trials              | 16 / 30 · 0.021 / 0.125    | 16 / 30 · 0.015 / 0.092    | 0 / 0 · 0.000 / 0.000       | 0 / 0 · 0.000 / 0.000      |
| Initial and restored prefixes | 11 / 30 · 0.009 / 0.100    | 1 / 30 · 0.002 / 0.087     | 1 / 1 · 0.042 / 0.397       | 1 / 1 · 0.044 / 0.252      |
| Side retries                  | 0 / 0 · 0.000 / 0.000      | 0 / 0 · 0.000 / 0.000      | 1 / 16 · 0.016 / 3.328      | 0 / 16 · 0.000 / 4.847     |
| Rollback calls                | 11 / 30 · 0.008 / 0.098    | 0 / 30 · 0.000 / 0.085     | 1 / 1 · 0.000 / 0.000       | 0 / 1 · 0.000 / 0.000      |
| Actual drops                  | 11 / 30 · 0.008 / 0.098    | 0 / 30 · 0.000 / 0.085     | 0 / 0 · 0.000 / 0.000       | 0 / 0 · 0.000 / 0.000      |

## Q3 table

Each `--cpu-prof` rerun on the unmodified build counts each function once per stack within `layout`, so inclusive shares overlap and the pool weights each case by sampled time.

| Rank / share                   | random-elk-6 (9.221 s)               | random-dagre-6 (6.958 s)             | random-elk-3 (4.575 s)      | facts-dagre-0-1 (3.389 s) | random-dagre-3 (2.809 s)             | Pooled                      |
| ------------------------------ | ------------------------------------ | ------------------------------------ | --------------------------- | ------------------------- | ------------------------------------ | --------------------------- |
| 1                              | finishPlacement 84.8%                | finishPlacement 88.6%                | finishPlacement 90.6%       | placeSketch 53.8%         | finishPlacement 91.4%                | finishPlacement 80.9%       |
| 2                              | placeRelations 84.6%                 | placeRelations 88.4%                 | placeRelations 90.3%        | routeSketch 53.4%         | placeRelations 90.9%                 | placeRelations 80.7%        |
| 3                              | routeStatedFallback 84.5%            | routeRelations 88.3%                 | routeRelations 90.0%        | choosePlacement 51.0%     | routeRelations 90.4%                 | routeStatedFallback 80.5%   |
| 4                              | routeRelations 84.5%                 | routeStatedFallback 88.3%            | routeStatedFallback 90.0%   | placeAnnotations 40.7%    | routeStatedFallback 90.4%            | routeRelations 80.5%        |
| 5                              | routeSides 79.5%                     | routeSides 82.9%                     | routeSides 83.9%            | placeLabels 38.1%         | routeSides 82.8%                     | routeSides 71.5%            |
| 6                              | rescue 79.5%                         | rescue 82.9%                         | rescue 83.9%                | placeLabelPass 38.1%      | rescue 82.8%                         | rescue 71.5%                |
| 7                              | inEngineFrame 45.0%                  | inEngineFrame 46.2%                  | routeAligned 72.2%          | position 37.3%            | relation-selection.js:11 solve 50.2% | place-relations.js:47 43.8% |
| 8                              | placeStated 45.0%                    | placeStated 46.2%                    | place-relations.js:47 72.2% | shortenSketchRoutes 35.5% | inEngineFrame 50.1%                  | routeAligned 43.8%          |
| 9                              | relation-selection.js:11 solve 45.0% | relation-selection.js:11 solve 46.2% | routeLayout 63.2%           | safeSketch 35.0%          | placeStated 50.1%                    | routeChannelLayout 38.4%    |
| 10                             | placeAt 45.0%                        | placeAt 46.1%                        | routeMoved 63.2%            | safe 35.0%                | placeInOrder 49.9%                   | routeChannel 38.4%          |
| GC                             | 13.2%                                | 10.8%                                | 5.5%                        | 4.4%                      | 7.0%                                 | 9.5%                        |
| Selection or rollback          | 2.1%                                 | 3.2%                                 | 1.3%                        | 7.6%                      | 3.5%                                 | 3.1%                        |
| All selection and retry solves | 45.0%                                | 46.2%                                | 17.8%                       | 7.6%                      | 50.2%                                | 36.6%                       |
| Exact state or LP              | 27.9%                                | 17.2%                                | 0.0%                        | 0.0%                      | 0.0%                                 | 13.8%                       |
| Channel or annotations         | 35.5%                                | 35.6%                                | 63.7%                       | 74.7%                     | 24.5%                                | 44.0%                       |
| routeChannelLayout             | 35.2%                                | 35.1%                                | 63.0%                       | 34.0%                     | 23.3%                                | 38.4%                       |
| shortestChannel                | 33.0%                                | 33.9%                                | 59.9%                       | 32.3%                     | 21.5%                                | 36.4%                       |
| Annotations                    | 0.3%                                 | 0.5%                                 | 0.7%                        | 40.7%                     | 1.2%                                 | 5.6%                        |
| Rational helpers or GC         | 16.0%                                | 12.9%                                | 5.7%                        | 5.3%                      | 7.6%                                 | 11.2%                       |

## Recommendation

**routing or annotations** — Start with `shortestChannel` (36.4% of pooled time) because routing and annotations took 44.0% versus 36.6% for all solves including retries, 13.8% for the exact path, 11.2% for rational helpers or GC and 3.1% for selection or rollback.

## Known gaps

- Four of the five slowest cases ended in routing refusal on random seeds 3 and 6
- All 54 LP calls came from direct source checks in `classify` on seed 6 (reason `other`), outside the 16,177 `placeModel` calls

## Raw data location

`.cache/placement-tail/` contains `time.jsonl`, `profile.jsonl` and five V8 profiles.
