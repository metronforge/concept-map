## Commit and commands

Measured `d547defd46ef95a941b3d15f2bdae1ea604a29e2` with Node 24.22.3 after `npm run build`, using `R=scripts/research/presentation-scale`, `E=dagre` or `elk`, `W` in 30, 39, 50 or 60 and `N` empty or `--width 39` (resume exit 75 with the same command).

| Table          | Command per configuration                                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1             | `node $R/reachability.mjs --engine $E --width $W`, then `node $R/reachability.mjs --summary` (optional filters `--map ID` repeatable and `--stage STAGE`)                                   |
| Example pins   | Use each example’s natural Dagre centres for both engines, retaining existing pins and making the first node required only in mixed cases                                                   |
| Q2 controls    | `node $R/reachability.mjs --engine dagre --width 39 --control $C` for `badges-off`, `callouts-off`                                                                                          |
| Q2             | `node $R/contacts.mjs --engine $E --width $W` (Dagre 39 first, ELK only at 39)                                                                                                              |
| Q3 sketches    | `node $R/reachability.mjs --engine $E --width 39 --control book-sketch` with authored flags                                                                                                 |
| Q3 calls       | `node $R/decisions.mjs --engine $E $N`                                                                                                                                                      |
| Q3–4 scratch   | `node scripts/sketches/score.mjs .cache/presentation-scale/$V/$E/$M $E $w` outside the repo, `M=raw` with no width or `M=narrow` with `w=39`, variant `V` as below, one map per 120 s child |
| Q3 differences | `node $R/decisions.mjs --engine $E $N --scores rule`                                                                                                                                        |
| Q4 differences | `node $R/decisions.mjs --engine $E $N --scores $V --against rule` for `lines`, `pairs`, `routes`                                                                                            |

## Q1 table

Each direction covers 23 books and 8 examples per row with badges on, where R means reachable (<2% change within six steps), F fits at natural size (`s*` ≤ 10.5, included in R), U unreachable, ? undecided, L layout refused and T unreachable-unknown (120 s timeout).

| Engine | em  | Stage  | Authored R/F/U/?/L/T | Median/max s | Flipped R/F/U/?/L/T | Median/max s |
| ------ | --- | ------ | -------------------- | ------------ | ------------------- | ------------ |
| dagre  | 30  | plain  | 6/4/23/2/0/0         | 0.34/1.29    | 5/2/26/0/0/0        | 0.36/3.86    |
| dagre  | 30  | sketch | 7/3/23/0/1/0         | 3.01/34.07   | 6/2/20/0/1/4        | 7.12/120.00  |
| dagre  | 30  | mixed  | 5/3/20/0/6/0         | 3.31/23.23   | 3/1/20/0/6/2        | 3.91/120.00  |
| dagre  | 39  | plain  | 10/7/21/0/0/0        | 0.24/0.84    | 6/4/25/0/0/0        | 0.26/3.78    |
| dagre  | 39  | sketch | 10/6/20/0/1/0        | 2.55/32.63   | 6/4/21/0/1/3        | 7.47/120.00  |
| dagre  | 39  | mixed  | 9/5/17/0/5/0         | 2.30/18.81   | 4/1/18/0/6/3        | 4.25/120.00  |
| dagre  | 50  | plain  | 17/11/14/0/0/0       | 0.27/0.83    | 8/5/23/0/0/0        | 0.28/5.23    |
| dagre  | 50  | sketch | 15/9/15/0/1/0        | 1.75/28.80   | 6/4/22/0/1/2        | 5.08/120.00  |
| dagre  | 50  | mixed  | 14/9/13/0/4/0        | 1.33/22.96   | 5/3/20/0/6/0        | 4.98/69.78   |
| dagre  | 60  | plain  | 19/15/12/0/0/0       | 0.34/0.54    | 8/7/23/0/0/0        | 0.40/2.68    |
| dagre  | 60  | sketch | 18/13/12/0/1/0       | 1.36/21.84   | 7/7/22/0/1/1        | 13.41/120.00 |
| dagre  | 60  | mixed  | 16/12/10/0/5/0       | 1.41/13.01   | 5/5/20/0/6/0        | 3.81/117.97  |
| elk    | 30  | plain  | 7/5/24/0/0/0         | 0.55/0.78    | 5/2/26/0/0/0        | 0.44/0.90    |
| elk    | 30  | sketch | 11/3/18/1/1/0        | 3.08/27.15   | 5/2/23/1/2/0        | 5.66/106.69  |
| elk    | 30  | mixed  | 6/3/13/1/11/0        | 2.79/19.04   | 3/0/20/0/8/0        | 4.35/25.06   |
| elk    | 39  | plain  | 12/7/19/0/0/0        | 0.54/0.74    | 6/5/25/0/0/0        | 0.45/0.90    |
| elk    | 39  | sketch | 20/5/10/0/1/0        | 1.88/18.20   | 6/4/23/1/1/0        | 4.62/92.97   |
| elk    | 39  | mixed  | 15/3/7/0/9/0         | 2.10/15.33   | 4/3/19/0/7/1        | 2.98/120.00  |
| elk    | 50  | plain  | 19/12/12/0/0/0       | 0.46/0.81    | 8/5/23/0/0/0        | 0.46/0.69    |
| elk    | 50  | sketch | 26/10/4/0/1/0        | 1.16/10.70   | 7/5/22/1/1/0        | 4.47/67.02   |
| elk    | 50  | mixed  | 21/7/2/1/7/0         | 1.21/12.03   | 4/3/20/0/7/0        | 3.59/44.65   |
| elk    | 60  | plain  | 21/16/10/0/0/0       | 0.43/0.83    | 8/6/23/0/0/0        | 0.46/0.69    |
| elk    | 60  | sketch | 27/18/2/1/1/0        | 1.22/11.22   | 7/6/23/0/1/0        | 3.90/38.14   |
| elk    | 60  | mixed  | 22/13/2/0/7/0        | 1.07/16.73   | 5/3/19/0/7/0        | 3.36/41.08   |

| All cases | R   | F within R | U   | ?   | L   | T   |
| --------- | --- | ---------- | --- | --- | --- | --- |
| 1488      | 490 | 288        | 849 | 9   | 124 | 16  |

## Q2 table

The base (Dagre, 39 em, authored, badges on, original callouts, plain) gives defects/tight counts, other rows give changes over converged cases, and the last column gives absolute counts of pairs also defective at natural width in the same order.

| Factor       | n   | Visit | Callout | Label–line | Label–box | Label–label | Line–box | Step–step | Node text    | Also at natural width (visit through step–step) |
| ------------ | --- | ----- | ------- | ---------- | --------- | ----------- | -------- | --------- | ------------ | ----------------------------------------------- |
| base         | 10  | 0/0   | 0/0     | 0/4        | 0/2       | 0/0         | 3/0      | 1/0       | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 3/0, 0/0               |
| elk          | 12  | 0/0   | 0/0     | 0/+48      | 0/-2      | 0/0         | -3/0     | -1/+1     | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 0/0, 0/0               |
| 30em         | 6   | 0/0   | 0/0     | 0/-1       | 0/+1      | 0/0         | -3/0     | -1/0      | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 0/0, 0/0               |
| 50em         | 17  | 0/0   | 0/0     | 0/+11      | 0/0       | 0/0         | +2/0     | -1/+3     | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 5/0, 0/0               |
| 60em         | 19  | 0/0   | 0/0     | 0/+14      | 0/0       | 0/+1        | +3/+1    | +2/+1     | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 6/0, 0/0               |
| flipped      | 6   | 0/0   | 0/0     | 0/-3       | 0/-2      | 0/0         | -3/0     | -1/0      | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 0/0, 0/0               |
| badges-off   | 10  | 0/0   | 0/0     | 0/+1       | 0/+2      | 0/0         | 0/0      | 0/0       | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 3/0, 0/0               |
| callouts-off | 10  | 0/0   | 0/0     | 0/0        | 0/+1      | 0/0         | 0/0      | 0/0       | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 3/0, 0/0               |
| sketch       | 10  | 0/0   | 0/0     | 0/-2       | 0/-2      | 0/+1        | -3/+1    | 0/0       | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 0/0, 0/0               |
| mixed        | 9   | 0/0   | 0/0     | 0/+8       | 0/+1      | 0/0         | 0/0      | -1/+1     | not measured | 0/0, 0/0, 0/0, 0/0, 0/0, 3/0, 0/0               |

## Q3

Across 23 book sketches (4 Dagre and 13 ELK reachable at 39 em), counts show unreachable/all `atWidth` calls with width set, and the scratch `rule` passes undefined width at only the four judgement sites on diverged cases.

| `src/layout/*.ts`              | Function                                 | Use                                                | D natural | D39       | E natural | E39      |
| ------------------------------ | ---------------------------------------- | -------------------------------------------------- | --------- | --------- | --------- | -------- |
| layout:38                      | layout                                   | Strict check                                       | 0/0       | 0/0       | 0/0       | 0/0      |
| layout:104 → width-identity:10 | resolveExistingAtWidth → atMeasuredWidth | Reserve second pass (width test at layout:97)      | 0/0       | 19/21     | 0/0       | 10/23    |
| layout:110                     | resolveExistingAtWidth                   | Refine at final width                              | 0/0       | 19/21     | 0/0       | 10/23    |
| resolve-joint-sketch:39        | resolveJointSketch                       | Reserve labels up to twice (width test at line 32) | 0/0       | 72/78     | 0/0       | 36/74    |
| resolve-joint-sketch:47        | resolveJointSketch                       | Refine joint drawing                               | 0/0       | 38/42     | 0/0       | 20/46    |
| inspect-routes:34              | routeMeasurer                            | Judge route conflicts                              | 0/0       | 1104/1254 | 0/0       | 420/1128 |
| sketch-safety:56               | addsCrossings                            | Judge crossing increase                            | 0/0       | 8/38      | 0/0       | 6/20     |
| sketch-measures:21             | measureSketch                            | Judge candidate quality                            | 0/0       | 38/46     | 0/0       | 20/46    |
| joint-safety:27                | safeJointSketch                          | Judge candidate safety                             | 0/0       | 38/46     | 0/0       | 20/46    |
| Four judgements                |                                          |                                                    | 0/0       | 1188/1384 | 0/0       | 466/1240 |

| Rule − solver (D Dagre, E ELK) | Map | Δ hard | Δ crossings | Δ bends | Δ mean translated pin distance | Δ rank matches | Δ within-rank matches |
| ------------------------------ | --- | ------ | ----------- | ------- | ------------------------------ | -------------- | --------------------- |
| D39                            | 2-6 | -3     | 0           | 0       | 0                              | 0              | 0                     |
| D39                            | 3-3 | 0      | 0           | -8      | +9.144                         | +4             | 0                     |
| D39                            | 6-1 | -2     | 0           | 0       | 0                              | 0              | 0                     |
| E39                            | 0-1 | 0      | 0           | 0       | -3.799                         | +2             | 0                     |
| E39                            | 1-3 | 0      | 0           | -4      | -1.178                         | +2             | 0                     |
| E39                            | 2-4 | 0      | 0           | -10     | -13.448                        | 0              | 0                     |
| E39                            | 4-5 | 0      | 0           | -18     | -181.375                       | +8             | +1                    |
| E39                            | 5-1 | 0      | 0           | -8      | +0.598                         | 0              | 0                     |
| E39                            | 6-1 | 0      | 0           | +2      | +64.314                        | +1             | -2                    |
| All other 83 cases             | All | 0      | 0           | 0       | 0                              | 0              | 0                     |

## Q4 table

Against the Q3 rule, the reconstructed joint checks use `occupiedExtents` with measured text for line–box and node overlap rejection (#280), while the route audit alone checks unrelated lines against nodes with attachments (#270).

| Attempt | Case                    | Map                | Reachability          | Δ hard / crossings / bends / pins / rank / within      |
| ------- | ----------------------- | ------------------ | --------------------- | ------------------------------------------------------ |
| lines   | D39                     | 2-3                | Reachable             | 0 / 0 / -7 / +13.923 / -1 / -1                         |
| lines   | E39                     | 1-1                | Reachable             | 0 / 0 / +18 / +69.129 / 0 / -1                         |
| lines   | E39                     | 4-6                | Reachable             | 0 / 0 / +16 / +31.490 / -2 / 0                         |
| pairs   | E39                     | 4-6                | Reachable             | 0 / 0 / +16 / +31.490 / -2 / 0                         |
| routes  | Dnat                    | 4-3                | Reachable (natural)   | 0 / 0 / 0 / +18.198 / -1 / -2                          |
| routes  | Dnat                    | 6-1                | Reachable (natural)   | 0 / 0 / +1 / +168.498 / 0 / -2                         |
| routes  | D39                     | 2-3                | Reachable             | 0 / 0 / -7 / +13.923 / -1 / -1                         |
| routes  | Enat                    | 1-1                | Reachable (natural)   | 0 / 0 / +2 / +17.011 / 0 / 0                           |
| routes  | Enat                    | 1-3                | Reachable (natural)   | 0 / 0 / +16 / +25.468 / -4 / -1                        |
| routes  | Enat                    | 2-6                | Reachable (natural)   | 0 / 0 / +52 / +34.615 / 0 / -1                         |
| routes  | Enat                    | 4-3                | Reachable (natural)   | 0 / 0 / +30 / -29.509 / 0 / -1                         |
| routes  | Enat                    | 6-1                | Reachable (natural)   | 0 / 0 / +18 / +116.768 / -4 / -4                       |
| routes  | E39                     | 1-1                | Reachable             | 0 / 0 / +18 / +69.826 / 0 / -1                         |
| routes  | E39                     | 1-3                | Unreachable           | 0 / 0 / +16 / +34.338 / -4 / -1                        |
| routes  | E39                     | 2-6                | Reachable             | 0 / 0 / 0 / -10.262 / 0 / 0                            |
| routes  | E39                     | 4-3                | Reachable             | 0 / 0 / +30 / -27.979 / 0 / -1                         |
| routes  | E39                     | 6-1                | Unreachable           | 0 / 0 / +14 / +12.805 / -3 / 0                         |
| routes  | Both widths and engines | 0-1                | 4 unreachable-unknown | 120 s timeouts                                         |
| routes  | D + E                   | 1-3, 2-6, 4-4, 6-1 | Reachable (natural)   | Required pins failed on both engines for all four maps |

## Q5

- #264 item 1 — keep (Q2 found 0 visit-number and 0 callout defects across 109 converged drawings).
- #280 — keep (Q4 found that rejecting node overlaps on reachable ELK 4-6 cost 2 rank matches and added 16 bends).
- #270 — keep (Q4’s route audit alone lost 4 rank and 4 within-rank matches on ELK 6-1 at natural width).
- #389 stopgap — keep (Q3 counted 1,188 of 1,384 Dagre judgements at unreachable scales and the natural-scale rule lost 2 within-rank matches on ELK 6-1).

## Known gaps

- Q1 timeouts (unreachable-unknown) — dagre flipped mixed 30/39 em 2-4, 2-6 · dagre flipped mixed 39 em 4-4 · dagre flipped sketch 30 em 0-1, 2-3 · dagre flipped sketch 30/39 em 2-6 · dagre flipped sketch 30/39/50/60 em 2-4 · dagre flipped sketch 39/50 em 4-4 · elk flipped mixed 39 em 2-6.
- Layout refusals — 48 result-rejected, 42 same-rank-routing, 2 stated-relations, 32 unsupported-constraints. Q4 route audit timed out on 0-1 for both engines at both widths (4 unreachable-unknown cases).
- Dagre 2-1 at 39 em — the old fit gave `s*` = 148.9 and `node-step:0:you-call-click-on-a-locator` / `node:timeout` at −0.357 em, but iteration gives 16.29 → 20.45 → 24.72 → 29.09 → 33.56 → 38.15 → 42.86, still growing with no converged `s*`.
- Node text was not measured because `nodeTextContacts` needs shapes, a judge and a node-text measurer absent from `check()`, while `checkNodeText` needs positioned bounds to estimate overflow at `s*`.
- The scratch rule failed Dagre’s pin-distance and ELK’s within-rank guards at 39 em, and Q4 reconstructs the reverted tests from their descriptions.

## Raw data location

`.cache/presentation-scale/` holds the JSONL sequences, contact pairs, traces and scratch scores locally, with unused earlier results in `linear-fit/`.
