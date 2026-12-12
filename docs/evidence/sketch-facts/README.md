## Commit and commands

Measured main `af006438c44ad98444b098d524f4d42a6117c922` on Node 24.22.3 after `npm ci && npm run build`, with up to four batches in parallel and 120 s per case.

- `node scripts/research/sketch-facts/facts.mjs --engine dagre --width natural --variant A` (repeat for all combinations of dagre/elk, natural/39 and A/B)
- `node scripts/research/sketch-facts/summary.mjs facts`
- `node scripts/research/sketch-facts/summary.mjs results`
- `node scripts/research/sketch-facts/summary.mjs losses`

## Facts table

A uses preferred rank and order hints alone while B adds preferred pins at the hand-drawn centres.

| Fact                                                                                  | Count over 23 maps |
| ------------------------------------------------------------------------------------- | ------------------ |
| Ranks including singletons                                                            | 177                |
| Ranks with at least two nodes (sameRank)                                              | 98                 |
| Adjacent pairs within ranks                                                           | 106                |
| Rank order along edges                                                                | 176                |
| Unexpressed neighbour sides (one per cross-rank edge with unequal cross-axis centres) | 77                 |
| Hand widths differing by at least one unit (pairs)                                    | 464                |
| Hand heights differing by at least one unit (pairs)                                   | 155                |

## Results table

Each Δ compares successful drawings with the same maps in the [preferred pin scores](../sketches/solver/), which have zero refusals and omit size order and timing.

| Engine | Width (em) | Variant | OK  | Refused | Timeout | Hard (Δ) | Crossings (Δ) | Bends (Δ)  | Mean translated distance per box (Δ) | Rank (Δ pairs / pp)                | Within (Δ pairs / pp)           | Width order      | Height order     | Median ms (OK) | Losses |
| ------ | ---------- | ------- | --- | ------- | ------- | -------- | ------------- | ---------- | ------------------------------------ | ---------------------------------- | ------------------------------- | ---------------- | ---------------- | -------------- | ------ |
| dagre  | natural    | A       | 23  | 0       | 0       | 22 (+14) | 20 (+14)      | 176 (+22)  | 255.97 (+35.17)                      | 1278/1559 (81.98%) -11 / -0.71 pp  | 60/114 (52.63%) -4 / -3.51 pp   | 355/464 (76.51%) | 128/155 (82.58%) | 1665.6         | 12     |
| dagre  | natural    | B       | 23  | 0       | 0       | 7 (-1)   | 13 (+7)       | 192 (+38)  | 215.36 (-5.44)                       | 1296/1559 (83.13%) +7 / +0.45 pp   | 80/114 (70.18%) +16 / +14.04 pp | 355/464 (76.51%) | 128/155 (82.58%) | 2170.5         | 0      |
| dagre  | 39         | A       | 5   | 17      | 1       | 3 (+3)   | 3 (+2)        | 34 (-14)   | 230.04 (+46.77)                      | 260/311 (83.60%) -3 / -0.96 pp     | 5/22 (22.73%) -6 / -27.27 pp    | 99/134 (73.88%)  | 0/12 (0.00%)     | 5155.6         | 3      |
| dagre  | 39         | B       | 6   | 16      | 1       | 0 (0)    | 1 (0)         | 43 (-13)   | 186.30 (+24.17)                      | 305/356 (85.67%) -3 / -0.84 pp     | 10/22 (45.45%) -1 / -4.55 pp    | 107/143 (74.83%) | 0/12 (0.00%)     | 3803.0         | 2      |
| elk    | natural    | A       | 23  | 0       | 0       | 0 (0)    | 41 (+41)      | 244 (-272) | 259.32 (+91.34)                      | 1291/1559 (82.81%) -151 / -9.69 pp | 72/114 (63.16%) -31 / -27.19 pp | 355/464 (76.51%) | 128/155 (82.58%) | 2118.9         | 20     |
| elk    | natural    | B       | 23  | 0       | 0       | 0 (0)    | 31 (+31)      | 536 (+20)  | 172.12 (+4.14)                       | 1449/1559 (92.94%) +7 / +0.45 pp   | 109/114 (95.61%) +6 / +5.26 pp  | 355/464 (76.51%) | 128/155 (82.58%) | 1257.9         | 3      |
| elk    | 39         | A       | 7   | 15      | 1       | 1 (+1)   | 0 (0)         | 62 (-82)   | 253.94 (+39.47)                      | 311/342 (90.94%) -10 / -2.92 pp    | 5/22 (22.73%) -15 / -68.18 pp   | 81/93 (87.10%)   | 44/47 (93.62%)   | 1839.8         | 6      |
| elk    | 39         | B       | 14  | 9       | 0       | 0 (0)    | 24 (+24)      | 374 (+70)  | 219.65 (+20.89)                      | 861/942 (91.40%) -22 / -2.34 pp    | 66/76 (86.84%) -2 / -2.63 pp    | 244/324 (75.31%) | 128/131 (97.71%) | 2907.0         | 7      |

## Losses

| Map | Engine | Width (em) | Variant | Δ rank (pp) | Δ within (pp, — if no pairs) | Δ hard |
| --- | ------ | ---------- | ------- | ----------- | ---------------------------- | ------ |
| 0-1 | dagre  | natural    | A       | 0.00        | 0.00                         | +1     |
| 1-1 | dagre  | natural    | A       | +3.13       | -75.00                       | +3     |
| 2-1 | dagre  | natural    | A       | 0.00        | -50.00                       | 0      |
| 2-2 | dagre  | natural    | A       | 0.00        | —                            | +1     |
| 2-4 | dagre  | natural    | A       | 0.00        | -100.00                      | +1     |
| 2-6 | dagre  | natural    | A       | +2.30       | 0.00                         | +5     |
| 3-3 | dagre  | natural    | A       | -15.28      | -33.33                       | 0      |
| 4-2 | dagre  | natural    | A       | 0.00        | -50.00                       | 0      |
| 4-3 | dagre  | natural    | A       | -1.39       | -33.33                       | 0      |
| 4-4 | dagre  | natural    | A       | 0.00        | 0.00                         | +2     |
| 6-1 | dagre  | natural    | A       | +1.39       | -33.33                       | +2     |
| 6-2 | dagre  | natural    | A       | -13.33      | 0.00                         | 0      |
| 1-1 | dagre  | 39         | A       | 0.00        | -75.00                       | +3     |
| 2-3 | dagre  | 39         | A       | -1.33       | -33.33                       | 0      |
| 4-3 | dagre  | 39         | A       | -2.78       | -33.33                       | 0      |
| 2-3 | dagre  | 39         | B       | -1.33       | -33.33                       | 0      |
| 2-5 | dagre  | 39         | B       | -4.44       | —                            | 0      |
| 0-1 | elk    | natural    | A       | -0.56       | -30.77                       | 0      |
| 1-2 | elk    | natural    | A       | -45.92      | -28.57                       | 0      |
| 1-3 | elk    | natural    | A       | -74.00      | -60.00                       | 0      |
| 2-1 | elk    | natural    | A       | 0.00        | -25.00                       | 0      |
| 2-3 | elk    | natural    | A       | 0.00        | -100.00                      | 0      |
| 2-4 | elk    | natural    | A       | 0.00        | -100.00                      | 0      |
| 2-5 | elk    | natural    | A       | -2.22       | —                            | 0      |
| 2-6 | elk    | natural    | A       | +2.30       | -25.00                       | 0      |
| 3-1 | elk    | natural    | A       | -6.00       | +20.00                       | 0      |
| 3-2 | elk    | natural    | A       | 0.00        | -20.00                       | 0      |
| 3-3 | elk    | natural    | A       | -1.39       | -66.67                       | 0      |
| 4-1 | elk    | natural    | A       | 0.00        | -50.00                       | 0      |
| 4-2 | elk    | natural    | A       | -8.82       | -50.00                       | 0      |
| 4-3 | elk    | natural    | A       | -6.94       | -33.33                       | 0      |
| 4-4 | elk    | natural    | A       | -2.04       | -50.00                       | 0      |
| 4-6 | elk    | natural    | A       | -7.50       | -20.00                       | 0      |
| 5-1 | elk    | natural    | A       | -51.02      | 0.00                         | 0      |
| 5-2 | elk    | natural    | A       | 0.00        | -16.67                       | 0      |
| 6-1 | elk    | natural    | A       | -5.56       | -66.67                       | 0      |
| 6-2 | elk    | natural    | A       | -6.67       | 0.00                         | 0      |
| 1-3 | elk    | natural    | B       | -4.00       | 0.00                         | 0      |
| 4-5 | elk    | natural    | B       | -2.65       | +28.57                       | 0      |
| 4-6 | elk    | natural    | B       | -5.00       | 0.00                         | 0      |
| 1-1 | elk    | 39         | A       | 0.00        | -100.00                      | 0      |
| 2-1 | elk    | 39         | A       | 0.00        | -75.00                       | 0      |
| 2-5 | elk    | 39         | A       | -4.44       | —                            | 0      |
| 3-3 | elk    | 39         | A       | -6.94       | -33.33                       | +1     |
| 4-1 | elk    | 39         | A       | 0.00        | -50.00                       | 0      |
| 4-2 | elk    | 39         | A       | -8.82       | -100.00                      | 0      |
| 1-1 | elk    | 39         | B       | 0.00        | -25.00                       | 0      |
| 1-2 | elk    | 39         | B       | -17.35      | -14.29                       | 0      |
| 1-3 | elk    | 39         | B       | -4.00       | -20.00                       | 0      |
| 3-3 | elk    | 39         | B       | -1.39       | 0.00                         | 0      |
| 4-6 | elk    | 39         | B       | -5.00       | 0.00                         | 0      |
| 5-1 | elk    | 39         | B       | 0.00        | -14.29                       | 0      |
| 6-2 | elk    | 39         | B       | -6.67       | -16.67                       | 0      |

## Decision

**narrow** — 1/8 combinations passed with zero losses and zero refusals (B on Dagre at natural width).

## Known gaps

- [Brandes et al. (2002), §3](https://doi.org/10.1007/3-540-36151-0_1) preserve sketch crossings with temporary vertices, a feature neither variant provides.

## Raw data location

`.cache/sketch-facts/<engine>-<width>-<variant>.jsonl` (ignored, reruns skip all recorded cases including timeouts).
