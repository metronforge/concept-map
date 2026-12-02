# Straight-arrow mapping: dagre, natural

Predict a bend-limit rejection from infeasibility of fixed engine-port equalities for the existing drawing's straight arrows. Only natural cases reaching the ceiling are compared. Other cases and feasible subsets with off-grid offsets are not expressible. An inconsistent subset already proves the full set impossible. Numerical agreement is not a bend-budget certificate.

| Map and report                | Terminal            | Equalities | Unsupported | System        | Routed bends / existing | Straight arrows bent after routing | Mapping         |
| ----------------------------- | ------------------- | ---------: | ----------: | ------------- | ----------------------- | ---------------------------------: | --------------- |
| [0-1](dagre/0-1-natural.json) | safety crossing     |          8 |           0 | contradictory | — / 16                  |                                  — | not expressible |
| [1-1](dagre/1-1-natural.json) | bend limit          |          5 |           1 | determined    | 10 / 8                  |                                  0 | not expressible |
| [1-2](dagre/1-2-natural.json) | bend limit          |         10 |           0 | contradictory | — / 2                   |                                  — | agrees          |
| [1-3](dagre/1-3-natural.json) | safety crossing     |          2 |           0 | contradictory | — / 3                   |                                  — | not expressible |
| [2-1](dagre/2-1-natural.json) | crossing regression |          2 |           3 | determined    | 25 / 9                  |                                  0 | not expressible |
| [2-2](dagre/2-2-natural.json) | crossing regression |          6 |           0 | determined    | 10 / 6                  |                                  0 | not expressible |
| [2-3](dagre/2-3-natural.json) | bend limit          |          7 |           0 | contradictory | — / 11                  |                                  — | agrees          |
| [2-4](dagre/2-4-natural.json) | joint selected      |          8 |           2 | contradictory | — / 6                   |                                  — | disagrees       |
| [2-5](dagre/2-5-natural.json) | bend limit          |          5 |           2 | determined    | 10 / 4                  |                                  0 | not expressible |
| [2-6](dagre/2-6-natural.json) | crossing regression |          6 |           2 | determined    | 16 / 12                 |                                  0 | not expressible |
| [3-1](dagre/3-1-natural.json) | safety crossing     |          3 |           0 | contradictory | — / 5                   |                                  — | not expressible |
| [3-2](dagre/3-2-natural.json) | bend limit          |          3 |           0 | contradictory | — / 4                   |                                  — | agrees          |
| [3-3](dagre/3-3-natural.json) | order regression    |          1 |           1 | contradictory | — / 2                   |                                  — | not expressible |
| [4-1](dagre/4-1-natural.json) | safety crossing     |          7 |           0 | contradictory | — / 2                   |                                  — | not expressible |
| [4-2](dagre/4-2-natural.json) | bend limit          |          6 |           2 | determined    | 12 / 6                  |                                  1 | not expressible |
| [4-3](dagre/4-3-natural.json) | bend limit          |          5 |           1 | determined    | — / 10                  |                                  — | not expressible |
| [4-4](dagre/4-4-natural.json) | safety crossing     |          2 |           0 | determined    | 28 / 13                 |                                  1 | not expressible |
| [4-5](dagre/4-5-natural.json) | bend limit          |          5 |           0 | contradictory | — / 4                   |                                  — | agrees          |
| [4-6](dagre/4-6-natural.json) | safety crossing     |          1 |           0 | contradictory | — / 12                  |                                  — | not expressible |
| [5-1](dagre/5-1-natural.json) | bend limit          |          5 |           0 | contradictory | — / 4                   |                                  — | agrees          |
| [5-2](dagre/5-2-natural.json) | safety crossing     |          6 |           0 | contradictory | — / 6                   |                                  — | not expressible |
| [6-1](dagre/6-1-natural.json) | bend limit          |          2 |           1 | determined    | 13 / 7                  |                                  0 | not expressible |
| [6-2](dagre/6-2-natural.json) | order regression    |          2 |           1 | determined    | 6 / 2                   |                                  0 | not expressible |
