# Where dagre loses within-rank sketch order

Across the 23 original-size book sketches, the solver proposes placements
matching 112 of 114 within-rank pairs. The router can draw placements with
the same total while avoiding new contacts. Requiring crossings to stay at or
below the engine count reduces the total by 25 matches. Keeping bends at or
below the engine count costs another 33. The public layout reaches the best
remaining count on every map.

Each column through the bend cap gives the largest number of matching pairs
in a single placement per map. The engine drawing is always available as a
fallback. From left to right, each column keeps the preceding conditions.
“No new contacts” uses the route inspector. “Safe” also checks required hints.
“Accepted” measures the result of calling the public layout function.

The last column gives the fewest bends above the original count among safe
candidates that improve on the accepted order. A dash means there was no
such candidate. On 3-3 a route needs only two fewer bends to clear the cap.

| Map   | Engine | Proposed | Routed | No new contacts | No extra crossings | Safe | Within bend cap | Accepted | Extra bends for a gain |
| ----- | -----: | -------: | -----: | --------------: | -----------------: | ---: | --------------: | -------: | ---------------------: |
| 0-1   |      3 |       13 |     13 |              13 |                  3 |    3 |               3 |        3 |                      — |
| 1-1   |      0 |        4 |      4 |               4 |                  4 |    4 |               4 |        4 |                      — |
| 1-2   |      0 |        7 |      7 |               7 |                  5 |    5 |               0 |        0 |                     10 |
| 1-3   |      2 |        5 |      5 |               5 |                  3 |    3 |               2 |        2 |                      7 |
| 2-1   |      4 |        8 |      8 |               8 |                  8 |    8 |               4 |        4 |                      9 |
| 2-2   |      0 |        0 |      0 |               0 |                  0 |    0 |               0 |        0 |                      — |
| 2-3   |      1 |        2 |      2 |               2 |                  2 |    2 |               1 |        1 |                      7 |
| 2-4   |      0 |        1 |      1 |               1 |                  1 |    1 |               1 |        1 |                      — |
| 2-5   |      0 |        0 |      0 |               0 |                  0 |    0 |               0 |        0 |                      — |
| 2-6   |      4 |        4 |      4 |               4 |                  4 |    4 |               4 |        4 |                      — |
| 3-1   |      1 |        5 |      5 |               5 |                  1 |    1 |               1 |        1 |                      — |
| 3-2   |      2 |        5 |      5 |               5 |                  5 |    5 |               2 |        2 |                      4 |
| 3-3   |      4 |        6 |      6 |               6 |                  6 |    6 |               4 |        4 |                      2 |
| 4-1   |      1 |        2 |      2 |               2 |                  1 |    1 |               1 |        1 |                      — |
| 4-2   |      1 |        2 |      2 |               2 |                  2 |    2 |               2 |        2 |                      — |
| 4-3   |      2 |        5 |      5 |               5 |                  5 |    5 |               2 |        2 |                      4 |
| 4-4   |      5 |        6 |      6 |               6 |                  5 |    5 |               5 |        5 |                      — |
| 4-5   |      5 |        7 |      7 |               7 |                  7 |    7 |               5 |        5 |                     10 |
| 4-6   |      0 |        5 |      5 |               5 |                  5 |    5 |               0 |        0 |                     10 |
| 5-1   |      2 |        7 |      7 |               7 |                  7 |    7 |               2 |        2 |                     10 |
| 5-2   |      1 |        6 |      6 |               6 |                  1 |    1 |               1 |        1 |                      — |
| 6-1   |      4 |        6 |      6 |               6 |                  6 |    6 |               4 |        4 |                      4 |
| 6-2   |      5 |        6 |      6 |               6 |                  6 |    6 |               6 |        6 |                      — |
| Total |     47 |      112 |    112 |             112 |                 87 |   87 |              54 |       54 |                      — |
