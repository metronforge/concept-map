# Within-rank pairs missed by preferred ELK placement

## With the engine’s original port sides

The accepted drawings reverse or tie 30 of the 114 pairs with a shared hand
rank. For 14 of those misses the drawn rank intervals are disjoint. The table
follows the other 16 through the solver and router, in hand-drawn order.

Each count includes only attempts that put the first box before the second
across the rank. Each solver proposal can produce two routes, one rerouting
the arrows with moved endpoints and one rerouting every arrow. Counts describe
attempts, so two attempts can produce the same drawing.

The contact column counts routes that introduce no new routing contact
compared with the engine drawing. Safe routes also satisfy required
constraints and introduce no extra crossings. All checks here use the raw
drawing. A safe route can still lose when the whole map is compared on order,
bends and pin distance.

| Map | First box  | Second box | Matching proposals | Matching routes | Without new contacts | Fewest crossings | Safe routes | Lost at              |
| --- | ---------- | ---------- | -----------------: | --------------: | -------------------: | ---------------: | ----------: | -------------------- |
| 0-1 | pw         | yours      |                  3 |               2 |                    2 |                6 |           0 | Acceptance (safety)  |
| 1-1 | call       | await      |                  3 |               4 |                    4 |                2 |           0 | Acceptance (safety)  |
| 2-1 | call       | timeout    |                  3 |               6 |                    6 |                2 |           0 | Acceptance (safety)  |
| 2-6 | input      | iframe     |                  3 |               2 |                    2 |                1 |           0 | Acceptance (safety)  |
| 3-1 | A          | overrides  |                  3 |               2 |                    2 |                1 |           0 | Acceptance (safety)  |
| 3-3 | own        | tests      |                  3 |               2 |                    2 |                0 |           2 | Acceptance (ranking) |
| 3-3 | reason     | afterAll   |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 4-5 | workerAuto | title      |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 4-5 | hooks      | override   |                  0 |               0 |                    0 |                — |           0 | Proposal             |
| 5-1 | locator    | timing     |                  3 |               6 |                    6 |                2 |           0 | Acceptance (safety)  |
| 5-1 | resolve    | ready      |                  3 |               6 |                    6 |                2 |           0 | Acceptance (safety)  |
| 6-1 | start      | save       |                  3 |               2 |                    2 |                4 |           0 | Acceptance (safety)  |
| 6-1 | dom        | screen     |                  3 |               2 |                    2 |                4 |           0 | Acceptance (safety)  |
| 6-1 | mode       | steps      |                  3 |               2 |                    2 |                4 |           0 | Acceptance (safety)  |
| 6-2 | check      | fill       |                  3 |               2 |                    2 |                1 |           0 | Acceptance (safety)  |
| 6-2 | merge      | buffer     |                  3 |               2 |                    2 |                1 |           0 | Acceptance (safety)  |

For 12 pairs, every matching route introduces crossings. The “fewest
crossings” column gives the lowest whole-map count among matching routes
without new contacts. Maps 2-6 and 3-1 each have a matching route with one
crossing. Those routes give small cases for investigating arrow routing.
On 3-3 two safe routes preserve the order of `own` and `tests`, but the
whole-map comparison selects another drawing. The solver produces no matching
proposal for the remaining three pairs.

## With port sides chosen from moved boxes

The router also tries connecting moved arrows on sides chosen from their
pinned endpoints' new positions. This recovers the order of seven pairs
across the collection. On 2-6, input now precedes iframe with zero crossings,
and the bend count falls from 68 to 16.

The current trace covers six of the 23 remaining misses. The other 17 pairs
occupy disjoint rank intervals in the accepted drawing. Three of the six
have matching routes that still cross, and three have no matching proposal.

| Map | First box  | Second box | Matching proposals | Matching routes | Without new contacts | Fewest crossings | Safe routes | Lost at             |
| --- | ---------- | ---------- | -----------------: | --------------: | -------------------: | ---------------: | ----------: | ------------------- |
| 0-1 | pw         | yours      |                  3 |               5 |                    5 |                1 |           0 | Acceptance (safety) |
| 1-1 | call       | await      |                  3 |               6 |                    6 |                2 |           0 | Acceptance (safety) |
| 2-1 | call       | timeout    |                  3 |               9 |                    9 |                1 |           0 | Acceptance (safety) |
| 3-3 | reason     | afterAll   |                  0 |               0 |                    0 |                — |           0 | Proposal            |
| 4-5 | workerAuto | title      |                  0 |               0 |                    0 |                — |           0 | Proposal            |
| 4-5 | hooks      | override   |                  0 |               0 |                    0 |                — |           0 | Proposal            |
