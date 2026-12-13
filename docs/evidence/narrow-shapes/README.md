## Commit and commands

Measured main `a2f194190041984579019196b40eb58134a19875` with Node 24.22.3 on Linux using the #413 cache (regenerate it only if missing).

```sh
npm ci && npm run build
test -s .cache/narrow-convergence/cases.jsonl || node scripts/research/narrow-convergence/converge.mjs
R=scripts/research/narrow-shapes
node $R/shapes.mjs
node $R/summary.mjs convergence
node $R/summary.mjs rescued
node $R/summary.mjs diagnosis
node $R/summary.mjs cost
node $R/summary.mjs candidate
```

## Convergence table

Cells give measured / fits / converged / not converged / timeout / refused for up to six steps (change below 2%, stop above 1.5 × start), with a dash for skipped variants.

| Engine | em  | base          | P (no arrow labels) | D (down)    | W (MIN_WIDTH) | PW (P + W)    |
| ------ | --- | ------------- | ------------------- | ----------- | ------------- | ------------- |
| dagre  | 30  | 27/0/2/25/0/0 | 27/2/6/19/0/0       | 2/0/0/2/0/0 | —             | —             |
| dagre  | 39  | 24/0/3/21/0/0 | 24/3/5/16/0/0       | 2/0/1/1/0/0 | —             | —             |
| dagre  | 50  | 20/0/6/14/0/0 | 20/3/5/12/0/0       | 2/1/0/1/0/0 | —             | —             |
| dagre  | 60  | 16/0/4/12/0/0 | 16/1/6/9/0/0        | 1/0/0/1/0/0 | —             | —             |
| elk    | 30  | 26/0/2/24/0/0 | 26/1/5/20/0/0       | 2/1/0/1/0/0 | 26/0/2/24/0/0 | 26/1/5/20/0/0 |
| elk    | 39  | 24/0/5/19/0/0 | 24/3/6/15/0/0       | 2/1/0/1/0/0 | 24/0/4/20/0/0 | 24/3/6/15/0/0 |
| elk    | 50  | 19/0/7/12/0/0 | 19/3/7/9/0/0        | 2/1/0/1/0/0 | 19/0/6/13/0/0 | 19/3/7/9/0/0  |
| elk    | 60  | 15/0/5/10/0/0 | 15/5/4/6/0/0        | 2/1/0/1/0/0 | 15/1/7/7/0/0  | 15/5/5/5/0/0  |

## Rescued

Pages are rescued drawing widths divided by (widthEm × 10.5), lost counts former successes, hard totals cover pairs where both converged, and worse counts individual increases against the base result including its natural fallback.

| Engine | Variant | Rescued / tried | Pages med/max | Lost | Rescues with defects | Both converged | Hard base → variant | Worse converged / fits |
| ------ | ------- | --------------- | ------------- | ---- | -------------------- | -------------- | ------------------- | ---------------------- |
| dagre  | P       | 16 / 72         | 1.19 / 1.84   | 0    | 7                    | 12             | 10 → 4              | 0 / 1                  |
| dagre  | D       | 1 / 6           | 1.2 / 1.2     | 0    | 0                    | 0              | —                   | 0 / 0                  |
| elk    | P       | 16 / 65         | 1.08 / 1.91   | 1    | 1                    | 12             | 27 → 0              | 0 / 0                  |
| elk    | D       | 2 / 6           | 0.85 / 0.96   | 0    | 0                    | 0              | —                   | 0 / 0                  |
| elk    | W       | 4 / 65          | 1.28 / 1.64   | 3    | 1                    | 15             | 35 → 26             | 1 / 0                  |
| elk    | PW      | 18 / 65         | 1.11 / 2.36   | 2    | 1                    | 12             | 27 → 0              | 0 / 0                  |

## Diagnosis table

Each pair gives median / maximum on natural drawings, grouping nodes by equal centres along the flow axis and reporting the largest summed node width, horizontal lane span and widest arrow label as percentages of natural width.

| Engine | Base misses | Nodes | Rank width % | Lanes | Lane span % | Widest label % |
| ------ | ----------- | ----- | ------------ | ----- | ----------- | -------------- |
| dagre  | 72          | 3 / 8 | 42 / 74      | 2 / 6 | 95.9 / 98.1 | 8.6 / 27.5     |
| elk    | 65          | 3 / 8 | 52.6 / 80.8  | 2 / 6 | 95.6 / 97.7 | 11.6 / 24.1    |

## Cost

One timed test per case includes the natural layout and excludes process startup, the final redraw and defect checks.

| Variant | Timed cases | Test ms med/max |
| ------- | ----------- | --------------- |
| base    | 171         | 139.7 / 335.8   |
| P       | 171         | 109.3 / 320.4   |
| D       | 15          | 122.3 / 160.5   |
| W       | 84          | 181 / 471       |
| PW      | 84          | 166.9 / 309.4   |

## Candidate

P rescued 32/137 base misses (23.4%) with no increase in hard defects on converged drawings, but an immediate fit (2-4, dagre, 50 em) went from 1 to 5 hard defects.

## Known gaps

- P removes arrow labels before layout, while today's panel still reserves their space
- D applies only to rightward coffee and door cases, W only to unpinned ELK layouts, and PW combines P with W
- `check` uses each drawing's viewBox width / widthEm with estimated text metrics
- P lost convergence on 4-2 with ELK at 39 em and left hard defects in 8 of its 32 rescues

## Raw data location

`.cache/narrow-shapes/cases.jsonl`
