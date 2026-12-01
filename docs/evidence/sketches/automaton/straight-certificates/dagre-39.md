# Straight-arrow mapping: dagre, 39

Predict a bend-limit rejection from infeasibility of fixed engine-port equalities for the existing drawing's straight arrows. Only natural cases reaching the ceiling are compared. Other cases and feasible subsets with off-grid offsets are not expressible. An inconsistent subset already proves the full set impossible. Numerical agreement is not a bend-budget certificate.

| Map and report           | Terminal            | Equalities | Unsupported | System        | Routed bends / existing | Straight arrows bent after routing | Mapping         |
| ------------------------ | ------------------- | ---------: | ----------: | ------------- | ----------------------- | ---------------------------------: | --------------- |
| [0-1](dagre/0-1-39.json) | safety crossing     |          8 |           0 | contradictory | — / 16                  |                                  — | not expressible |
| [1-1](dagre/1-1-39.json) | joint selected      |          5 |           1 | determined    | 10 / 8                  |                                  0 | not expressible |
| [1-2](dagre/1-2-39.json) | joint selected      |         10 |           0 | contradictory | — / 2                   |                                  — | not expressible |
| [1-3](dagre/1-3-39.json) | safety crossing     |          2 |           0 | contradictory | — / 3                   |                                  — | not expressible |
| [2-1](dagre/2-1-39.json) | joint selected      |          6 |           0 | contradictory | — / 9                   |                                  — | not expressible |
| [2-2](dagre/2-2-39.json) | crossing regression |          6 |           0 | determined    | 10 / 6                  |                                  0 | not expressible |
| [2-3](dagre/2-3-39.json) | joint selected      |          7 |           0 | contradictory | — / 11                  |                                  — | not expressible |
| [2-4](dagre/2-4-39.json) | joint selected      |          6 |           0 | determined    | 12 / 9                  |                                  0 | not expressible |
| [2-5](dagre/2-5-39.json) | joint selected      |          5 |           2 | determined    | 10 / 4                  |                                  0 | not expressible |
| [2-6](dagre/2-6-39.json) | joint selected      |          4 |           0 | determined    | 22 / 14                 |                                  0 | not expressible |
| [3-1](dagre/3-1-39.json) | safety crossing     |          3 |           0 | contradictory | — / 5                   |                                  — | not expressible |
| [3-2](dagre/3-2-39.json) | joint selected      |          3 |           0 | contradictory | — / 4                   |                                  — | not expressible |
| [3-3](dagre/3-3-39.json) | joint selected      |          2 |           0 | contradictory | — / 2                   |                                  — | not expressible |
| [4-1](dagre/4-1-39.json) | safety crossing     |          7 |           0 | contradictory | — / 2                   |                                  — | not expressible |
| [4-2](dagre/4-2-39.json) | joint selected      |          1 |           0 | contradictory | — / 10                  |                                  — | not expressible |
| [4-3](dagre/4-3-39.json) | joint selected      |          5 |           1 | determined    | — / 10                  |                                  — | not expressible |
| [4-4](dagre/4-4-39.json) | safety crossing     |          2 |           0 | determined    | 28 / 13                 |                                  1 | not expressible |
| [4-5](dagre/4-5-39.json) | joint selected      |          5 |           0 | contradictory | — / 4                   |                                  — | not expressible |
| [4-6](dagre/4-6-39.json) | safety crossing     |          1 |           0 | contradictory | — / 12                  |                                  — | not expressible |
| [5-1](dagre/5-1-39.json) | joint selected      |          5 |           0 | contradictory | — / 4                   |                                  — | not expressible |
| [5-2](dagre/5-2-39.json) | safety crossing     |          6 |           0 | contradictory | — / 6                   |                                  — | not expressible |
| [6-1](dagre/6-1-39.json) | joint selected      |          2 |           0 | determined    | 13 / 8                  |                                  0 | not expressible |
| [6-2](dagre/6-2-39.json) | joint selected      |          2 |           0 | determined    | 6 / 2                   |                                  0 | not expressible |
