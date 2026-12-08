# Proposed amendment to ADR 0032

Status: historical design rationale. [ADR 0033](../adr/0033-authoritative-exact-placement.md) is the adopted target. The
[accepted ADR 0032](../adr/0032-shared-exact-placement-state.md) remains the
historical decision record. This proposal derives from the accepted
[mathematical baseline](../exact-placement/README.md).

## Proposed decision

One logical model per measured revision determines exact placement. Store
mandatory source occurrences in the active ledger, including redundancy.
Branch, selection, output domain and derived representations are explicit
scopes and views. Preserve specialist capabilities, independent proof replay
and current public compatibility. Make proof and result types agree with
the six mathematical contracts. The proposal applies inside layout and
creates no new public entry point.

| Existing decision                     | Proposed disposition                                                                                                                                                                                                                               |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. State authority                    | Replace per-axis/branch authority with one declarative revision and active ledger. Derived views are explicit and can be rebuilt.                                                                                                                  |
| 2, 3. Operations and parameters       | Retain separation and lifted source proofs. Add independent verification contract, inherited global equalities, branch-local and justified implied equalities, and partial result preservation.                                                    |
| 4, 10. Grid and rounding              | Replace round-only/conditional lattice policy with rational F, exact declared output intersection and separate drawing tolerance. Existing equality lattice supplies a qualified view.                                                             |
| 5. Engine choices and objective       | Retain engine as optional proposal and engine-near L1 as a policy possibility. Explicit OR coverage is required for global claims. Scope free-after-pins guarantee to its qualified lower-bound-only stage. Current retries are local and bounded. |
| 6, 7. Typed spaces and specialization | Retain exact typed units, graph and flow specialization, checked conversions and original-row proof checks.                                                                                                                                        |
| 8. Transactions                       | Retain stack rollback and rebuild for arbitrary withdrawal. Publish whole-group revision or scope updates; keep all consumed execution work.                                                                                                       |
| 9, 12. Algorithms and measurement     | Preserve rational simplex and measured kernel/dual choice as capabilities. Qualify on shared exact views and projected proof lifting. Drop standalone ownership after differential checks, with no mandated dense state or performance claim.      |
| 11. Public certificates               | Retain the author-reviewed timetable; require independent verification and explicit scope before public change.                                                                                                                                    |

Record the [accepted default execution profile](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501147166).
Default request-only execution is reproducible under declared deterministic
limits and operational assumptions. Evidence-seeded execution is opt-in with
trusted admission and accounting. Internal caching is conditional on the
declared execution contract. Scope validity and canonical selection are
unchanged by the profile.

Adoption requires author review of the model boundary and documented
compatibility choices. Implementation and removal of redundant paths
follow the [qualification sequence](migration.md#qualification-sequence).

## Accepted application boundaries

[D1](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501468192)
freezes approved geometry before engine proposal. A separately approved
sizing transition creates a new revision, recomputes occupied extents,
recompiles and establishes source correspondence, then revalidates the
dependent candidates, routes and evidence.

[D2](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501469438)
preserves approved hint-kind behavior. A route failure or timeout is
candidate-specific. Policy acceptance and drawing publication are separate
from both base and preferred-scope feasibility. An approved drop restores
the prior selection checkpoint, preserves checked claims at their original
scopes, and retains resource charges.

The authoritative formula is derived from the owned logical source ledger.
An independent checker binds expected revision, space, scope, domain and
proposition before reading evidence. Claim-specific admission precedes
production enablement, including for fallback candidates.

## Context and component alignment

Concept Map layout owns source meaning, approved measurement, policy and
drawing publication. Exact placement owns neutral model and proposition
semantics, with an independently callable verifier. Presentation consumes
resolved data and owns frames and playback. These are semantic boundaries
in one in-process library. The same logical ledger and application
publication checks enforce cross-axis group consistency. Routing state,
derived views and budget accounting stay outside that consistency boundary.

The [context map](contexts.md#context-map),
[implementation and fitness correspondence](alignment.md) and
[C4 views](views.md) clarify the allowed dependencies. Construction of a
producer does not qualify its claims. Admission requires independent
checking and scope, source, compatibility and resource evidence for its
production slice.

## Responsive display boundary

Existing browser playback can invoke shared pure refinement, presentation
and geometry checks, and select among supplied layout variants. This does
not publish an exact model or adopt browser metrics as placement constants.
When adoption changes model inputs, D1 requires a new measured revision
and source correspondence. Math evidence remains bound to its original
scope pending checked transport. A local drawing change requires applicable
geometry checks and preserves fixed hand placement and paths. On adoption,
update the dependency and pipeline descriptions using the
[reconciliation matrix](reconciliation.md#reconciliation-and-adoption-edits).
