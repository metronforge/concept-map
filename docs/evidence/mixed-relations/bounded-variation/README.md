# Bounded internal rational motion proofs

The typed internal core now searches for a second feasible rational point,
optionally moving one requested coordinate. It tries signed equality basis
lines first, then projects the motion cone of tight input bounds within the
equality nullspace. Slack bounds cap the finite step along each direction.
The independent checker substitutes both points into original bounds and
equalities and compares exact rational coordinate values. It trusts no basis,
cone metadata or projection result.

`summary.json` exercises all 396 corpus systems with the same source equalities
used by the offline search. All 341 previously underdetermined systems have
checked point pairs. The four fixed base controls return null; the other 51
systems have no initial feasible point and keep their earlier contradiction
proofs. There are zero budget misses, with a largest minimum cap of six rows
per signed projection. Before this port no motion orchestration or pair
checking was in the typed core. These are existing classifications, not newly
resolved corpus cases. All 209 recorded prospective point pairs replay exactly.

The cap counts input and generated rows before compaction in each signed
**affine** cone projection. Basis-line shifts need no projection rows. Equality
elimination, rational bit size, input width, checking cost and wall time are
not bounded by this cap. At most twice the variable count signed projections
are tried, or two when a coordinate is requested; each has its own cap. The
offline wrapper uses 10,000 rows per projection. Null means no witness, including
budget exhaustion; it never proves fixedness, uniqueness or infeasibility.
These points prove rational motion, not integer-grid motion.

Focused tests cover coupled coordinate motion, fractional slack, fixed and
invalid inputs, budget exhaustion and pair tampering. Another 500 generated
cases compare coordinate motion against a signed linear form on the nonnegative
quadrant. The existing offline system and coordinate motion tests also run
through the new wrapper.

```sh
npm run build
npx vitest run test/unit/relations/mixed-variation*.test.ts
node scripts/mixed-relations/bounded-variation.mjs /tmp/mixed-bounded-variation-replay
diff docs/evidence/mixed-relations/bounded-variation/summary.json /tmp/mixed-bounded-variation-replay/summary.json
node scripts/mixed-relations/variations.mjs /tmp/mixed-variation-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/variations /tmp/mixed-variation-replay
node scripts/mixed-relations/moving-coordinates.mjs /tmp/mixed-moving-replay
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay
diff docs/evidence/mixed-relations/classification/summary.json /tmp/mixed-status-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

There is no layout caller, public export, drawing or quality-band change.
Full bounded status orchestration and production integration remain open.
