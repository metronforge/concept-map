# Failure scenarios and traceability

## Worked architectural failures

The following independent fixtures are proposed acceptance tests. They
describe observable behavior and evidence obligations, not a claim that
new paths already exist.

| ID  | Trigger and failed assumption                                                                                             | Required observable result                                                                                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| F01 | A no-hint map calls the layout facade. A shared barrel imports simplex, lattice and checker eagerly.                      | Resolve through existing proposal and drawing paths; clean-consumer import trace excludes the exact runtime.                                |
| F02 | A route returns for width revision r after remeasurement created r′. Both happen to assign x=1.                           | Reject attaching the old route to r′; validate against the active layout revision.                                                          |
| F03 | Width 1 before engine, width 2 proposed, constraint x+w≤2. x=1 satisfies only the first.                                  | Keep approved pre-engine size or explicitly create and compile a new sizing revision after approval. No claim reuse by coordinate equality. |
| F04 | Annotation protrudes 1 unit beyond attachment edge. Centers satisfy compiled attachment-only rows.                        | Source check rejects overlap; compiler applies shared occupied extents within snapshot.                                                     |
| F05 | Geometry is identical for an edge excluded from ranking and one included by the engine.                                   | Required free remains a capability/process claim; geometry alone cannot establish it.                                                       |
| F06 | x=0 pinned, proposal x=1 with a held-coordinate trial.                                                                    | Scoped trial can fail while exact source witness at 0 survives.                                                                             |
| F07 | x=1/128 on 1/64 grid, rounded x=0 passes a tolerant check.                                                                | Drawing tolerance, rational witness and exact-grid exclusion remain distinct.                                                               |
| F08 | Required x=0, accepted duplicate 2x=0, withdraw the first row.                                                            | Replay surviving row and reject invoking the removed ID as active proof premise.                                                            |
| F09 | Group adds x=1 and y=1; y=0 is mandatory.                                                                                 | Restore both axes on rejection, not just failing y; consumed budget remains charged.                                                        |
| F10 | x≥0 source and temporary x=0, then prepend mandatory x=1.                                                                 | Trial empties; new base point x=1 is valid. Recheck or transport each artifact.                                                             |
| F11 | Base x∈{0,1}, engine-authorized test adds x=2 to both branches.                                                           | Both empty child proofs plus no coverage imply no global exclusion.                                                                         |
| F12 | Branches x≤0 and x≥0 overlap at zero.                                                                                     | Logical cover accepts overlap and can promote a common universal bound. No exclusive-OR assumption.                                         |
| F13 | Original x=2t+1/2 and x∈Z; an adapter passes t=0 as a grid candidate.                                                     | Reject membership after pullback because x=1/2. Admit t=−1/4 for x=0 if other predicates hold.                                              |
| F14 | Kernel view of x+y=3 drops its one free parameter and proposes only (3,0).                                                | Witness may be valid; full-view claim rejected by rank/coverage.                                                                            |
| F15 | Difference-only x,y components followed by cross-component x+y=1.                                                         | Decline the old separable graph product; choose a valid capability or report unsupported.                                                   |
| F16 | Claimed bound combines x≤0 and x≤1 with a negative inequality multiplier.                                                 | Independent verifier rejects even if producer claims optimum or contradiction.                                                              |
| F17 | Rational x=1/2 has SAT, integer equality lattice empty.                                                                   | Verify each claim with its own proof. Do not report rational contradiction.                                                                 |
| F18 | Integer search tests x in {−1,0,1} for x≥5.                                                                               | Report bounded miss, no grid exclusion; x=5 supplies a counterexample.                                                                      |
| F19 | Checked incumbent x=1 on [0,2], optimum search canceled.                                                                  | Return member and any checked bounds; optimality remains unresolved.                                                                        |
| F20 | Seeded proof for x=0 replayed at an edited revision where x=1.                                                            | Reject the stale claim or leave unverified under budget. Default profile has no incidental seed.                                            |
| F21 | Five units available. Trial spends three then rolls back.                                                                 | At most two remain. Reference rollback cannot refund spent counters.                                                                        |
| F22 | Proposed optional group selects 0 from {0,1}; only candidate 1 has a compatible route.                                    | Preserve feasible facts; workflow may restore selection under an approved policy. Route refusal remains candidate-specific.                 |
| F23 | Minimize x first then y on {(0,2),(1,0)}.                                                                                 | Report y≥2 only in the first-level optimum scope x=0.                                                                                       |
| F24 | An objective proof verifier imports the producing algorithm to recompute its status. A tampered pivot and producer agree. | Independent verifier works with producer unavailable and rejects missing or invalid proof.                                                  |
| F25 | Grid fixedness of x∈[0,1/2] at h=1 is passed to rational base reduction.                                                  | Reject premise as out of scope; x=1/2 is a rational counterexample.                                                                         |
| F26 | Candidate conversion x=9007199254740993 through binary64 rounds to another integer.                                       | An exact drawing claim requires checked round-trip or a fresh exact membership check at the converted point.                                |
| F27 | Source precedence read from prior candidate cache under same deterministic cap changes witness from 0 to 1.               | Request-only reproducibility fails; use declared ordering and ignore or logically replay cache effects.                                     |
| F28 | Dense allocation of dimensions d×d before accounting, though no equalities constrain the map.                             | Resource guard checks dimensions and allocation before construction; implicit identity remains available.                                   |

## Principles and ports

| Decision                        | Architectural preservation                                                                                                            | Failures           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 1. Feasible set first           | [Revision authority](boundaries.md#boundaries-and-vocabulary)                                                                         | F06, F10           |
| 2. Semantic identity and ledger | [Identity](data.md#identity-and-source-correspondence)                                                                                | F08                |
| 3. History independence         | [Execution accounting](execution.md#execution-and-work-accounting)                                                                    | F20, F27           |
| 4. Hard and preferred           | [Application ports](ports.md#application-port-inventory)                                                                              | F06, F22           |
| 5. Grid output domain           | [Conversion](data.md#numeric-conversion)                                                                                              | F07, F13, F26      |
| 6. Disjunctive source formula   | [Logic and cover](execution.md#computational-capability-inventory)                                                                    | F11, F12           |
| 7. Logic/theory separation      | [Branching interaction](views.md#global-reduction-branching-and-grid-exclusion)                                                       | F11, F15           |
| 8. Feasibility first            | [Capability composition](execution.md#computational-capability-inventory)                                                             | F19                |
| 9. Order-independent semantics  | [Identity](data.md#identity-and-source-correspondence)                                                                                | F08, F27           |
| 10. Routing compatibility       | [Route interaction](views.md#preferences-and-routing)                                                                                 | F02, F22           |
| 11. Checked outcomes            | [Proof replay](execution.md#evidence-and-trusted-boundary)                                                                            | F16–19, F24        |
| 12. Global affine reduction     | [Capabilities](execution.md#computational-capability-inventory)                                                                       | F14                |
| 13. Implied equalities          | [Operation correspondence](ports.md#mathematical-operation-correspondence)                                                            | F25                |
| 14. Canonical selection         | [Execution accounting](execution.md#execution-and-work-accounting) and [optimization](ports.md#mathematical-operation-correspondence) | F19, F23, F27      |
| 15. Engine independence         | [Application ports](ports.md#application-port-inventory)                                                                              | F03, F06           |
| 16. Fixed measurement           | [Revision lifetimes](data.md#revisions-and-lifetimes)                                                                                 | F02–04             |
| 17. Domain-independent core     | [Dependency view](views.md#component-and-dependency-view)                                                                             | F01, F05, F24      |
| 18. Minimal language            | [Data types](data.md#illustrative-data-types)                                                                                         | F11, F15           |
| 19. Replaceable policy          | [Application ports](ports.md#application-port-inventory)                                                                              | F22, F23           |
| 20. Multiple representations    | [Capabilities](execution.md#computational-capability-inventory)                                                                       | F14, F15, F28      |
| 21. Operators and scopes        | [Six operation contracts](ports.md#mathematical-operation-correspondence)                                                             | F09, F10, F20, F21 |

The port correspondence table gives six standalone contract-test strategies.
The application inventory identifies which seams need provider substitution and
which are local functions.

## Audit and strengthened contracts

| Audit | Current evidence and proposed boundary                                                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1    | [Staged and joint models](migration.md#caller-and-ownership-inventory) become views of one authority.                                                                   |
| A2    | Affine-state retains independent rows. [Ledger and revisions](data.md#identity-and-source-correspondence) keep redundant sources.                                       |
| A3    | Relation and sketch selection currently separate. [Application policy](ports.md#application-port-inventory) scopes preferences.                                         |
| A4    | Relation stage embeds grid conversions. [Numeric boundary](data.md#numeric-conversion) distinguishes source, exact result and tolerant drawing.                         |
| A5    | Stated axis/order retries stay conditional; [logic interaction](views.md#global-reduction-branching-and-grid-exclusion) requires coverage.                              |
| A6    | Mixed projection/classification and simplex wrapper construct separate views. [Capabilities](execution.md#computational-capability-inventory) inherit shared reduction. |
| A7    | Free/routing stages mix candidate concerns. [Routing and process boundary](boundaries.md#boundaries-and-vocabulary) separates evidence.                                 |
| A8    | Finite settle and proposal frame are policy mechanisms. [Deterministic execution](execution.md#execution-and-work-accounting) separates completion and canonicality.    |
| A9    | Engine required by current facade. [Direct invocation](boundaries.md#boundaries-and-vocabulary) solves exact model without it.                                          |
| A10   | Engine box dimensions and cross-width sketch candidates need explicit [revision compatibility](migration.md#author-decisions).                                          |
| A11   | Current graph and linear types are specialized. [Neutral data](data.md#illustrative-data-types) supports checked views.                                                 |
| A12   | Required checks and certificate availability differ. [Independent verifier](execution.md#evidence-and-trusted-boundary) and source checks form separate claims.         |
| A13   | Dense and unbounded-by-shared-context work remain risks; [accounting](execution.md#execution-and-work-accounting) checks allocation and retries.                        |

| Contract | Software consequence                                                           | Failures                |
| -------- | ------------------------------------------------------------------------------ | ----------------------- |
| M1       | [Declared profiles and accounting](execution.md#execution-and-work-accounting) | F20, F21, F27, F28      |
| M2       | [Independent claims and diagnostics](data.md#illustrative-data-types)          | F17, F19, F23           |
| M3       | [Proof-rule replay](execution.md#evidence-and-trusted-boundary)                | F11, F12, F14, F16, F24 |
| M4       | [Domain-aware views and conversion](data.md#numeric-conversion)                | F07, F13, F17, F26      |
| M5       | [Revision lifetimes](data.md#revisions-and-lifetimes)                          | F02, F03, F08–10, F20   |

No hidden contradiction was found in the scoped design after this review.
The author choices on dimensions and route refusal are conditional and
must be resolved before enabling affected paths. Performance, migration
parity, runtime import behavior, and compiled verifier isolation remain
qualification obligations for future code. The worked scenarios are
design checks, not measured runtime outcomes.
