## Commit and commands

Measured v0.6.12 (`c8b5dac412848fbc23ca6ca48d6232298d24cf70`) and main (`589ea586ee25d9688b33657c068f873d2fee5b40`) with Node 24.22.3 on Linux.

```sh
npm ci && npm run build && git worktree add ../release-0612 v0.6.12
(cd ../release-0612 && npm ci && npm run build)
R=scripts/research/release-0.7 && node $R/compare.mjs ../release-0612
node $R/summary.mjs totals
node $R/summary.mjs losses
node $R/summary.mjs time
```

## Totals

Each arrow reads 0.6.12 → main, with width in em and sketch shares pooled by node pair.

| Path    | Engine | Width   | OK / refused / timeout | Hard    | Crossings | Bends     | Rank / within rank                |
| ------- | ------ | ------- | ---------------------- | ------- | --------- | --------- | --------------------------------- |
| book    | dagre  | natural | 23/0/0 → 23/0/0        | 23 → 23 | 12 → 12   | 165 → 165 | — → —                             |
| book    | dagre  | 39      | 23/0/0 → 23/0/0        | 22 → 22 | 12 → 12   | 165 → 165 | — → —                             |
| book    | elk    | natural | 23/0/0 → 23/0/0        | 0 → 0   | 1 → 1     | 170 → 170 | — → —                             |
| book    | elk    | 39      | 23/0/0 → 23/0/0        | 0 → 0   | 1 → 1     | 170 → 170 | — → —                             |
| sketch  | dagre  | natural | 23/0/0 → 23/0/0        | 8 → 8   | 6 → 6     | 154 → 154 | 82.68% / 56.14% → 82.68% / 56.14% |
| sketch  | dagre  | 39      | 23/0/0 → 23/0/0        | 7 → 13  | 8 → 8     | 251 → 248 | 82.94% / 69.30% → 82.94% / 64.04% |
| sketch  | elk    | natural | 23/0/0 → 23/0/0        | 0 → 0   | 0 → 0     | 516 → 516 | 92.50% / 90.35% → 92.50% / 90.35% |
| sketch  | elk    | 39      | 23/0/0 → 23/0/0        | 0 → 0   | 0 → 0     | 558 → 602 | 91.98% / 86.84% → 91.92% / 85.96% |
| example | dagre  | natural | 11/0/0 → 11/0/0        | 3 → 3   | 2 → 2     | 33 → 33   | — → —                             |
| example | dagre  | 39      | 11/0/0 → 11/0/0        | 3 → 3   | 2 → 2     | 33 → 33   | — → —                             |
| example | elk    | natural | 11/0/0 → 11/0/0        | 3 → 3   | 1 → 1     | 52 → 52   | — → —                             |
| example | elk    | 39      | 11/0/0 → 11/0/0        | 7 → 7   | 1 → 1     | 52 → 52   | — → —                             |

## Per-map losses

| Map | Path   | Engine | Width | 0.6.12 → main                                                  |
| --- | ------ | ------ | ----- | -------------------------------------------------------------- |
| 1-2 | sketch | dagre  | 39    | Within rank 57.14% → 0.00%                                     |
| 2-6 | sketch | dagre  | 39    | Hard 0 → 4, Rank 100.00% → 96.55%                              |
| 2-6 | sketch | elk    | 39    | Rank 100.00% → 97.70%, Within rank 100.00% → 75.00%            |
| 6-1 | sketch | dagre  | 39    | Hard 0 → 2, Rank 90.28% → 87.50%, Within rank 100.00% → 66.67% |

## Time

| Path    | Engine | Width   | 0.6.12 ms med/max | main ms med/max |
| ------- | ------ | ------- | ----------------- | --------------- |
| book    | dagre  | natural | 34.2 / 78.4       | 32.3 / 72.0     |
| book    | dagre  | 39      | 76.7 / 519.9      | 68.9 / 378.8    |
| book    | elk    | natural | 124.5 / 198.1     | 124.4 / 200.8   |
| book    | elk    | 39      | 203.2 / 290.9     | 203.7 / 334.8   |
| sketch  | dagre  | natural | 430.1 / 2441.4    | 371.4 / 2443.9  |
| sketch  | dagre  | 39      | 1021.8 / 4819.7   | 1292.1 / 4913.6 |
| sketch  | elk    | natural | 478.1 / 1056.7    | 446.3 / 989.4   |
| sketch  | elk    | 39      | 957.9 / 10688.0   | 863.7 / 10332.5 |
| example | dagre  | natural | 27.6 / 307.7      | 24.7 / 84.9     |
| example | dagre  | 39      | 29.8 / 437.0      | 31.1 / 122.0    |
| example | elk    | natural | 106.8 / 550.0     | 97.1 / 181.6    |
| example | elk    | 39      | 112.4 / 1013.7    | 115.3 / 243.6   |

## Verdict

**not met** — hard defects rose from 76 to 82, crossings plus bends rose from 2365 to 2406, and median time rose in 4 of 12 groups.

## Known gaps

- One timed layout call per build per case in fresh processes with alternating order, so small differences may reflect noise
- Three pre-drawn examples bypass the engines, and both book paths omit the unsupported frame edge on 2-1

## Raw data location

`.cache/release-0.7/cases.jsonl`
