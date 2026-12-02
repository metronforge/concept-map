# Bounded internal contradiction projection

The exact source-row contradiction projection now lives in a typed internal
module, with a separate checker. It accepts normalized difference bounds in
ticks and integer linear equalities. It carries nonnegative weights on input
bounds and signed weights on equalities. The checker directly sums those
original rows, requiring zero variable coefficients and a positive constant.
It shares rational arithmetic with the producer, but no projection machinery.

The diagnostic wrapper keeps the earlier JSON proof format. The eight recorded
projection proofs and all 281 fixed-coordinate reports replay byte-for-byte.
The unified 396 rational statuses also stay unchanged. No package export or
layout caller is added; drawings and acceptance thresholds are unchanged.

The new internal search takes an explicit total row budget. This counts input
bounds, two oriented rows per equality, and each projected row, including rows
carried through without the eliminated variable. It charges rows before parallel
compaction and checks pair counts before allocating their combinations. Budget
exhaustion returns no proof and never establishes feasibility or any status.
This bounds row generation, not rational bit size, input width or wall time.
The offline wrapper uses 10,000 rows; this is a search cap, not a quality band.

`summary.json` directly exercises the bounded core on all 51 corpus
contradictions, including the 43 that the earlier classifier can prove without
full projection. All 51 pass both the new core checker and the existing offline
checker, with zero budget misses. Binary search records the smallest successful
total row budget for each case; the largest is 1,671. Before this move no
contradictions were checked through a bounded typed-core projection module.
These are existing contradictions, not newly resolved corpus cases.

Six focused unit cases cover coupled bounds, signed equality weights, large
integers, constant contradictions, repeated terms, malformed proofs, invalid
linear inputs and budget exhaustion. A 500-case generated test compares the
search against the exact range of a signed linear form over a two-variable box.
The earlier offline diagnostic tests still exercise fractional weights, source
equalities, parallel bounds, one-sided bounds and reversed input order.

```sh
npm run build
npx vitest run test/unit/relations/mixed-contradiction*.test.ts
node scripts/mixed-relations/bounded-certificates.mjs /tmp/mixed-bounded-replay
diff docs/evidence/mixed-relations/bounded/summary.json /tmp/mixed-bounded-replay/summary.json
node scripts/mixed-relations/certify-projection.mjs /tmp/mixed-projection-replay
diff -r docs/evidence/mixed-relations/projection-certificates /tmp/mixed-projection-replay
node scripts/mixed-relations/fixed-coordinates.mjs /tmp/mixed-fixed-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/fixed /tmp/mixed-fixed-replay
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay
diff docs/evidence/mixed-relations/classification/summary.json /tmp/mixed-status-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

Bounded core feasibility is now measured separately in
[bounded-feasibility](../bounded-feasibility/README.md). Full bounded mixed
statuses and integration into the existing relation solver remain open. The offline classifier still uses other unbounded
searches; this change does not bound the whole classifier. No runtime speedup
or general integer-feasibility solver is claimed.
