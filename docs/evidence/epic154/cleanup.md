# X — placement callers and ownership

Inventory baseline `842b84a2b5363f6563da66ddc39c0660fa2c0cbb`,
tree `c1da8fa8001507365eef9984186e2e1746a0ca57`. See the
[E1 acceptance envelope](e1-acceptance/README.md) and the
[implementation graph](corrected.md). A private module can still have live
production, test, or research callers.

| Path                                      | Callers and state owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Disposition                                                                                                                                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Measured source compilation and E0/E1     | The public `layout` entry reaches `placeWithHints` and dynamically loads `placeComposed` for applicable source hints. The application admits an exact slice. `difference/placement` and `exact/placement` freeze the measured revision, establish correspondence, and both use `math/singleton`. The issued logical ledger owns the original rows. The singleton borrows applicable equalities and issues only a tentative point. P checks original predicates and grid, and the application owns publication after proposal compatibility. | Retain the shared determination, independent proof replay, and specialized difference certificate. The E1 intermediate-point envelope does not authorize general lattice or objective placement.                                                        |
| Public fallback                           | `placeComposed` loads `placeRelations` when exact admission is absent, unsupported, exhausted, incompatible, or otherwise cannot be used. Width re-entry, unsupported source hints, and custom measurement retain their qualified application route. `relation-selection` calls `placeStated`; its axis path builds derived `AxisModel` rows and calls `stated-axis` → `placeMixed`.                                                                                                                                                        | Retain. An independently checked point in either exact envelope cannot establish parity on the fallback envelope.                                                                                                                                       |
| Legacy mixed placement and classification | `placeMixed` first tries `projectMixedFeasible`, then `latticeMixedGrid` and `nearbyMixedGrid`. At the inventory baseline, `classifyMixed` ran again for fallback seeds. Both paths retain existing independent certificate checks. They derive per-search projections and witnesses from their inputs.                                                                                                                                                                                                                                     | Retain the placement and certificate helpers with production callers. The cleanup leaves `classifyMixed` to separate test and research callers. Preserve early feasible grid points and public contradiction, grid, branch, and undecided distinctions. |
| Shared kernels                            | `rational.ts` is used by both proof and computation; `affine-state.ts` and `exact-simplex.ts` serve the scoped M/D path, and `integer-hermite.ts` serves the legacy lattice and scoped G path. `paths.ts` serves the difference graph, bounds, explanation, implication and sketch reduction. Graph placement also serves same-rank through `align-layout`.                                                                                                                                                                                 | Retain the kernels and the specialized graph producers. Source authority stays in the issued model, not inside a kernel or representation.                                                                                                              |
| Private qualification capabilities        | `shadow/source` exercises the I0 comparison path; E0/E1 use the measured snapshot and compiler directly. `logical-walk`, G lattice, D objectives, and the isolated K selection adapter have qualification callers outside the production dispatch. P's supported proof dialects still have acceptance tests.                                                                                                                                                                                                                                | Retain accepted capabilities and their tests. Test-only status does not make a qualification surface obsolete.                                                                                                                                          |
| Historical probes                         | `mixed-system` and `mixed-grid-system` have unit and research callers. `scripts/mixed-relations` imports their built outputs for bounded and ablation evidence.                                                                                                                                                                                                                                                                                                                                                                             | Retain reproducibility unless the corresponding evidence and callers are migrated together.                                                                                                                                                             |

The public `./layout`, `./layout/dagre` and `./layout/elk` exports and the
custom element's dynamic loader are consumers of layout behavior. The layout
entry also exposes public error and certificate types, and independent
drawing checks. The internal solver files are outside the package export map.
The caller inventory included source imports, repository tests and research
scripts that directly import built files.

## Gate before retirement

A removable path has no remaining production, package, test-oracle or
reproduction obligation, or a reviewed replacement discharges each such
obligation. Public comparison covers checked geometry and diagnostics for
Dagre and ELK at natural and narrow widths, with independently checked source
and grid claims, preferred-hint rollback, and the closed regression corpus.
Check that unsupported and interrupted requests still follow the qualified
fallback, scoped evidence cannot leak from one measured revision to another,
and no-hint and hand-map callers avoid unused exact modules. C3 verifies the
final cleanup candidate against architecture, focused and slow runtime tests,
package limits, and exact-head CI. The per-attempt resource accounting
boundary and the residual wider obligation in
[C1](e1-acceptance/c1.md) still apply.

## Retired work in the fallback

The initial rational projection already produces the feasible point passed
to both bounded grid searches. If those searches miss, the old fallback
classified the same graph and rows under the same caps, repeating rational
projection. A determined classification returned that same point. An
underdetermined classification returned it as the first seed, so placement
retried both known misses before inspecting the second seed.

The cleanup passes the first feasible point directly to
`projectMixedVariation`. Its independent `checkMixedVariation` still
checks the two original-row witnesses and their difference. Bounded
grid search runs only for the resulting distinct second point.
`checkMixedGrid` remains the acceptance gate for the returned grid
point. Placement skips the full classification and fixedness work.
The separate classification callers and evidence retain that operation.

An independent pre/post comparison covered 288 deterministic requests
under matching bounds. The exact result and any proof payload agreed
for all 288. There were 94 unresolved results, 131 grid members checked
by independent original-row substitution, 39 rational contradictions,
and 24 grid contradictions. This supports removal of the repeated
attempts. It does not establish parity beyond the compared requests
or authorize removal of the remaining fallback.
