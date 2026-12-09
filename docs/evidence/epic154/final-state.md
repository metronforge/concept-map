# Final placement state and claim authority

Z state audit on accepted main
`782b71ae42d755cb8a265311318d968c88dcc238`, tree
`6388d21fb50b63dd4844f394368a6a7a1c8d8598`.
The audit distinguishes a capability exercised on its real inputs from
a capability called by public layout. [Cleanup caller inventory](cleanup.md)

| Operation                           | Verified behavior and boundary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mandatory revisions                 | T stages group insertion or withdrawal by reconstructing a validated immutable ledger. The pre-edit slot stays unchanged until publication compares its expected base. An edit preserves the original identified space and domain and starts with fresh branch and selection scopes. Rollback restores a prior scope and never refunds completed work. Surviving occurrences are constructed in the new namespace. [T #340](https://github.com/metronforge/concept-map/pull/340), [atomic edit and rollback tests](../../../test/unit/layout/math/revision-trial.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Unaffected reduction across an edit | G explicitly reuses the one live equality lattice from before an inequality-only edit in the same invocation. It re-extracts and compares target equality premises, source parts, provenance, exact coefficients and bounds, and checks the same original domain. A lifted candidate goes through P against the **new** full target scope. The focused test rejects a stale equality, a withdrawn equality, a different original domain, and another budget. A bounded miss is unresolved. [G #345](https://github.com/metronforge/concept-map/pull/345), [inequality-only revision replay](../../../test/unit/layout/math/grid-lattice.test.ts), [reuse checks](../../../src/layout/math/grid-search.ts)                                                                                                                                                                                                                                                                                                                        |
| Reuse within one affine view        | M's immutable view retains its projected rows. Its cold and repeated solve fixture saves 14 arithmetic charges on the repeat, while a fresh invocation pays the cold cost. This is reuse on one issued view. [M #341](https://github.com/metronforge/concept-map/pull/341), [repeated projection fixture](../../../test/unit/layout/math/affine-producer.test.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Exact production source claims      | E0/E1 freeze one measured source per exact attempt and test complete original source correspondence before solving. The shared singleton proposes a point from applicable equalities. P independently checks all original rows and the bound domain at the expected scope. E0 also supplies independently replayed signed original-row contradictions. An E1 off-grid receipt proves rational membership only. Drawing adoption separately checks the original tick conversion and proposal compatibility. [E0 #349](https://github.com/metronforge/concept-map/pull/349), [E1 C1](e1-acceptance/c1.md), [E1 C2](e1-acceptance/c2.md)                                                                                                                                                                                                                                                                                                                                                                                            |
| Fallback and preferences            | The public relation stage solves the required prefix, then calls the legacy solver again from the same input with each proposed extension. Failure drops the extension or gives the established diagnostic. Grid candidates are independently substituted into the applicable derived rows and signed source contradictions are checked against rebuilt source-only rows. The output, route and conditional branch decisions are not ledger-wide receipts. K separately exercises an actual T slot and retains the same mandatory model across accepted or rolled-back preferences, with a supplied independent feasibility oracle. No public preference caller currently uses K or the G cross-revision reuse path. [Public relation selection](../../../src/layout/relation-selection.ts), [fallback grid check](../../../src/layout/relations/check-mixed-grid.ts), [source contradiction replay](../../../src/layout/relations/stated-certificate.ts), [isolated K tests](../../../test/unit/layout/relation-policy.test.ts) |

## Measured edit replay

A detached qualification fixture exercised both accepted capabilities together
on the committed [E1 source inputs](../../../test/unit/layout/exact-source-fixture.ts).
The two pinned endpoint centres are `(30,18)` and `(390,298)`, with a
required two-axis midpoint. The edit adds the existing required 32-unit
right-of minimum for the midpoint relative to the first endpoint. The
following procedure has no dependency on a drawing engine:

1. Build both source problems using `buildProblem(source, measureLabel)`,
   freeze each using the font-table measurer, and run
   `compileMeasuredSource` and `corresponds` on each. Confirm identical
   attachment and occupied extents. Independently substitute the first
   attachment width of 60 units to derive
   `x_a - x_m <= -(60 + 32) * 64 = -5888` in original ticks.
2. Derive one G view from the first compiled scope. Copy only
   `layout.hints[3]` and its issued inequality into an insertion model
   issued in the first model's space and measurement. Begin a T slot
   trial at the first scope and stage the insertion. Assert the slot is
   unchanged and the staged ledger now has four groups with the same
   original domain.
3. Call `searchGridView(oldView, stagedScope, [[]], budget)` without
   deriving another lattice. The empty parameter vector applies to the
   singleton equality layer. Require a fresh P membership receipt at the
   staged scope with point `(0, 0, 11520, 8960, 23040, 17920)` and the
   staged original minimum occurrence among its premises. Publish the
   exact staged scope and check the slot moves to it.
4. Release the receipt, grid view and snapshot storage. The transaction's
   retained revision stays paid until invocation finish. Finishing clears
   live storage while preserving cumulative charges.

The added minimum holds at the same singleton, so this replay demonstrates
a new accepted original occurrence, a new model, actual reuse, and a new
scoped receipt. The separate half-grid G test changes feasibility after its
inequality edit and supplies a rejected old parameter. The measured replay passed as an untracked Vitest fixture in 0.76 s and
from the source below in 0.81 s. No application
path was enabled to run it on caller edits. The committed G and T fixtures
independently reproduce the essential reuse and transaction controls.

The [standalone replay source](final-state.test.ts.txt) can run without
editing the checkout. From the repository root with dependencies installed:

```sh
scratch=$(mktemp -d)
ln -s "$PWD/node_modules" "$scratch/node_modules"
sed "s|__CHECKOUT__|$PWD|g" docs/evidence/epic154/final-state.test.ts.txt \
  > "$scratch/measured-reuse.test.ts"
./node_modules/.bin/vitest run --root "$scratch" measured-reuse.test.ts
```

## Exact-main check and disposition

With the pinned dependencies installed, this command passed **118 tests
in 11 files** in 3.06 s:

```sh
npx vitest run test/unit/layout/math/{revision-trial,grid-lattice,affine-producer,proof,proof-logical,objective}.test.ts test/unit/layout/{difference-graph,difference-correspondence,difference-public,exact-public,exact-slices}.test.ts
```

Original-row claims are verified for the qualified exact paths. Actual
revision reuse is verified in the explicitly composed T/G qualification
case. The current public fallback still rebuilds derived models when
hints change. A
whole-layout claim of one persistent transaction stream with reduction
reuse after public preference or source edits is unsupported on this
tree. Likewise, independent legacy checks over their applicable inputs
do not establish that every type of placement outcome has an authoritative
ledger receipt. These distinctions need an explicit author disposition
before claiming the original criterion for all production paths. The
separate #162 whole-layout cumulative accounting deferral does not cover
either scope distinction. [Original and current Z criteria](https://github.com/metronforge/concept-map/issues/327)
