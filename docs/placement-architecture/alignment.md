# Correspondence, fitness and implementation order

In this matrix, module names on the right identify responsibilities or
existing anchors. They do not prescribe a new package or deployment.
An adapter is listed where a provider seam exists; internal operations need
no artificial adapter. This traces meaning to implementation and evidence.

| Context and concept                                    | Contract and invariant                                                                                  | Operation, seam and provider                                                                     | C4 component and module boundary                                                                         | Task and qualification                                                                   |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Layout, authored intent and approved geometry          | Feasible-set first, fixed measurement and D1. Required implication directions and preserved provenance. | Measure through existing adapter, compile via local domain operation and publish owned revision. | Application workflow, geometry and compiler; buildProblem and occupied extents feed neutral constructor. | #318/#164; exact source oracles for widths, OR and redundant groups.                     |
| Math, active group and scope                           | Restriction, A2 and M5; one denotation and atomic edits.                                                | Restrict prepares draft or child scope; no provider substitution.                                | Neutral constructor and scoped operations, application publication outside.                              | #318/#319; replay surviving groups and stale/cross-axis edit fixtures.                   |
| Math, affine view                                      | Reduction, exact lifting and M4; rank and coverage.                                                     | Internal reduce, applicable ABS or graph view builder.                                           | Dispatcher/capabilities; affine-state as derived capability.                                             | #322/#326; rank and exact differential reproduction, memory/laziness.                    |
| Math, membership/exclusion                             | Feasibility, logic/theory split and full scoped cover.                                                  | Execute.feasible; graph, simplex or lattice/search specialist.                                   | Scoped operation, logical branch search and specialist capabilities.                                     | #321/#322/#324/#325; both-axis corpus, original-row members and exclusion replay.        |
| Math, scores and representatives                       | Optimization, M2 and explicit objective stage; no claim without proof.                                  | Execute.optimize receives policy request; flow/simplex where applicable.                         | Mathematical operation and neutral score/proof rules; layout policy stays outside.                       | #320/#323; exact primal/dual evidence and preference parity.                             |
| Math, classification                                   | Fixedness uses nonempty scope plus constancy; grid-only implications remain scoped.                     | Execute.classify and optional implied-equality use; exact property provider.                     | Scoped dispatch and views, opt-in classification.                                                        | #322/#325; disconnected/two-witness and budget fixtures preserve incumbents.             |
| Math, proof and checked proposition                    | Verification, A1 and M3; independently bound trusted target.                                            | Verify entry with untrusted evidence and private receipt issuance.                               | Verifier depends on neutral semantics and rules; no producer imports.                                    | #325; hand-built valid, malformed and foreign-scope proofs with producer unavailable.    |
| Layout, preferred selection, compatibility and drawing | D2 and source/route publication boundary; no mathematical inference from refusal.                       | Local policy, output conversion and source checker; driven route adapter where needed.           | Layout workflow and geometry checks; existing preference and route stages migrate.                       | #319/#320/#164; approved hint and route rollback behaviors, candidate/revision identity. |
| Presentation, resolved map and frame                   | Published resolved geometry consumed independently of proof.                                            | Existing render and playback APIs; host DOM interaction adapter.                                 | Presentation model/render and DOM facade; no layout authority.                                           | #327; current SSR/browser fixture evidence and import traces.                            |
| Layout and math, bounded work                          | M1/M2, accepted execution profile and no-hint path.                                                     | Declared Execute and Verify context; admission is opt-in, provider adapters have outer limits.   | Lazy bridge, operation-local accounting, public facade composition.                                      | #162/#326/#327; interruption, cold/warm tests, resource and size gates.                  |

**Reconciliation.** A verifier is a C4 component with special trust
responsibility and no distinct mathematical vocabulary. The domain
compiler is a layout component even when its outputs use math types.
A capability never owns the ledger from which its view is derived. The
only component taking layout policy is the application workflow; neutral
criteria and checked predicates cross the boundary. This avoids a
diagram-driven shared owner even where components execute side by side.

## Architectural fitness functions

These are proposed qualification mechanisms, with independently established
expected failure. They do not change CI, existing thresholds or test suites.

| Invariant                                          | Detection mechanism                                                                                                       | Minimal violating fixture and failure                                                                                                     | Responsible work   |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Math does not depend on map vocabulary or adapters | Check static dependency graph including type edges, then compile standalone math fixtures.                                | A neutral operation type accepts `LayoutProblem`; dependency rule rejects the semantic edge even if erased at runtime.                    | #318/#322          |
| No circular dependency through composition         | Resolve transitive value imports and strongly connected components, plus explicit treatment of dynamic imports.           | A layout port barrel re-exports its concrete adapter, which imports that port. Detect cycle or prohibited back-edge.                      | #318/#320          |
| Independent verifier                               | Check transitive imports and invoke replay with producers unavailable against independent exact fixtures.                 | A proof module imports a shared barrel that re-exports the producing classifier; graph or isolated build rejects.                         | #325               |
| No-hint lazy loading and public entry fidelity     | Clean consumer build checks emitted chunks and runtime module trace, including standalone check and render.               | A check subpath starts an eager solver chunk through a re-export; no-hint trace gate fails even if never called.                          | #326/#327 and #334 |
| Package-size envelope                              | Existing subpath package checks and unchanged gzip budgets before rollout.                                                | Bundling simplex into a graph-only entry crosses existing size limit; fail package qualification.                                         | #326/#327          |
| Immutable publication and unique denotation        | Independent evaluator of constructor inputs and mutation, stale-CAS and rollback fixtures.                                | A copied mutable row remains aliased after publication; point membership changes without revision. Fail constructor/publication contract. | #318/#319          |
| Compiler correspondence                            | Compare expected source truth and exact rows in both directions as required, preserving aliases/units/provenance.         | Missing OR child produces empty model and vacuously passes model⇒source; exclusion test fails source⇒model.                               | #318/#164/#321     |
| Scoped evidence and admission                      | Replay foreign-scope and expired-premise fixtures; distinguish default and explicit seeded traces.                        | Valid old receipt from same occurrence spelling seeds a new default request. Reject admission and preserve exhaustion diagnostics.        | #162/#325          |
| Cross-axis rollback and budget                     | Compare checkpoint and independent rebuild; assert resource ledger monotonicity in a deterministic replay.                | Failed preference restores r but refunds 3 of 5 units. Check fails even though drawing would otherwise match.                             | #319/#320/#162     |
| Independent contract and drawing publication       | Independent mathematical oracle plus separately computed original and converted source/routing checks on fixed revisions. | Route for another candidate with same node IDs is attached to current exact member. Publication fixture rejects it.                       | #164/#320/#327     |

Future rule changes should be reviewed with current AGENTS.md and the
already-approved repository gates. A proof checker cannot use its solver
as the sole oracle.

## Implementation dependency DAG

Arrows mean prerequisite to the activity at the arrowhead. These nodes
are checkpoints within existing issues, not new issues or all-or-nothing
issue dependencies. Construction activities that share only foundations
can proceed independently. Enablement joins producer evidence, independent
verification, resource constraints and application compatibility.

```mermaid
flowchart TD
  R["#318 neutral types, source ledger and correspondence"]
  B["#162 budget contracts"]
  O["#164 independent exact and source oracles"]
  P["#325 internal proof vocabulary and independent rules"]
  T["#319 atomic edits and rollback"]
  S["#320 policy integration construction"]
  L["#321 Boolean scope and coverage construction"]
  A["#322 affine/mixed capability construction"]
  Q["#323 criterion, producer and independent bound checker"]
  G["#324 equality lattice capability construction"]
  N["#326 resource / representation qualification"]
  E["Claim-specific admission and production enablement"]
  F["#325 qualified public compatibility reporting"]
  Z["#327 full-path evidence and review"]
  R --> P
  R --> T
  R --> A
  R --> G
  T --> S
  T --> L
  B --> L
  A --> Q
  P --> Q
  O --> P
  R --> N
  B --> N
  P --> E
  O --> E
  B --> E
  S --> E
  L --> E
  A --> E
  Q --> E
  G --> E
  N --> E
  E --> F
  F --> Z
```

The admission node describes the full planned set of slices. For an
individual slice, take only the applicable incoming gates from
[migration](migration.md#production-admission-gates). For example difference-only
placement needs neither an L1 simplex certificate nor integer exclusion
support when it makes neither claim. Internal checker fixtures can be
built before corresponding producers exist. Later public reporting need
not precede #322 or #324 construction. This removes circularity between
proof vocabulary, checker tests, implementation and rollout. #152 and #309
evidence and earlier regressions remain inputs as listed in the migration
plan. #332–#334 are backlog, not architecture dependencies.
