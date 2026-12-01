# Straight-arrow mapping: elk, natural

Predict a bend-limit rejection from infeasibility of fixed engine-port equalities for the existing drawing's straight arrows. Only natural cases reaching the ceiling are compared. Other cases and feasible subsets with off-grid offsets are not expressible. An inconsistent subset already proves the full set impossible. Numerical agreement is not a bend-budget certificate.

| Map and report              | Terminal         | Equalities | Unsupported | System        | Routed bends / existing | Straight arrows bent after routing | Mapping         |
| --------------------------- | ---------------- | ---------: | ----------: | ------------- | ----------------------- | ---------------------------------: | --------------- |
| [0-1](elk/0-1-natural.json) | safety crossing  |          0 |           0 | determined    | 44 / 60                 |                                  0 | not expressible |
| [1-1](elk/1-1-natural.json) | bend limit       |          4 |           2 | determined    | 16 / 8                  |                                  2 | not expressible |
| [1-2](elk/1-2-natural.json) | joint selected   |          4 |           0 | determined    | 16 / 20                 |                                  0 | agrees          |
| [1-3](elk/1-3-natural.json) | order regression |          1 |           1 | determined    | 10 / 8                  |                                  0 | not expressible |
| [2-1](elk/2-1-natural.json) | safety crossing  |          0 |           0 | determined    | 30 / 48                 |                                  0 | not expressible |
| [2-2](elk/2-2-natural.json) | bend limit       |          6 |           1 | determined    | 10 / 8                  |                                  0 | not expressible |
| [2-3](elk/2-3-natural.json) | safety crossing  |          1 |           0 | determined    | 30 / 76                 |                                  0 | not expressible |
| [2-4](elk/2-4-natural.json) | no improvement   |          9 |           1 | contradictory | — / 6                   |                                  — | not expressible |
| [2-5](elk/2-5-natural.json) | bend limit       |          5 |           2 | determined    | 8 / 6                   |                                  0 | not expressible |
| [2-6](elk/2-6-natural.json) | bend limit       |          4 |           3 | determined    | 22 / 16                 |                                  0 | not expressible |
| [3-1](elk/3-1-natural.json) | safety crossing  |          0 |           0 | determined    | 18 / 34                 |                                  0 | not expressible |
| [3-2](elk/3-2-natural.json) | bend limit       |          3 |           0 | determined    | 4 / 4                   |                                  0 | disagrees       |
| [3-3](elk/3-3-natural.json) | safety crossing  |          1 |           0 | contradictory | — / 8                   |                                  — | not expressible |
| [4-1](elk/4-1-natural.json) | safety crossing  |          0 |           0 | determined    | 18 / 40                 |                                  0 | not expressible |
| [4-2](elk/4-2-natural.json) | safety crossing  |          2 |           4 | determined    | 26 / 10                 |                                  0 | not expressible |
| [4-3](elk/4-3-natural.json) | no improvement   |          5 |           1 | contradictory | — / 16                  |                                  — | not expressible |
| [4-4](elk/4-4-natural.json) | safety crossing  |          0 |           0 | determined    | 30 / 66                 |                                  0 | not expressible |
| [4-5](elk/4-5-natural.json) | order regression |          2 |           1 | determined    | 12 / 12                 |                                  0 | not expressible |
| [4-6](elk/4-6-natural.json) | joint selected   |          0 |           0 | determined    | 30 / 44                 |                                  0 | agrees          |
| [5-1](elk/5-1-natural.json) | order regression |          0 |           2 | determined    | 22 / 14                 |                                  0 | not expressible |
| [5-2](elk/5-2-natural.json) | no improvement   |          5 |           1 | determined    | 10 / 8                  |                                  0 | not expressible |
| [6-1](elk/6-1-natural.json) | order regression |          2 |           1 | determined    | 14 / 12                 |                                  1 | not expressible |
| [6-2](elk/6-2-natural.json) | no improvement   |          3 |           0 | determined    | 2 / 2                   |                                  0 | not expressible |
