# Order mapping: dagre, natural

Candidate rule: predict net order regression when at least one order relation was dropped. Safety-rejected cases never reach this guard; their latent counts are shown but their transition mapping is not expressible by an order certificate.

| Map and certificates        | Terminal            | Dropped orders | Within-rank matches | Rank matches | Mapping         |
| --------------------------- | ------------------- | -------------: | ------------------- | ------------ | --------------- |
| [0-1](dagre/0-1-natural.md) | safety crossing     |              5 | 3 → 13              | 153 → 174    | not expressible |
| [1-1](dagre/1-1-natural.md) | bend limit          |              0 | 4 → 4               | 31 → 32      | agrees          |
| [1-2](dagre/1-2-natural.md) | bend limit          |             56 | 0 → 4               | 53 → 53      | disagrees       |
| [1-3](dagre/1-3-natural.md) | safety crossing     |             42 | 2 → 5               | 11 → 11      | not expressible |
| [2-1](dagre/2-1-natural.md) | crossing regression |              2 | 8 → 8               | 68 → 68      | disagrees       |
| [2-2](dagre/2-2-natural.md) | crossing regression |              6 | 0 → 0               | 52 → 52      | disagrees       |
| [2-3](dagre/2-3-natural.md) | bend limit          |              3 | 1 → 2               | 74 → 74      | disagrees       |
| [2-4](dagre/2-4-natural.md) | joint selected      |              0 | 1 → 1               | 54 → 54      | agrees          |
| [2-5](dagre/2-5-natural.md) | bend limit          |              6 | 0 → 0               | 43 → 45      | disagrees       |
| [2-6](dagre/2-6-natural.md) | crossing regression |              0 | 4 → 4               | 85 → 87      | agrees          |
| [3-1](dagre/3-1-natural.md) | safety crossing     |              9 | 1 → 5               | 37 → 44      | not expressible |
| [3-2](dagre/3-2-natural.md) | bend limit          |              7 | 2 → 5               | 42 → 43      | disagrees       |
| [3-3](dagre/3-3-natural.md) | order regression    |             15 | 6 → 6               | 68 → 58      | agrees          |
| [4-1](dagre/4-1-natural.md) | safety crossing     |              0 | 1 → 2               | 34 → 34      | not expressible |
| [4-2](dagre/4-2-natural.md) | bend limit          |             12 | 2 → 2               | 26 → 27      | disagrees       |
| [4-3](dagre/4-3-natural.md) | bend limit          |              6 | 4 → 4               | 68 → 69      | disagrees       |
| [4-4](dagre/4-4-natural.md) | safety crossing     |              0 | 5 → 6               | 42 → 49      | not expressible |
| [4-5](dagre/4-5-natural.md) | bend limit          |             49 | 5 → 7               | 75 → 75      | disagrees       |
| [4-6](dagre/4-6-natural.md) | safety crossing     |             13 | 0 → 3               | 33 → 33      | not expressible |
| [5-1](dagre/5-1-natural.md) | bend limit          |             45 | 2 → 7               | 58 → 70      | disagrees       |
| [5-2](dagre/5-2-natural.md) | safety crossing     |             21 | 1 → 6               | 59 → 59      | not expressible |
| [6-1](dagre/6-1-natural.md) | bend limit          |              7 | 6 → 6               | 63 → 65      | disagrees       |
| [6-2](dagre/6-2-natural.md) | order regression    |              9 | 6 → 6               | 60 → 52      | agrees          |
