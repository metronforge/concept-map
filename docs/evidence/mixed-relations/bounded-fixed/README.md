# Bounded internal fixed-coordinate proofs

The typed internal core now searches for and independently checks proofs that
one coordinate is fixed over the rationals. It first checks a feasible point,
then builds the homogeneous motion cone from tight input bounds and all input
equalities. For each sign it asks for a Farkas certificate ruling out a shift of
that coordinate by at least one. Any nonzero signed motion can be rescaled to
that magnitude in this cone, so two checked contradictions prove fixedness.
The checker reconstructs tight rows directly from original inputs and the
checked point; it imports no producer cone or projection code.

`summary.json` measures all 281 previously recorded fixed-coordinate proofs
through this bounded typed search and both the new typed checker and the
existing offline checker. All succeed and reproduce the earlier proof vectors
exactly, with zero budget misses. Binary search finds a largest minimum budget
of 625 rows per sign. These are existing fixed coordinates, not newly resolved
corpus cases. Before this port no fixed-coordinate proofs were produced and
checked through typed fixed-coordinate orchestration.

The explicit budget applies separately to each signed contradiction search,
counting input bounds, two rows per equality and all generated projection rows
before compaction. Together the searches generate at most twice the budget.
The cap does not bound rational bit size, input width, feasibility checking or
wall time. Null means no proof, including exhaustion, and never proves motion,
uniqueness of the entire system or a status. The diagnostic wrapper uses a
10,000-row cap per sign while preserving the earlier JSON proof format.

Five focused tests cover mixed uniqueness, either blocked sign, coupled free
motion, slack bounds, fractional fixed points, the exact budget boundary and
tampered signs, rows, coordinates and points. A further 500 generated systems
compare results with the exact fixedness of a signed linear form on the
nonnegative quadrant. The existing nine offline fixed-coordinate cases and
all 281 recorded proofs replay unchanged.

```sh
npm run build
npx vitest run test/unit/relations/mixed-fixed*.test.ts
node scripts/mixed-relations/bounded-fixed.mjs /tmp/mixed-bounded-fixed-replay
diff docs/evidence/mixed-relations/bounded-fixed/summary.json /tmp/mixed-bounded-fixed-replay/summary.json
node scripts/mixed-relations/fixed-coordinates.mjs /tmp/mixed-fixed-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/fixed /tmp/mixed-fixed-replay
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay
diff docs/evidence/mixed-relations/classification/summary.json /tmp/mixed-status-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

All 396 rational status counts remain unchanged. There is no layout caller,
public export, drawing, quality-band or recorded proof change. Bounded full
status orchestration and production integration remain open; this does not
prove integer uniqueness or bound the whole offline classifier.
