# dagre at natural width

One row per book map. Guards and state names are defined in [README](README.md).
Values are existing drawing → joint proposal; distances round to two decimals.
A safety rejection compares with the reserved engine fallback instead.

| Map | Terminal transition              | Decisive guard                               |
| --- | -------------------------------- | -------------------------------------------- |
| 0-1 | safety → crossing rejection      | raw crossings: 2 → 8                         |
| 1-1 | ceiling → bend limit             | bends: 8 → 10                                |
| 1-2 | ceiling → bend limit             | bends: 2 → 8                                 |
| 1-3 | safety → crossing rejection      | raw crossings: 0 → 2                         |
| 2-1 | comparison → crossing regression | rawCrossings: 0 → 1; refinedCrossings: 0 → 1 |
| 2-2 | comparison → crossing regression | rawCrossings: 0 → 1; refinedCrossings: 0 → 1 |
| 2-3 | ceiling → bend limit             | bends: 11 → 18                               |
| 2-4 | ceiling → joint selected         | pinDistance: 726.16 → 693.07                 |
| 2-5 | ceiling → bend limit             | bends: 4 → 8                                 |
| 2-6 | comparison → crossing regression | rawCrossings: 0 → 1; refinedCrossings: 0 → 1 |
| 3-1 | safety → crossing rejection      | raw crossings: 0 → 2                         |
| 3-2 | ceiling → bend limit             | bends: 4 → 10                                |
| 3-3 | comparison → order regression    | rank: 68 → 58                                |
| 4-1 | safety → crossing rejection      | raw crossings: 0 → 1                         |
| 4-2 | ceiling → bend limit             | bends: 6 → 12                                |
| 4-3 | ceiling → bend limit             | bends: 10 → 16                               |
| 4-4 | safety → crossing rejection      | raw crossings: 2 → 5                         |
| 4-5 | ceiling → bend limit             | bends: 4 → 16                                |
| 4-6 | safety → crossing rejection      | raw crossings: 2 → 5                         |
| 5-1 | ceiling → bend limit             | bends: 4 → 14                                |
| 5-2 | safety → crossing rejection      | raw crossings: 0 → 1                         |
| 6-1 | ceiling → bend limit             | bends: 7 → 11                                |
| 6-2 | comparison → order regression    | rank: 60 → 52                                |
