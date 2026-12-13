## Commit and commands

Measured main `15af6aca6f7d348bf22677d3f9a3651e93c1921d` on Node 24.22.3 with `npm ci && npm run build`, `R=scripts/research/narrow-convergence` and `node $R/converge.mjs`, then `node $R/summary.mjs q1`, `node $R/summary.mjs q2`, `node $R/summary.mjs q3` and `node $R/summary.mjs q4`.

## Q1 table

| Engine | em  | fits | converged | diverged | oscillating | timeout | refused | Converged steps med/max | Iteration ms med/max | Today ms med/max |
| ------ | --- | ---- | --------- | -------- | ----------- | ------- | ------- | ----------------------- | -------------------- | ---------------- |
| dagre  | 30  | 7    | 2         | 23       | 2           | 0       | 0       | 3.5 / 6                 | 39.8 / 71            | 52.6 / 76.2      |
| dagre  | 39  | 10   | 3         | 21       | 0           | 0       | 0       | 1 / 4                   | 74.7 / 77.7          | 66.4 / 166.8     |
| dagre  | 50  | 14   | 6         | 14       | 0           | 0       | 0       | 2 / 6                   | 50.3 / 76.6          | 30.5 / 60.3      |
| dagre  | 60  | 18   | 4         | 12       | 0           | 0       | 0       | 2.5 / 5                 | 30.6 / 464.5         | 51.5 / 97.3      |
| elk    | 30  | 8    | 2         | 24       | 0           | 0       | 0       | 3.5 / 6                 | 154.7 / 232.4        | 193.4 / 338.3    |
| elk    | 39  | 10   | 5         | 19       | 0           | 0       | 0       | 4 / 6                   | 193.3 / 237.5        | 50.2 / 189.4     |
| elk    | 50  | 15   | 7         | 12       | 0           | 0       | 0       | 4 / 6                   | 177.5 / 223.4        | 56.4 / 169.6     |
| elk    | 60  | 19   | 5         | 10       | 0           | 0       | 0       | 1 / 6                   | 37.3 / 191.8         | 122.2 / 162      |

## Q2 table

For the 171 cases needing resizing, cells show true positives / false positives / true negatives / false negatives for convergence by step k (relative change below t, stop above c × start), with the cap alone predicting convergence unless crossed.

| t / c    | k = 1       | k = 2       | k = 3       | k = 6       | Cap alone   |
| -------- | ----------- | ----------- | ----------- | ----------- | ----------- |
| 2% / 5   | 14/0/137/20 | 18/0/137/16 | 19/0/137/15 | 34/0/137/0  | —           |
| 5% / 5   | 23/0/137/11 | 27/0/137/7  | 30/2/135/4  | 34/15/122/0 | —           |
| 10% / 5  | 30/2/135/4  | 34/9/128/0  | 34/14/123/0 | 34/37/100/0 | —           |
| 2% / 1.5 | 14/0/137/20 | 18/0/137/16 | 19/0/137/15 | 34/0/137/0  | 34/8/129/0  |
| 2% / 2   | 14/0/137/20 | 18/0/137/16 | 19/0/137/15 | 34/0/137/0  | 34/20/117/0 |
| 5% / 1.5 | 23/0/137/11 | 27/0/137/7  | 30/2/135/4  | 34/9/128/0  | 34/8/129/0  |

## Q3 table

| Converged | Compared | Identical JSON | Hard defects today / fixed | Drawings with defects today / fixed |
| --------- | -------- | -------------- | -------------------------- | ----------------------------------- |
| 34        | 34       | 5              | 5 / 46                     | 4 / 13                              |

## Q4 table

| Nonconverging | Natural / (em × 10.5) med/max | 30 em med/max | 39 em med/max | 50 em med/max | 60 em med/max |
| ------------- | ----------------------------- | ------------- | ------------- | ------------- | ------------- |
| 137           | 2.02 / 5.4                    | 2.41 / 5.4    | 2.03 / 4.16   | 1.82 / 3.24   | 1.6 / 2.7     |

## Candidate

On 171 cases, the fastest match by total draw time was k = 6, t = 2%, c = 1.5 (56.2 / 464.1 ms median / max, 0 false positives, 0 misses), versus k = 2, t = 5%, c = 1.5 (51.5 / 241.7 ms median / max, 0 false positives, 7 misses) for the best short test.

## Known gaps

- 23 books via `bookMaps()` and `stripGeometry()` (authored hints and direction, usual 2-1 `timeout_outer` omission) and 11 examples as supplied (three pre-drawn examples always fit and bypass the engines)
- One run per case with alternating order, replaying draw times from the natural draw through the decision and excluding the Q3 redraw
- Hard defects from `check` at each drawing's viewBox width / widthEm using estimated text sizes

## Raw data location

`.cache/narrow-convergence/cases.jsonl`
