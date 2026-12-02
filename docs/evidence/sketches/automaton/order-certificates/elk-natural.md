# Order mapping: elk, natural

Candidate rule: predict net order regression when at least one order relation was dropped. Safety-rejected cases never reach this guard; their latent counts are shown but their transition mapping is not expressible by an order certificate.

| Map and certificates      | Terminal         | Dropped orders | Within-rank matches | Rank matches | Mapping         |
| ------------------------- | ---------------- | -------------: | ------------------- | ------------ | --------------- |
| [0-1](elk/0-1-natural.md) | safety crossing  |             20 | 11 → 13             | 163 → 166    | not expressible |
| [1-1](elk/1-1-natural.md) | bend limit       |              0 | 4 → 4               | 32 → 32      | agrees          |
| [1-2](elk/1-2-natural.md) | joint selected   |              0 | 7 → 7               | 81 → 98      | agrees          |
| [1-3](elk/1-3-natural.md) | order regression |             14 | 5 → 5               | 48 → 46      | agrees          |
| [2-1](elk/2-1-natural.md) | safety crossing  |              0 | 7 → 8               | 70 → 70      | not expressible |
| [2-2](elk/2-2-natural.md) | bend limit       |              6 | 0 → 0               | 52 → 52      | disagrees       |
| [2-3](elk/2-3-natural.md) | safety crossing  |              0 | 3 → 3               | 74 → 75      | not expressible |
| [2-4](elk/2-4-natural.md) | no improvement   |              0 | 1 → 1               | 54 → 54      | agrees          |
| [2-5](elk/2-5-natural.md) | bend limit       |              0 | 0 → 0               | 44 → 45      | agrees          |
| [2-6](elk/2-6-natural.md) | bend limit       |              2 | 4 → 4               | 85 → 87      | disagrees       |
| [3-1](elk/3-1-natural.md) | safety crossing  |              0 | 4 → 5               | 44 → 50      | not expressible |
| [3-2](elk/3-2-natural.md) | bend limit       |              8 | 5 → 5               | 42 → 42      | disagrees       |
| [3-3](elk/3-3-natural.md) | safety crossing  |             13 | 5 → 5               | 56 → 60      | not expressible |
| [4-1](elk/4-1-natural.md) | safety crossing  |              0 | 2 → 2               | 34 → 34      | not expressible |
| [4-2](elk/4-2-natural.md) | safety crossing  |             10 | 2 → 2               | 26 → 29      | not expressible |
| [4-3](elk/4-3-natural.md) | no improvement   |              5 | 5 → 5               | 69 → 69      | disagrees       |
| [4-4](elk/4-4-natural.md) | safety crossing  |              3 | 4 → 3               | 37 → 49      | not expressible |
| [4-5](elk/4-5-natural.md) | order regression |             35 | 5 → 3               | 84 → 91      | agrees          |
| [4-6](elk/4-6-natural.md) | joint selected   |              8 | 4 → 4               | 35 → 37      | disagrees       |
| [5-1](elk/5-1-natural.md) | order regression |             17 | 7 → 4               | 92 → 92      | agrees          |
| [5-2](elk/5-2-natural.md) | no improvement   |              0 | 6 → 6               | 72 → 72      | agrees          |
| [6-1](elk/6-1-natural.md) | order regression |              9 | 6 → 4               | 67 → 65      | agrees          |
| [6-2](elk/6-2-natural.md) | no improvement   |              6 | 6 → 6               | 60 → 60      | disagrees       |
