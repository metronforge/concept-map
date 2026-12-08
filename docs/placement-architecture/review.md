# Failure scenarios and traceability

## Worked architectural failures

The following independent fixtures are proposed acceptance tests. They
describe observable behavior and evidence obligations, not a claim that
new paths already exist.

| ID  | Trigger and failed assumption                                                                                             | Required observable result                                                                                                                                            |
| --- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01 | A no-hint map calls the layout facade. A shared barrel imports simplex, lattice and checker eagerly.                      | Resolve through existing proposal and drawing paths; clean-consumer import trace excludes the exact runtime.                                                          |
| F02 | A route returns for width revision r after remeasurement created r′. Both happen to assign x=1.                           | Reject attaching the old route to r′; validate against the active layout revision.                                                                                    |
| F03 | Width 1 before engine, width 2 proposed, constraint x+w≤2. x=1 satisfies only the first.                                  | Freeze approved dimensions before proposal. Only a separately approved sizing policy may create and revalidate a new revision. No claim reuse by coordinate equality. |
| F04 | Annotation protrudes 1 unit beyond attachment edge. Centers satisfy compiled attachment-only rows.                        | Source check rejects overlap; compiler applies shared occupied extents within snapshot.                                                                               |
| F05 | Geometry is identical for an edge excluded from ranking and one included by the engine.                                   | Required free remains a capability/process claim; geometry alone cannot establish it.                                                                                 |
| F06 | x=0 pinned, proposal x=1 with a held-coordinate trial.                                                                    | Scoped trial can fail while exact source witness at 0 survives.                                                                                                       |
| F07 | x=1/128 on 1/64 grid, rounded x=0 passes a tolerant check.                                                                | Drawing tolerance, rational witness and exact-grid exclusion remain distinct.                                                                                         |
| F08 | Required x=0, accepted duplicate 2x=0, withdraw the first row.                                                            | Replay surviving row and reject invoking the removed ID as active proof premise.                                                                                      |
| F09 | Group adds x=1 and y=1; y=0 is mandatory.                                                                                 | Restore both axes on rejection, not just failing y; consumed budget remains charged.                                                                                  |
| F10 | x≥0 source and temporary x=0, then prepend mandatory x=1.                                                                 | Trial empties; new base point x=1 is valid. Recheck or transport each artifact.                                                                                       |
| F11 | Base x∈{0,1}, engine-authorized test adds x=2 to both branches.                                                           | Both empty child proofs plus no coverage imply no global exclusion.                                                                                                   |
| F12 | Branches x≤0 and x≥0 overlap at zero.                                                                                     | Logical cover accepts overlap and can promote a common universal bound. No exclusive-OR assumption.                                                                   |
| F13 | Original x=2t+1/2 and x∈Z; an adapter passes t=0 as a grid candidate.                                                     | Reject membership after pullback because x=1/2. Admit t=−1/4 for x=0 if other predicates hold.                                                                        |
| F14 | Kernel view of x+y=3 drops its one free parameter and proposes only (3,0).                                                | Witness may be valid; full-view claim rejected by rank/coverage.                                                                                                      |
| F15 | Difference-only x,y components followed by cross-component x+y=1.                                                         | Decline the old separable graph product; choose a valid capability or report unsupported.                                                                             |
| F16 | Claimed bound combines x≤0 and x≤1 with a negative inequality multiplier.                                                 | Independent verifier rejects even if producer claims optimum or contradiction.                                                                                        |
| F17 | Rational x=1/2 has SAT, integer equality lattice empty.                                                                   | Verify each claim with its own proof. Do not report rational contradiction.                                                                                           |
| F18 | Integer search tests x in {−1,0,1} for x≥5.                                                                               | Report bounded miss, no grid exclusion; x=5 supplies a counterexample.                                                                                                |
| F19 | Checked incumbent x=1 on [0,2], optimum search canceled.                                                                  | Return member and any checked bounds; optimality remains unresolved.                                                                                                  |
| F20 | Seeded proof for x=0 replayed at an edited revision where x=1.                                                            | Reject the stale claim or leave unverified under budget. Default profile has no incidental seed.                                                                      |
| F21 | Five units available. Trial spends three then rolls back.                                                                 | At most two remain. Reference rollback cannot refund spent counters.                                                                                                  |
| F22 | Proposed optional group selects 0 from {0,1}; only candidate 1 has a compatible route.                                    | Preserve feasible facts; workflow may restore selection under an approved policy. Route refusal remains candidate-specific.                                           |
| F23 | Minimize x first then y on {(0,2),(1,0)}.                                                                                 | Report y≥2 only in the first-level optimum scope x=0.                                                                                                                 |
| F24 | An objective proof verifier imports the producing algorithm to recompute its status. A tampered pivot and producer agree. | Independent verifier works with producer unavailable and rejects missing or invalid proof.                                                                            |
| F25 | Grid fixedness of x∈[0,1/2] at h=1 is passed to rational base reduction.                                                  | Reject premise as out of scope; x=1/2 is a rational counterexample.                                                                                                   |
| F26 | Candidate conversion x=9007199254740993 through binary64 rounds to another integer.                                       | An exact drawing claim requires checked round-trip or a fresh exact membership check at the converted point.                                                          |
| F27 | Source precedence read from prior candidate cache under same deterministic cap changes witness from 0 to 1.               | Request-only reproducibility fails; use declared ordering and ignore or logically replay cache effects.                                                               |
| F28 | Dense allocation of dimensions d×d before accounting, though no equalities constrain the map.                             | Resource guard checks dimensions and allocation before construction; implicit identity remains available.                                                             |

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
D1 and D2 settle the dimensions and route refusal rules. The affected
slices need implementation qualification and separate approval for any new policy. Performance, migration
parity, runtime import behavior, and compiled verifier isolation remain
qualification obligations for future code. The worked scenarios are
design checks, not measured runtime outcomes.

## Final correction scenarios

| ID  | Minimal falsification                                                                                      | Required observable result                                                                                                                 |
| --- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| F29 | Expected nonempty {0}; submission contains valid proof of nonempty {1} and its own model.                  | Bind expectation before decoding and reject witness 1 for the requested model.                                                             |
| F30 | Two imported revisions both call an occurrence r7/row1, with equations x=0 and x=1.                        | Resolve in the owned revision context, never treat matching labels as trusted premise identity.                                            |
| F31 | On {0,1}, submit an optimum at 1 for min −x to an expected query min x.                                    | Reject objective substitution. Also reject replay of a second-stage proof with missing earlier optimum levels.                             |
| F32 | Deserialize a copied checked receipt in a zero-work run.                                                   | Reject forged issuance or replay under an explicit seed budget; no trusted conclusion at zero replay work merely from serialized metadata. |
| F33 | Supply ledger x=0 and independent formula true to compilation.                                             | Constructor accepts only group tree authority; x=1 fails its denotation.                                                                   |
| F34 | An OR tree points twice to one occurrence ID and its row table also contains an orphan.                    | Reject invalid constructor input. Redundant rows with distinct occurrence IDs may be valid. An alternative requires scoped entailment.     |
| F35 | After publishing x=0, mutate caller-owned coefficient array into x=1.                                      | Published data stays unchanged; no writable aliases cross the construction boundary.                                                       |
| F36 | Prepared mandatory edit based on r arrives after r′ became active.                                         | Reject stale publication even if a trial witness was proved; keep the trial claim bound to its revision.                                   |
| F37 | Scope is empty, and the verifier proves all scores ≤0.                                                     | Universal upper bound is accepted and cannot be presented as an existential upper bound or incumbent.                                      |
| F38 | Optimize constant 0 on {0,1} and prove attainment at 0.                                                    | Optimality at 0 needs no tie proof, but uniqueness remains unproved.                                                                       |
| F39 | Restriction succeeds and yields an owned draft; feasibility reaches its cap.                               | Keep prepared revision and diagnostic separate. The prior published revision is still active.                                              |
| F40 | Classification proves x fixed, then y proof replay reaches a limit or rejects a proposed varying pair.     | Keep x claim and identify which work on y failed. No inference of fixedness from rejected variation evidence.                              |
| F41 | New bounded exact query is unfinished; legacy returns a tolerated rounded point outside the original grid. | An allowed candidate retry still requires original membership and publication checks. Exact scope diagnostic survives.                     |
| F42 | Same scoped grid query has a checked exclusion; legacy status says placed with a tolerant drawing.         | Preserve exclusion, withhold disputed exact publication. Preselected tolerant contract is a different scope.                               |
| F43 | Simplex claims contradiction, but checker lacks the proof dialect.                                         | No qualified exclusion. Keep compatible evidence, report unsupported verification, and qualify the checker before enabling that claim.     |
| F44 | Approved preference drops after route timeout while a late route for the old candidate arrives.            | Restore selection checkpoint, preserve trial claims and counters, and reject late attachment to a different active candidate.              |

## Cross-contract correction map

| Interaction                                             | Ownership, check and failure handling                                                                                                                                                                          |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ledger → formula → restriction                          | Constructor owns finite group trees and row occurrences, with a unique derived denotation. Editor returns a prepared revision; application guards publication against the expected prior revision. F33–36, F39 |
| Revision → view → replay                                | Math derives the view and verifier binds expected scope independently before replay. An old view or proof needs checked dependency transport after revision. F30, F35–36                                       |
| Compilation → math verification → source verification   | Application binds source and measured revision; math checks original formula, domain and scope; source verifier checks correspondence direction and drawing obligations. F03, F29, F42                         |
| Candidate → membership → numeric output                 | Producer proposes; verifier accepts exact membership; application checks conversion and publication independently. F26, F41                                                                                    |
| Feasibility → optimization and classification           | Checked receipts remain while unfinished objective stage or observable gets a targeted diagnostic. F37–40                                                                                                      |
| Preference → routing → rollback                         | Application owns per-hint policy and publication. Router refusal is candidate-specific. Rollback restores selection while retaining scoped claims and spent work. F44                                          |
| Reduction → branching → grid pullback                   | Derived views preserve original H, verify coverage and transport original claims. A leaf or grid-only proof cannot escape scope. F11–14, F43                                                                   |
| Verification → seed admission → deterministic execution | Trusted caller supplies expectation, verifier resolves issuance or replays. The accepted execution profile governs accounting. F29–32                                                                          |
| Applicability → fallback → diagnostics                  | Preselect one authority and require independent evidence for candidate retry. Checked exclusion and targeted unknown cannot be overwritten by legacy status. F41–43                                            |

A1 is addressed in [verification](verification.md), A2 in
[authoritative construction](data.md#authoritative-construction), A3 in
[software ports](ports.md), and A4 in
[production admission](migration.md#production-admission-gates).
D1 and D2 are recorded in the
[author decisions](migration.md#author-decisions). These corrections preserve
the principle, port, audit and M1–M5 mapping above.

## Phase C falsification cases

These cases target an ownership, translation, dependency or lifecycle
assumption in the combined architecture. The outcomes are design
obligations, pending implementation qualification.

| ID  | Minimal falsification                                                                                                                                    | Required result                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C01 | A free edge is drawn identically by two engines, but only one excluded it from ranking. A proposed math context classifies it from coordinates.          | Process verification stays with layout; equal geometry does not settle engine capability.                                                                    |
| C02 | Shared schema changes the serialized spelling of an edge hint. A verifier imports that spelling as a proof tag.                                          | Neutral exact proof calculus stays independent of authoring vocabulary and encoding.                                                                         |
| C03 | Two independently authored maps both use group name g. A copied model importer binds g from the other source to an equal-sized row.                      | Constructor and proof replay resolve source namespace and owned revision, not name or row count.                                                             |
| C04 | An edit changes x≥0 into x≥1 but measurement ID stays the same. A measurement cache key still matches the old ledger.                                    | Retain measurement, create new model revision, replay claims only at matching scopes or with checked transport.                                              |
| C05 | A basis pivot changes parameter coordinates while F stays fixed. The application discards active source revision because a solver reports changed state. | Computational state updates cannot create source revisions or invalidate unrelated source-bound claims.                                                      |
| C06 | The compiler drops the only satisfiable child of a source OR. The compiled model is empty, so its member-to-source test passes vacuously.                | Source exclusion requires source-to-model implication. Independent oracle rejects incomplete translation.                                                    |
| C07 | An authored group creates one x atom and one y atom. Two per-axis owners publish the x edit before y construction fails.                                 | One group edit and one guarded publication; no partial cross-axis authority.                                                                                 |
| C08 | A checkpoint stores model, trial choice and budget together. Copying it on rollback restores work spent checking a rejected preference.                  | Restore references only; consumed accounting and independently checked scoped facts survive.                                                                 |
| C09 | A synchronous proof issuance is modeled as a queued domain event. After a source edit the listener uses the current ledger to interpret the old receipt. | Use target-bound receipt as returned data; a late result cannot mutate active publication.                                                                   |
| C10 | A verifier source file imports only shared rules, but their barrel re-exports simplex.                                                                   | Transitive dependency audit and isolated replay detect the producer edge, even without a direct import.                                                      |
| C11 | Optional math declarations include a type-only import of Concept Map's LayoutProblem. Runtime bundling shows no extra chunk.                             | Reject semantic coupling at the type graph, even though runtime traces pass.                                                                                 |
| C12 | The host renders a received resolved map on a server; the renderer nevertheless calls a lazy layout entry to verify every frame.                         | Render the accepted data without loading math. Frame verification and drawing/source acceptance are different obligations.                                   |
| C13 | The host supplies ELK through the existing facade, but the C4 arrow is interpreted as permission for mathematical dispatch to import it.                 | Composition passes provider to the application adapter seam; compile-time and runtime views agree that math receives neutral data only.                      |
| C14 | A legacy candidate has the current node IDs but its coordinates refer to a rotated frame.                                                                | Match original scope and frame or check an explicit transform before accepting exact membership and routing.                                                 |
| C15 | One verified optimum receipt covers a tied objective level. A route computed for a different tied candidate is reused for publication.                   | Route identity must match the actual converted candidate and frozen geometry; equal score is irrelevant to route compatibility.                              |
| C16 | #322 construction is made dependent on complete #325 public reporting, while that reporting waits for #322 producer evidence.                            | Build internal proof contract and verifier fixtures first, construct producers independently on neutral contracts, then qualify claims and public reporting. |

See the [context map](contexts.md#context-map), [invariant ownership](ownership.md#invariant-ownership),
[lifecycle traces](lifecycle.md), and [implementation correspondence](alignment.md).
These cases preserve the earlier 21 principles, six operations, 13 audit
groups, M1–M5 and A1–A4. The accepted execution profile and D1/D2 are
unchanged. No new public policy decision arose from the alignment.

## Responsive C4 falsification cases

| ID  | Challenge                                                                                                               | Required result                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| R01 | A fallback font fits box A; its loaded replacement protrudes into neighbor B while all node coordinates stay fixed.     | Recheck current occupied geometry; if used by F, a new adopted measurement/model is needed. Old scope facts remain historical.             |
| R02 | Re-centering an arrow label after width change moves its painted halo onto another route.                               | Fixed routes do not make the new label variant checked; rerun relevant contact/clearance checks.                                           |
| R03 | Narrow request 30 em is superseded by 24 em. The older promise rejects after the new result.                            | Ignore stale completion and stale error. Current entry and player lifetime gate publication.                                               |
| R04 | Labels move to the panel, but an arrow still penetrates a node.                                                         | Label visibility change cannot certify unrelated hard geometry. Check the visible variant with the applicable contract.                    |
| R05 | SVG scales down but CSS minimum font size keeps text larger relative to viewBox units.                                  | Uniform screen scaling is insufficient evidence for a mathematical/drawing correspondence. Recheck relative extents and relevant contacts. |
| R06 | A point certified with measurement m is rendered using m′ at the same coordinates.                                      | Receipt still proves the old request. Recheck drawing against m′ and adopt/recompile before asserting the new model claim.                 |
| R07 | Font loads with unchanged width; existing entry cache still contains a narrow map from an earlier callback.             | Width match is not a measured-evidence match. Refit and validate relevant dependencies; no automatic proof reuse.                          |
| R08 | Element is registered and mounts resolved markup whose layout attribute says ELK.                                       | Resolved branch never takes built-in source loader; engine remains unloaded.                                                               |
| R09 | Allowed dom/refine path imports a pure helper that later re-exports exact execution.                                    | Transitive graph and consumer trace reject it; retain legitimate pure helper use.                                                          |
| R10 | Translate by half a tick while retaining numeric origin of the exact grid.                                              | Do not transport membership to the unshifted grid; carry the translated domain or reverify separately.                                     |
| R11 | Label refinement is offered a hand drawing with persistent obstruction. A proposed repair requests automatic placement. | Keep authored positions and paths. Use current fixed-geometry refinement/panel/diagnostic behavior without layout adoption.                |
| R12 | Live SVG briefly holds a probed narrow candidate that loses the decision to the wide candidate.                         | Restore selected drawing before applying the frame; a measurement probe cannot become a published layout result.                           |

See [transformation rules](responsive-geometry.md#transformation-classification),
[browser diagrams](browser-views.md) and [reconciliation and fitness](reconciliation.md).
C1 preserves scoped mathematical and drawing authority. C2 distinguishes
current imports, proposed component responsibilities and runtime calls.
C3 records adoption edits separately from accepted records.
