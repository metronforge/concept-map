# Integer-tick feasibility

All 209 rationally feasible prospective probes now have independently checked
integer-tick points. The original feasibility pass already supplied 206 integer
points and three fractional points. A bounded local search supplies integer
points for those three: book map 4-2's rank-axis spacing probe and the door
example's rank-axis midpoint probe in dagre and ELK. The other 51 probes have
checked rational contradictions, which also exclude integer solutions.

`summary.json` records those counts. Each other JSON file records one new
point, its variable order and its prospective equalities. Values are integer
multiples of 1/64 drawing unit. Earlier rational proofs remain unchanged.
The existing rational input-row checker substitutes every point into every
normalized source bound and prospective equality; the grid checker also
requires every value to be integral. It accepts no search metadata.

The search tries integer coordinates from floor minus one through ceiling plus
one around the rational witness. It prunes partial assignments using exact
minimum and maximum input-row sums. Every returned complete point is checked
independently. Integer coordinates may also need to move: rounding fractional
coordinates alone need not preserve midpoint or spacing equalities. A failed
search means undecided, never integer infeasible. Search cost can be exponential,
and a test includes a distant integer solution this local search cannot find.

Reproduce and replay:

```sh
npm run build
node scripts/mixed-relations/test-grid.mjs
node scripts/mixed-relations/grid-feasibility.mjs /tmp/mixed-grid-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/grid /tmp/mixed-grid-replay
```

This settles grid feasibility for these corpus probes only. The rational
status classifier's distinct-point and uniqueness proofs retain their rational
meaning; this pass does not establish multiple grid solutions or implement a
general integer solver. Production integration and bounded solver cost remain
open. No drawing, public contract, quality threshold or previous evidence changes.
