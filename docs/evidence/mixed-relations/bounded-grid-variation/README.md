# Bounded internal integer-point pairs

The typed nearby grid search can now exclude one checked integer point by exact
value. A separate checker substitutes both points into the original bounds and
equalities, requires integer ticks, and checks that their values differ. It
trusts no search state. Equal fractions with different denominators count as
the same point.

At 10,000 visited nodes per search, all 341 rationally underdetermined corpus
systems have independently checked distinct integer pairs: 303 existing pairs
are integral, and 38 need local construction. Each constructed pair matches the
offline reference on the same rational seeds. The other corpus systems retain
four rationally determined statuses and 51 rational contradictions. Earlier
reports already establish grid motion for all 209 feasible prospective probes;
this pass moves pair searching/checking into the bounded typed core and also
checks the base systems. No new prospective feasibility claim is made.

The node cap still charges the root and every partial or complete assignment,
including the excluded complete assignment. An integral feasible seed different
from the excluded point requires no search nodes. Domains remain floor minus
one through ceiling plus one around the supplied seed. Failure, including no
second nearby point or budget exhaustion, remains undecided. Rational motion
can coexist with a unique integer point, and local failure proves neither grid
uniqueness nor integer infeasibility. The cap bounds visited assignments, not
input processing, rational bit size or wall time.

No layout caller, public export, drawing or acceptance threshold changes.
General grid classification and production integration remain open.

```sh
npm run build
npx vitest run test/unit/relations/mixed-grid.test.ts test/unit/relations/mixed-grid-variation.test.ts
node scripts/mixed-relations/bounded-grid-variation.mjs /tmp/mixed-bounded-grid-variation-replay
diff docs/evidence/mixed-relations/bounded-grid-variation/summary.json /tmp/mixed-bounded-grid-variation-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

Focused tests cover excluded-node accounting, equal noncanonical fractions,
invalid exclusions, fixed systems, empty systems, rational motion without a
second local grid point, fractional or changed proof points, and an independent
exhaustive oracle for 16 small coupled systems.
