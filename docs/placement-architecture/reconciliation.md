# Architecture reconciliation and responsive fitness

## Documentation hierarchy

The [accepted architecture](../ARCHITECTURE.md) and accepted ADRs describe
current rules, with later ADRs qualifying earlier decisions where needed.
The accepted [mathematical specification](../exact-placement/README.md)
defines exact placement contracts, and D1/D2 state accepted application
authority. This directory proposes the software architecture that would
implement those contracts. Its diagrams mark current source dependencies
separately from target responsibilities. The [proposed ADR amendment](adr-0032-proposal.md)
is the adoption text for the model/authority change. Until adoption it
does not amend accepted records or supersede current behavior.

## Reconciliation and adoption edits

| Accepted rule                                                                                                                                                               | Target and compatibility                                                                                                                                                                                                | Adoption edit, impact and owner                                                                                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Architecture §3 and §6a](../ARCHITECTURE.md) allow DOM's pure refinement/presentation/report imports and dynamic engine loading via element.                               | Compatible. DOM refines local display, element or host composes a provider, and the playback callback does not import the provider.                                                                                     | Update §3 dependency diagram and table with named pure-stage edge and dynamic source edge; §6a should distinguish selected display from adopted measured model. Preserve the current allowlist semantics. #318 architecture and #327 verification. |
| [ADR 0025](../adr/0025-layout-pipeline.md) pipeline separates stages. I16 preserves node boxes and viewBox in refine; stored measurement metadata does not certify quality. | Compatible. T3 preserves fixed geometry and checks current contacts. T5 takes an explicit placement/route path. The current panel and annotation behavior remains.                                                      | Add an adoption cross-reference to T1–T5 and current-versus-target check strengths. Maintain pure check imports and applicable report/label/hard checks, and keep the fixed-geometry invariant. #318 and #164.                                     |
| [ADR 0031](../adr/0031-object-geometry.md) uses shared occupied extents, not attachment box alone, and preserves hand coordinates.                                          | Compatible. Observed glyph or annotation effects can change extents even if boxes are fixed. A model-affecting change cannot be absorbed by enlarging the viewport after computation.                                   | Cross-reference the shared extent contract and D1 adoption rule. Route compatibility and drawing checks consume relevant actual geometry, with no duplicate margins or private footprint. #318/#320/#164.                                          |
| [ADR 0032](../adr/0032-shared-exact-placement-state.md) records per-axis/branch state, rational solving and output rounding.                                                | Requires proposed amendment already identified in Phase B. Independent claim scope, one authoritative logical model and exact output-domain rules leave tolerant observed drawing behavior at the application boundary. | Adopt the proposal only after review. Replace the authority and rounding clauses as specified there; add responsive revision and evidence restrictions. #318/#325.                                                                                 |
| [Exact placement specification](../exact-placement/README.md) scopes exact claims to model, domain and known correspondence.                                                | Compatible. T2 checks transport; T4 preserves historical scope; T3 is a display variant without granting new exact membership.                                                                                          | No mathematical amendment. Point adopted architecture to contract locators for domains, revisions and independent verification. #318/#325.                                                                                                         |
| [Proposed placement architecture](README.md) distinguishes layout from presentation but omitted browser pure-stage calls.                                                   | Clarification. Shared pure imports do not transfer model ownership. Selected display and accepted automatic layout are distinct.                                                                                        | Adopt updated context and component maps together; qualify no-hint, resolved mount and width callback paths before retiring old orchestration. #318/#326/#327.                                                                                     |

Existing tolerant checks, current width-key behavior and any qualified
legacy migration slice retain their declared behavior. They establish only
their existing scoped checks. No migration exception allows stale evidence
reuse, eager solver loading through playback, or hand-coordinate changes.

## Responsive architectural fitness functions

Reviewed baseline mechanisms are the [dependency rules](../../.dependency-cruiser.cjs)
(including `dom-no-element`, dynamic element imports, pure-stage allowlist,
cycle and layout-only checks), [package entries](../../package.json),
[consumer size limits](../../.size-limit.js), and
[architecture fixtures](../../test/unit/architecture.slow.test.ts).
The current allowlist controls direct imports. An emitted consumer graph
and runtime traces validate transitive loading behavior. Existing
[element layout](../../test/unit/element-layout.test.ts),
[narrow request](../../test/unit/narrow-layout.test.ts),
[authored refinement](../../test/unit/layout/refine-authored.test.ts),
[browser narrow](../../test/browser/element-narrow.spec.ts) and
[font/extent](../../test/browser/node-text-refinement.spec.ts) fixtures
provide baselines. Their existence is not evidence that the proposed
revision/evidence checks are already implemented.

| Protected boundary and mechanism                                                                         | Allowed example                                                                                                                            | Violating example and expected failure                                                                                                                | Qualification owner |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Pure DOM imports. Direct allowlist plus transitive import closure.                                       | dom/refine imports pure annotation refinement with an explicit measurer. Pass.                                                             | Pure stage starts re-exporting a solver dispatcher. Reject reachable exact execution even if the DOM import is unchanged.                             | #318/#326           |
| Source-resolution dynamic imports. Inspect the import site and clean emitted entries.                    | element/layout dynamically loads layout and just the chosen provider after parsed source. Pass.                                            | Registration or resolved mount statically loads ELK, or a shared preload loads both by default. Fail eager-entry check.                               | #326/#327/#334      |
| Callback composition. Check type and value directions plus behavior fixtures.                            | NarrowLayout calls injected width callback; DOM uses neutral resolved data and has no element dependency. Pass.                            | Player imports element resolver or engine type for ordinary playback. Reject forbidden semantic/compile-time edge even if type-only erasure hides it. | #318/#327           |
| Browser measurement and shared geometry. Use independent extent fixtures with fixed boxes.               | Browser supplies positioned glyph bounds; layout adopts only approved data. Shared pure function also helps check a display variant. Pass. | Browser callback modifies an adopted snapshot or uses a private margin that disagrees with shared extent. Fail authority/geometry fixture.            | #318/#164           |
| Refinement and panel scope. Check actual visible geometry under font/scale, with fixed hand coordinates. | A pure annotation change rechecks affected contacts; panel changes label presentation and retains unrelated defects as diagnostics. Pass.  | A panel switch declares all hard defects gone or repositions authored nodes. Fail geometry and authored invariants.                                   | #164/#327           |
| Superseded work. Control resolution order, abort, and same-width metric changes.                         | Current callback result matches active dependencies and is independently checked. Pass.                                                    | Old w1 result/error arrives after w2 or an earlier metric result is reused as current proof. Reject publication even if node IDs match.               | #162/#327           |
| Verifier isolation. Check static/type closure and replay with producers unavailable.                     | Verifier imports neutral predicate/extent-free proof semantics and reads evidence data. Pass.                                              | Shared barrel re-exports the exact producer into verifier dependency graph. Reject isolation even with green direct import scan.                      | #325                |
| Package footprint. Compare emitted eager closure and unchanged size gates.                               | Pure refinement in pre-resolved DOM budget, optional engine chunk reachable only through the source branch. Pass if actual guards hold.    | Engine deferred at source level but emitted into eager hydration chunk. Fail load trace and any applicable budget gate.                               | #326/#327/#334      |

These are proposed fitness requirements. They change neither repository
configuration nor check thresholds. #334 already covers consumer bundler
qualification; source semantics and full-path evidence stay in #164 and
#327.
