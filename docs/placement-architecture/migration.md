# Current code and migration

The inspected baseline is
[f8cf22c2](https://github.com/metronforge/concept-map/commit/f8cf22c2ec4e21f229b5c75f52b200ce7bacf0f6).
The [mathematical source inventory](../exact-placement/correspondence.md)
provides audit history. The caller chains below were inspected in the
working tree. Classifications are proposed destinations.

## Caller and ownership inventory

| Current component and observed path                                                                                                                                                                                                                                                                                                                              | Classification and destination                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [layout](../../src/layout/layout.ts) → resolveExistingAtWidth → resolveSource → buildProblem → placeWithHints; optional finishSketch; final checkRequired and optional strict check. Existing resolved input goes directly to strict.                                                                                                                            | **Retain** public facade. Extract exact workflow from staged layout inside the application; preserve existing resolved-map and lazy paths.                                                                      |
| [LayoutProblem](../../src/layout/problem.ts), [buildProblem](../../src/layout/build-problem.ts), [graph](../../src/layout/graph.ts), [occupied-extent](../../src/layout/occupied-extent.ts) prepare measured domain problem and intent for placement.                                                                                                            | **Adapt** as application input and snapshot creator. Reuse occupied-extent primitives and compile the exact model once per applicable measured revision.                                                        |
| [place](../../src/layout/place.ts), [legacy](../../src/layout/legacy.ts), [Dagre](../../src/layout/dagre.ts), [ELK](../../src/layout/elk.ts) negotiate and validate proposal results.                                                                                                                                                                            | **Retain** provider seam. Adapt larger boxes and capability diagnostics at the application boundary.                                                                                                            |
| [placeWithHints](../../src/layout/place-with-hints.ts) filters composed facts for its first stage and lazy-loads relation, same-rank, sketch or free stages.                                                                                                                                                                                                     | **Consolidate** dispatch behind the application orchestrator; preserve lazy composition. Required placement facts enter the base once before exact solving.                                                     |
| [placeRelations](../../src/layout/place-relations.ts) converts boxes, calls selectRelations and retries via routeRelations; [selectRelations](../../src/layout/relation-selection.ts) calls placeStated for required then candidate prefixes.                                                                                                                    | **Extract** measurement conversion, policy and routing responsibilities; replace repeated source ownership with selection scopes and shared revision references.                                                |
| [placeSketch](../../src/layout/place-sketch.ts) calls routeSketch; [finishSketch](../../src/layout/finish-sketch.ts) calls selectSketch and checks undone preferences; [proposeJointSketch](../../src/layout/propose-joint-sketch.ts) calls jointSketchPlacement and checks its objective evidence.                                                              | **Consolidate** policy and routing in application. Keep valuable exact graph/flow operations and independent checks; retire the parallel authoritative joint model after parity.                                |
| [placeFree](../../src/layout/place-free.ts) uses excludeRankEdges and routeFree; [placeSameRank](../../src/layout/place-same-rank.ts) delegates alignment and route inspection.                                                                                                                                                                                  | **Adapt** process and route handling; compile sameRank placement facts with source meaning retained. Rank exclusion remains an application obligation.                                                          |
| [stated-model](../../src/layout/relations/stated-model.ts) builds per-axis required and conditional rows; [stated-rows](../../src/layout/relations/stated-rows.ts) supplies hint formulas and origin.                                                                                                                                                            | **Extract** domain formulas and source IDs into compiler; replace per-axis authority. Keep supported row specializations as math views.                                                                         |
| [stated-axis](../../src/layout/relations/stated-axis.ts) invokes placeMixed and settling; [stated-solve](../../src/layout/relations/stated-solve.ts) coordinates axis orders, [stated-branch](../../src/layout/relations/stated-branch.ts) isolates conditional support and [stated-frame](../../src/layout/relations/stated-frame.ts) shifts unpinned requests. | **Replace** source ownership and hidden cross-axis coupling. Preserve qualified retry/translation behavior as scoped candidate policy plus checked lift.                                                        |
| [affine-state](../../src/layout/relations/affine-state.ts) stores independent equality updates; [mixed-fixed](../../src/layout/relations/mixed-fixed.ts) builds its own affine view for fixedness.                                                                                                                                                               | **Adapt** affine-state into derived equality capability with source weights; consolidate duplicated affine building after scoped equivalence is checked.                                                        |
| [mixed-place](../../src/layout/relations/mixed-place.ts) tries projected feasibility, grid candidates and then [mixed-classify](../../src/layout/relations/mixed-classify.ts) seeds. Classifier also serves mixed-system and mixed-grid-system.                                                                                                                  | **Consolidate** placement orchestration into scoped operations. Keep classification opt-in, keep checked feasible witness path, and retire redundant seed fallback only after verified coverage of regressions. |
| [affine-simplex](../../src/layout/relations/affine-simplex.ts) builds a separate equality state and wraps [exact-simplex](../../src/layout/relations/exact-simplex.ts); no production caller of simplexMixed at this SHA.                                                                                                                                        | **Adapt** wrapper to consume the common affine view before enabling; retain simplex kernel with budget and evidence integration.                                                                                |
| [integer-lattice](../../src/layout/relations/integer-lattice.ts) called by [lattice-grid](../../src/layout/relations/lattice-grid.ts) and [grid-contradiction](../../src/layout/relations/grid-contradiction.ts).                                                                                                                                                | **Retain** lattice algorithm and original-row checks; adapt complete equality-grid view and dependency-aware reuse, replace duplicate builds.                                                                   |
| [solveRelations](../../src/layout/relations/solve.ts) used by alignment, lanes, sketch and difference paths; [min-cost-flow](../../src/layout/relations/min-cost-flow.ts) supports objective solving.                                                                                                                                                            | **Retain** specialized graph and flow capabilities as exact derived views. Verify scope and avoid loading general mixed solvers for applicable cases.                                                           |
| [stated-certificate](../../src/layout/relations/stated-certificate.ts), [check mixed contradiction](../../src/layout/relations/check-mixed-contradiction.ts), [check mixed member](../../src/layout/relations/check-mixed-feasible.ts), [check objective](../../src/layout/relations/check-objective.ts).                                                        | **Adapt** independent mathematical evidence replay. Extract source reconstruction in stated-certificate into the application verification boundary.                                                             |
| [checkResult and parse](../../src/layout/check.ts), [relation drawing checks](../../src/layout/stages/relation-check.ts), [hint checks](../../src/layout/stages/hints.ts), [public report](../../src/layout/stages/report.ts), [resolveMeasured](../../src/layout/resolve-measured.ts).                                                                          | **Retain** public drawing checks and resolution at application boundary; preserve differences among source, route, process and tolerant drawing reports.                                                        |

## Qualification sequence

| Issue                                                         | Prerequisites and reviewable state                                                                                                                                                  | Required evidence before enabling                                                                                                                                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#318](https://github.com/metronforge/concept-map/issues/318) | Author approval of design and ADR amendment. Introduce snapshot compiler and ledger replay as an isolated or shadow path, then put one qualified exact call path through its model. | Source and compiler correspondence in both required directions, redundancy and units, state creation/reuse inventory, no-hint import/size gates.                                                    |
| [#319](https://github.com/metronforge/concept-map/issues/319) | Shared revision owner. Add atomic groups/checkpoints and arbitrary withdrawal rebuild from surviving ledger.                                                                        | Nested rollback with cross-axis partial work, routing refusal and exceptions; differential rebuild and spent work parity.                                                                           |
| [#320](https://github.com/metronforge/concept-map/issues/320) | #318/#319, approved policy compatibility decisions. Move required placement first and preferred hint trials into one policy orchestration.                                          | Both-engine, natural/narrow mixed-hint and source-order corpus. Preserve dropped-hint semantics #219 and #155/#159 regressions.                                                                     |
| [#321](https://github.com/metronforge/concept-map/issues/321) | #318/#319 and #162 budget. Branch scopes shared across axes.                                                                                                                        | Explicit cover or scoped branch refusal, #275/#299/#310/#314, unequal extents, pins and alternate axes; check translation where applicable.                                                         |
| [#322](https://github.com/metronforge/concept-map/issues/322) | Shared affine views, #162, applicable independent proof rules #325. Integrate existing simplex from #308 and independent fixedness.                                                 | Exact differential tests and source proof lifting; retain #199. Keep graph paths. Show no redundant affine builds for unchanged scope.                                                              |
| [#323](https://github.com/metronforge/concept-map/issues/323) | #318/#322 integration boundary and exact objective description. Can qualify independently before any claim is enabled.                                                              | Recompute objective and primal/dual conditions against source, compare equal optima on equivalent certified graph cases, tamper with signs and wrong projections.                                   |
| [#324](https://github.com/metronforge/concept-map/issues/324) | #318/#319/#162; use #309 and #302.                                                                                                                                                  | Independent lattice completeness, equality/inequality-only edit and rollback, safe conversion, both-engine/width fixtures, build and bit-growth counts.                                             |
| [#325](https://github.com/metronforge/concept-map/issues/325) | #318/#321 and lattice integration for grid evidence. Design internal claim matrix early, qualify each as its producer lands.                                                        | Distinguish exact rational/grid/branch/UNKNOWN and public legacy outcomes, tampering, integer equalities and inequality-grid exclusion. Author approval before public certificate/status migration. |
| [#326](https://github.com/metronforge/concept-map/issues/326) | Shared owner and #162 instrumentation.                                                                                                                                              | Measure memory, rank, nonzeros, allocation and BigInt sizes on real and adversarial inputs. Retain implicit or graph views; introduce new sparse machinery only with evidence.                      |
| [#327](https://github.com/metronforge/concept-map/issues/327) | Integrations and independent qualification.                                                                                                                                         | Reproducible exact-SHA corpus, browser policy reconciliation, both engines and widths, budgets, package/lazy-load/visual quality guards and author review. No unmeasured performance claim.         |

Apply #152 research and approved insertion choice without duplicating it.
#162 supplies resource limits and cancellation before simplex enablement;
#164 supplies public independent semantic oracles, and #200 rank-checker
safety uses #296 evidence. Preserve the live #199, #219, #275, #299, #302
and #310 regressions. Keep #332 and #333 as independent mathematical
backlog. Verify the current status and exact head of each dependency
before using its evidence. Existing Chromium-only CI is temporary and
does not stand for the full browser matrix in epic qualification.

## Production admission gates

A slice is qualified for explicit source features, domain and required
claims, adapter combinations and width/measurement modes. Before routing
production through it, record exact reviewed SHA, input envelope,
authoritative revision path, qualified verifier rules, independent oracles,
public outputs and refusal behavior, deterministic resource envelope,
lazy-load and package evidence, and its approved fallback/rollback rule.
Test accepted and rejected input at the applicability boundary. Outside
that envelope retain the previously qualified route by pre-dispatch.
Migration cannot expand public behavior by default.

| Slice and applicability                              | Authority and independent evidence                                                                                                                                                                                                | Compatibility and retirement gates                                                                                                                                                                                                           |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Existing plain layout and authored/resolved checking | Existing application snapshot and public contract. No exact proof claim. Independent geometry and public diagnostics.                                                                                                             | Clean consumer traces must exclude unused exact runtime. Preserve strict/no-hint behavior and both-engine width fixtures. Retain this route; it has no exact replacement obligation.                                                         |
| Exact difference-only or separable components        | One compiled revision with proved difference correspondence, component independence, dimension/domain and source checks. Checked member or graph contradiction against original premises. Flow optimality needs its own verifier. | Keep specialist graph paths and original package/latency envelope; compare existing proposal and drawing behavior. Retire older duplicate graph authority only when caller inventory and source proof parity hold.                           |
| Mixed affine feasibility and opt-in classification   | Same compiled revision plus exact global view and lifted source-row evidence. Member, exclusion and property rules independently qualified before enabling each asserted claim.                                                   | #199, redundant/zero-nullity and fixedness corpus, #162 resource and lazy-load checks. Classification timeout preserves member. Retire projection/classification seed fallback only after equivalence and placement regressions are covered. |
| Boolean cross-axis placement and exact grid          | One model with explicit branch assumptions, symbolically checked cover and original-domain lifts; grid membership and supported integrality exclusion rules qualified separately.                                                 | #275/#299/#302/#310/#314, exact/tolerant distinctions, unpinned translation and resource boundaries. Retire implicit branch authority only when both engines and widths pass including interrupted search.                                   |
| Exact selection, preferred groups and routing        | Base authority unchanged; trial has separate scope, original objective and evidence. Verify score/bounds and attainment for any optimum, source geometry and candidate-specific route compatibility for publication.              | #219, #155/#159 and per-hint pending, dropped and rerouted behavior, nested rollback, deterministic retries and no-hint size. Remove former selection owner only after parity and policy-reviewed rollback cases.                            |
| Approved sizing or width transition                  | D1 requires new measured revision, occupied extents, compilation and fresh correspondence; replay dependent proofs and independently check new candidate and route.                                                               | Width/hint/drawing and late-result regression checks. Existing approved measured pass remains when a new sizing policy lacks approval or parity. Retire stale cross-width handoffs after tests prove rejection.                              |

Every exact slice uses the same constructor and binds source correspondence
to the expected geometry and revision. Required membership needs the
direction from mathematical model to source, source exclusion the opposite.
For each claim supported by an enabled slice, qualify the required proof
checker independently. Unsupported proof formats, unfinished replay and
unavailable verifiers withhold the claim even if the producer claims success.
A plain geometry path remains under its own original public contract.

## Fallback, disagreement and rollback

Choose one authority per invocation. In shadow mode the second path is
diagnostic and cannot arbitrate production. Within an enabled exact slice:

- If an operation is unfinished or unsupported, preserve verified partial
  claims and the targeted diagnostic. A legacy module may supply a
  **candidate** only where the migration plan admits it, under remaining
  work and the same source/model revision. Independently verify it at
  the original scope and required numeric and geometry boundaries.
  A legacy status is no substitute for proof. Retain the diagnostic for
  unfinished stronger work.
- If an exact exclusion is established, a tolerated legacy drawing cannot
  overturn it. Exact feasible points may also fail drawing checks.
  Preserve both scoped facts and withhold a drawing that fails a required
  publication check. A tolerant path continues only where independently
  qualified and preselected under existing behavior.
- If two paths disagree about a comparable conclusive proposition on the
  same revision and scope, recheck binding and correspondence, withhold
  disputed publication and record both derivations for diagnosis.
  Differences in scope or checked claim strength are reported as such.
- Routing failure is about a candidate. An approved retry can use a new
  checked candidate or restore the preference checkpoint under D2. Neither
  promotes route refusal to base exclusion. Late route results must match
  the active geometry and candidate.

Rollback of an enablement selects the previously qualified route for
future invocations. It cannot switch authority mid-request, reinterpret
existing claims or refund consumed work. Abort or report unresolved for
the affected invocation. Remove duplicated producers only after scoped
caller inventory, independent regression evidence, size and lazy-load
checks, and an approved rollback channel show the replacement is adequate.

## Acyclic implementation dependencies

The qualification sequence distinguishes contracts, proof checkers, proof
producers and permission to enable. Define #318 model and revision
validation and #325 internal proof/scope vocabulary first. Define #162
budget boundaries and #164 independent fixtures alongside those
foundations. Validate basic checker rules with hand-built or tampered
evidence before enabling a producer. No checker imports the capability
whose output it evaluates.

Build #319 transactions on the model constructor. Qualify #320 policy
orchestration and #321 branching with internal scoped contracts; they
need not wait for public proof format decisions. #322 can integrate
candidate generation on shared views behind shadow admission, then
enable claim-bearing feasibility/classification only after the corresponding
#325 rules and #162 constraints are verified. #323 qualifies objective
producer and checker together using independently constructed expected
claims and certificates. #324 can build the equality lattice before
production grid exclusion; enable exclusion after its independently
checked integrality and coverage rules. Complete #325 end-to-end reporting
for each qualified producer afterward, with public changes separately
reviewed. There is no prerequisite from future public reporting to basic
verifier foundations. #326 qualifies resource and representation claims,
and #327 assembles actual full-path evidence before epic completion.

## Author decisions

[D1, measurement authority](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501468192).
Freeze approved measured geometry before any engine proposal. Different
dimensions require separately approved application sizing, a new revision,
recomputed occupied extents, recompilation, established source
correspondence and revalidation of candidates, routes and evidence.
This specifies the boundary and grants no new sizing policy.

[D2, preference and routing](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501469438).
Preserve approved behavior for each hint kind. Base feasibility, scoped
preference feasibility, policy acceptance, routing compatibility and drawing
publication stay separate. Restore the previous selection when approved
policy drops a preference after refusal; evidence remains at its original
scope and work remains spent. No new preference or routing behavior is
authorized.

ADR adoption, production enablement and changes to public proof formats
or existing behavior remain subject to author review. The execution
profile and D1/D2 are settled. Qualification evidence is future work.
