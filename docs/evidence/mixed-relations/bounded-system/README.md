# Mixed solving from source relation systems

The internal `solveMixedSystem` entry accepts the existing `RelationSystem`
and caller linear equalities directly. The source sizes and gaps use drawing
units; caller equality constants and returned rational points use 1/64 ticks.
Normalization rounds each size and gap upward separately and requires exact
grid pins. Source pins and difference equalities are retained for exact
elimination, followed by the caller equalities. Minimum gaps remain bounds.
Proof equality indices refer to that combined row order; bound indices refer
to normalized edges. The separate `checkMixedSystem` reconstructs input rows
and verifies the result without invoking the solver.

Before this pass, corpus scripts prepared normalized bounds and source
equalities in JavaScript before calling the typed classifier. The new source
boundary now checks all 396 systems, returning identical complete proofs to
that earlier preparation: four determined, 341 underdetermined and 51
contradictory. These are existing mathematical conclusions, not newly resolved
systems. `summary.json` records coverage, equality of proofs and status counts.
The reproduction script fails on any missing, unchecked or different result.
All earlier evidence is unchanged.

```sh
npm run build
npx vitest run test/unit/relations/mixed-system.test.ts
node scripts/mixed-relations/bounded-system.mjs /tmp/mixed-system-replay
diff docs/evidence/mixed-relations/bounded-system/summary.json /tmp/mixed-system-replay/summary.json
npm run verify
```

Focused tests check rounding of sizes and gaps, pins, same-rank equalities,
all three statuses, changed source inputs, fractional ticks, bigint rows,
malformed inputs and budget exhaustion. No layout caller or public export
changes. The conservative substitution helper keeps its existing contract.
The row cap remains per projection search, not a wall-time or rational-bit
limit. Null means undecided; rational results do not establish grid status
and are never rounded into placements. Layout integration remains open.
