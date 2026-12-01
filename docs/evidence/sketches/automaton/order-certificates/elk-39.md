# Order mapping: elk, 39

Candidate rule: predict net order regression when at least one order relation was dropped. Safety-rejected cases never reach this guard; their latent counts are shown but their transition mapping is not expressible by an order certificate.

| Map and certificates | Terminal         | Dropped orders | Within-rank matches | Rank matches | Mapping         |
| -------------------- | ---------------- | -------------: | ------------------- | ------------ | --------------- |
| [0-1](elk/0-1-39.md) | safety crossing  |             20 | 13 → 13             | 161 → 166    | not expressible |
| [1-1](elk/1-1-39.md) | joint selected   |              0 | 3 → 4               | 32 → 32      | agrees          |
| [1-2](elk/1-2-39.md) | joint selected   |              0 | 6 → 7               | 81 → 98      | agrees          |
| [1-3](elk/1-3-39.md) | joint selected   |             14 | 4 → 5               | 44 → 46      | disagrees       |
| [2-1](elk/2-1-39.md) | safety crossing  |              0 | 7 → 8               | 70 → 70      | not expressible |
| [2-2](elk/2-2-39.md) | joint selected   |              6 | 0 → 0               | 52 → 52      | disagrees       |
| [2-3](elk/2-3-39.md) | safety crossing  |              0 | 3 → 3               | 74 → 75      | not expressible |
| [2-4](elk/2-4-39.md) | joint selected   |              0 | 1 → 1               | 54 → 54      | agrees          |
| [2-5](elk/2-5-39.md) | joint selected   |              0 | 0 → 0               | 43 → 45      | agrees          |
| [2-6](elk/2-6-39.md) | joint selected   |              2 | 3 → 4               | 85 → 87      | disagrees       |
| [3-1](elk/3-1-39.md) | safety crossing  |              0 | 4 → 5               | 44 → 50      | not expressible |
| [3-2](elk/3-2-39.md) | joint selected   |              8 | 4 → 5               | 42 → 42      | disagrees       |
| [3-3](elk/3-3-39.md) | safety crossing  |             13 | 5 → 5               | 59 → 60      | not expressible |
| [4-1](elk/4-1-39.md) | safety crossing  |              0 | 2 → 2               | 34 → 34      | not expressible |
| [4-2](elk/4-2-39.md) | safety crossing  |             10 | 2 → 2               | 26 → 29      | not expressible |
| [4-3](elk/4-3-39.md) | no improvement   |              5 | 5 → 5               | 69 → 69      | disagrees       |
| [4-4](elk/4-4-39.md) | safety crossing  |              3 | 4 → 3               | 37 → 49      | not expressible |
| [4-5](elk/4-5-39.md) | order regression |             35 | 4 → 3               | 76 → 91      | agrees          |
| [4-6](elk/4-6-39.md) | joint selected   |              8 | 4 → 4               | 35 → 37      | disagrees       |
| [5-1](elk/5-1-39.md) | joint selected   |             17 | 3 → 4               | 92 → 92      | disagrees       |
| [5-2](elk/5-2-39.md) | joint selected   |              0 | 6 → 6               | 72 → 72      | agrees          |
| [6-1](elk/6-1-39.md) | joint selected   |              9 | 2 → 4               | 63 → 65      | disagrees       |
| [6-2](elk/6-2-39.md) | joint selected   |              6 | 4 → 6               | 56 → 60      | disagrees       |
