# elk at 39 em width

One row per book map. Guards and state names are defined in [README](README.md).
Values are existing drawing → joint proposal; distances round to two decimals.
A safety rejection compares with the reserved engine fallback instead.

| Map | Terminal transition           | Decisive guard                                 |
| --- | ----------------------------- | ---------------------------------------------- |
| 0-1 | safety → crossing rejection   | raw crossings: 0 → 3; refined crossings: 0 → 3 |
| 1-1 | ceiling → joint selected      | withinRank: 3 → 4                              |
| 1-2 | ceiling → joint selected      | withinRank: 6 → 7; rank: 81 → 98               |
| 1-3 | ceiling → joint selected      | withinRank: 4 → 5; rank: 44 → 46               |
| 2-1 | safety → crossing rejection   | raw crossings: 0 → 4; refined crossings: 0 → 4 |
| 2-2 | ceiling → joint selected      | pinDistance: 1431.80 → 1323.95                 |
| 2-3 | safety → crossing rejection   | raw crossings: 0 → 6; refined crossings: 0 → 6 |
| 2-4 | ceiling → joint selected      | bends: 60 → 16                                 |
| 2-5 | ceiling → joint selected      | rank: 43 → 45                                  |
| 2-6 | ceiling → joint selected      | withinRank: 3 → 4; rank: 85 → 87               |
| 3-1 | safety → crossing rejection   | raw crossings: 0 → 2; refined crossings: 0 → 2 |
| 3-2 | ceiling → joint selected      | withinRank: 4 → 5                              |
| 3-3 | safety → crossing rejection   | raw crossings: 0 → 1; refined crossings: 0 → 1 |
| 4-1 | safety → crossing rejection   | raw crossings: 0 → 3; refined crossings: 0 → 3 |
| 4-2 | safety → crossing rejection   | raw crossings: 0 → 2; refined crossings: 0 → 2 |
| 4-3 | comparison → no improvement   | pinDistance: 2948.6 → 3166.82; bends: 16 → 22  |
| 4-4 | safety → crossing rejection   | raw crossings: 0 → 3; refined crossings: 0 → 3 |
| 4-5 | comparison → order regression | withinRank: 4 → 3                              |
| 4-6 | ceiling → joint selected      | rank: 35 → 37                                  |
| 5-1 | ceiling → joint selected      | withinRank: 3 → 4                              |
| 5-2 | ceiling → joint selected      | pinDistance: 1404.04 → 1380.34                 |
| 6-1 | ceiling → joint selected      | withinRank: 2 → 4; rank: 63 → 65               |
| 6-2 | ceiling → joint selected      | withinRank: 4 → 6; rank: 56 → 60               |
