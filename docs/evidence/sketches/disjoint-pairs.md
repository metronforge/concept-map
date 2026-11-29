# Missed sketch pairs in separate drawn ranks

Among 114 pairs on a shared hand-drawn rank, preferred ELK misses the
cross-axis order of 23. In 17 of those misses the accepted boxes occupy
disjoint rank intervals. Each row lists the two boxes in hand-drawn order.

Fourteen pairs have a path of required forward gaps between their boxes.
Putting those boxes on one rank would violate a gap. All nine pairs with no
matching cross-axis proposal have such a path. On 4-3, for example, two
successive gaps keep `tests` and `last` apart. A cross-axis order relation
between boxes on separate drawn ranks could preserve their hand order while
respecting both gaps.

For five pairs the router produces the requested order but every matching
route fails the safety check. For the remaining three pairs, at least one safe
route matches the pair and loses the whole-map comparison.

“Grouped rank” compares the boxes' leading rank coordinates in the solver
proposal that applies sketch rank groups. “Forward path” follows the actual
forward-arrow bounds in the engine placement. A dash means there is no such
path in either direction. The remaining columns count all proposals and raw
routes with the requested cross-axis order, regardless of rank alignment.
“Fewest crossings” is the lowest whole-map count among routes without new
contacts. A dash means no route passed that contact check.

| Map | First box  | Second box | Grouped rank | Forward path        | Matching proposals | Matching routes | Without new contacts | Fewest crossings | Safe routes | Lost at              |
| --- | ---------- | ---------- | ------------ | ------------------- | -----------------: | --------------: | -------------------: | ---------------: | ----------: | -------------------- |
| 0-1 | pw         | request    | Apart        | pw → request        |                  4 |               8 |                    8 |                1 |           0 | Acceptance (safety)  |
| 1-2 | owned      | shortcut   | Apart        | shortcut → owned    |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 1-3 | navigation | worlds     | Apart        | navigation → worlds |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 3-1 | C          | continue   | Aligned      | —                   |                  3 |               3 |                    3 |                1 |           0 | Acceptance (safety)  |
| 3-3 | read       | error      | Apart        | read → error        |                  2 |               2 |                    0 |                — |           0 | Acceptance (safety)  |
| 3-3 | fixture    | hookEnd    | Apart        | fixture → hookEnd   |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 4-3 | tests      | next       | Apart        | tests → next        |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 4-3 | tests      | last       | Apart        | tests → next → last |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 4-4 | first      | failed     | Aligned      | —                   |                  2 |               2 |                    2 |                1 |           0 | Acceptance (safety)  |
| 4-4 | first      | later      | Apart        | —                   |                  2 |               2 |                    2 |                1 |           0 | Acceptance (safety)  |
| 4-5 | function   | value      | Apart        | function → value    |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 4-6 | fixture    | ownSetup   | Apart        | fixture → ownSetup  |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 5-1 | producer   | matcher    | Apart        | producer → matcher  |                  2 |               6 |                    6 |                0 |           6 | Acceptance (ranking) |
| 5-1 | block      | thrown     | Apart        | block → thrown      |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 5-1 | intervals  | stop       | Apart        | intervals → stop    |                  2 |               6 |                    6 |                0 |           6 | Acceptance (ranking) |
| 5-1 | soft       | failed     | Apart        | soft → failed       |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 5-2 | ids        | workers    | Apart        | ids → workers       |                  3 |               2 |                    2 |                0 |           1 | Acceptance (ranking) |
