# elk at natural width

One row per book map. Guards and state names are defined in [README](README.md).
Values are existing drawing → joint proposal; distances round to two decimals.
A safety rejection compares with the reserved engine fallback instead.

| Map | Terminal transition           | Decisive guard                                 |
| --- | ----------------------------- | ---------------------------------------------- |
| 0-1 | safety → crossing rejection   | raw crossings: 0 → 3                           |
| 1-1 | ceiling → bend limit          | bends: 8 → 14                                  |
| 1-2 | ceiling → joint selected      | rank: 81 → 98                                  |
| 1-3 | comparison → order regression | rank: 48 → 46                                  |
| 2-1 | safety → crossing rejection   | raw crossings: 0 → 4                           |
| 2-2 | ceiling → bend limit          | bends: 8 → 10                                  |
| 2-3 | safety → crossing rejection   | raw crossings: 0 → 6                           |
| 2-4 | comparison → no improvement   | pinDistance: 2615.24 → 2758.63; bends: 6 → 16  |
| 2-5 | ceiling → bend limit          | bends: 6 → 8                                   |
| 2-6 | ceiling → bend limit          | bends: 16 → 22                                 |
| 3-1 | safety → crossing rejection   | raw crossings: 0 → 2                           |
| 3-2 | ceiling → bend limit          | bends: 4 → 6                                   |
| 3-3 | safety → crossing rejection   | raw crossings: 0 → 1                           |
| 4-1 | safety → crossing rejection   | raw crossings: 0 → 3                           |
| 4-2 | safety → crossing rejection   | raw crossings: 0 → 2                           |
| 4-3 | comparison → no improvement   | pinDistance: 2938.59 → 3166.82; bends: 16 → 22 |
| 4-4 | safety → crossing rejection   | raw crossings: 0 → 3                           |
| 4-5 | comparison → order regression | withinRank: 5 → 3                              |
| 4-6 | ceiling → joint selected      | rank: 35 → 37                                  |
| 5-1 | comparison → order regression | withinRank: 7 → 4                              |
| 5-2 | comparison → no improvement   | pinDistance: 1380.34 → 1380.34; bends: 8 → 10  |
| 6-1 | comparison → order regression | withinRank: 6 → 4; rank: 67 → 65               |
| 6-2 | comparison → no improvement   | pinDistance: 484.74 → 927.17; bends: 2 → 4     |
