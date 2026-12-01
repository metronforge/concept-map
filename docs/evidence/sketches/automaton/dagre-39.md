# dagre at 39 em width

One row per book map. Guards and state names are defined in [README](README.md).
Values are existing drawing → joint proposal; distances round to two decimals.
A safety rejection compares with the reserved engine fallback instead.

| Map | Terminal transition              | Decisive guard                                                                 |
| --- | -------------------------------- | ------------------------------------------------------------------------------ |
| 0-1 | safety → crossing rejection      | raw crossings: 2 → 8; refined crossings: 2 → 8                                 |
| 1-1 | ceiling → joint selected         | rank: 31 → 32                                                                  |
| 1-2 | ceiling → joint selected         | withinRank: 0 → 4                                                              |
| 1-3 | safety → crossing rejection      | raw crossings: 0 → 2; refined crossings: 0 → 2                                 |
| 2-1 | ceiling → joint selected         | withinRank: 4 → 8                                                              |
| 2-2 | comparison → crossing regression | rawCrossings: 0 → 1; refinedCrossings: 0 → 1                                   |
| 2-3 | ceiling → joint selected         | withinRank: 1 → 2                                                              |
| 2-4 | ceiling → joint selected         | withinRank: 0 → 1                                                              |
| 2-5 | ceiling → joint selected         | rank: 43 → 45                                                                  |
| 2-6 | ceiling → joint selected         | rawHard: 4 → 0; refinedHard: 4 → 0; rank: 84 → 87                              |
| 3-1 | safety → crossing rejection      | raw crossings: 0 → 2; refined crossings: 0 → 2                                 |
| 3-2 | ceiling → joint selected         | withinRank: 2 → 5; rank: 41 → 43                                               |
| 3-3 | ceiling → joint selected         | withinRank: 4 → 6; rank: 57 → 58                                               |
| 4-1 | safety → crossing rejection      | raw crossings: 0 → 1; refined crossings: 0 → 1                                 |
| 4-2 | ceiling → joint selected         | rawCrossings: 1 → 0; refinedCrossings: 1 → 0; withinRank: 1 → 2; rank: 26 → 27 |
| 4-3 | ceiling → joint selected         | rank: 68 → 69                                                                  |
| 4-4 | safety → crossing rejection      | raw crossings: 2 → 5; refined crossings: 2 → 5                                 |
| 4-5 | ceiling → joint selected         | withinRank: 5 → 7                                                              |
| 4-6 | safety → crossing rejection      | raw crossings: 2 → 5; refined crossings: 2 → 5                                 |
| 5-1 | ceiling → joint selected         | rawHard: 2 → 0; refinedHard: 2 → 0; withinRank: 2 → 7; rank: 58 → 70           |
| 5-2 | safety → crossing rejection      | raw crossings: 0 → 1; refined crossings: 0 → 1                                 |
| 6-1 | ceiling → joint selected         | rawHard: 2 → 0; refinedHard: 2 → 0; withinRank: 4 → 6; rank: 63 → 65           |
| 6-2 | ceiling → joint selected         | withinRank: 5 → 6; rank: 50 → 52                                               |
