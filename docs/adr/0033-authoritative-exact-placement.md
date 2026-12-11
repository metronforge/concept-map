# ADR 0033: authoritative exact placement and scoped evidence

Status: accepted target. The author accepted the design in
[#331](https://github.com/metronforge/concept-map/pull/331), merged at
`afb2b4f695b5449b5f4f8f291e6166f8e14184d6`. This record supersedes
[ADR 0032](0032-shared-exact-placement-state.md) as an integration contract.
Acceptance of this design does not mean that the implementation has landed.

Amended by [ADR 0034](0034-one-placement-component.md) (11 Dec 2026): ADR
0032 is the target again. This design leaves the placement path and survives
only as the explanation of a failed placement. Its implementation (measured
request, admission, ledger, scopes, receipts and budgets) was removed in
#367; a refusal is explained from the source rows in the placement state.

## Decision

One immutable logical source ledger per adopted model revision defines the
mandatory Boolean formula and its feasible set in an identified rational
space. Preserve active group structure, row occurrences and provenance,
including duplicates. Axis, component, logical-branch, affine and integer
representations are derived views. Restrictions, reduction, feasibility,
optimization, classification and verification are explicit scoped operations.
Source group publication is atomic. Rollback restores scope and revision
references, never consumed work.

The independent verifier binds the caller's trusted expected space, model
revision, scope, original domain and proposition before replaying submitted
evidence. Mathematical receipts and source/drawing checks answer separate
questions. Checked partial facts survive unfinished stronger operations.
Exact rational feasibility, exact output-grid membership and tolerant
drawing acceptance remain separate. Require coverage before promoting
branch-local evidence. Use applicable graph, affine, simplex and lattice
capabilities under the same mathematical semantics, with no universal
solver interface or required dense form.

Default execution is
[request-only reproducibility](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501147166)
under the declared deterministic policy and limits. Evidence-seeded
execution is explicit opt-in with trusted admission and accounted work.
Neither profile changes the mathematical set or a completed unique
canonical choice.

Concept Map layout owns source interpretation, approved measurement,
policy, compatibility and resolved drawing publication. The neutral
mathematical subsystem owns model and proposition semantics. Presentation
owns frames and displayed variants, with access to pure drawing checks and
refinement. The compiler translates mandatory intent and establishes source
correspondence. Math depends on neutral types, never engines, browser or
Concept Map vocabulary. The verifier's dependency closure excludes proof
producers. Element/host composition supplies adapters; built-in source
resolution dynamically loads the chosen engine. Existing pure DOM
refinement and callback-based narrow layout stay allowed. Playback and
resolved mounting must stay clear of eager solver and engine execution.

Freeze approved measured geometry before engine proposals per
[D1](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501468192).
Adopting different model-affecting measurements requires approved policy,
new revision, occupied extents, compilation, correspondence and independent
candidate/route/evidence revalidation. Preserve existing per-hint behavior
under [D2](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501469438).
Routing refusal is candidate-local. Approved preference rollback preserves
scoped checked claims and work charges.

Apply the five
[responsive transformation classes](../placement-architecture/responsive-geometry.md#transformation-classification):
presentation only, checked coordinate transport, local checked drawing
refinement, model-affecting measurement and new placement or route
compatibility. Existing hand coordinates and paths remain fixed during
local refinement. Display measurements are observations, not implicit
model revisions.

## Adoption and qualification

Use the accepted [mathematical contracts](https://github.com/metronforge/concept-map/blob/022bff7/docs/exact-placement/README.md)
and [architecture](https://github.com/metronforge/concept-map/blob/022bff7/docs/placement-architecture/README.md). The historical
audit and proposed-amendment text record the rationale at review time.
The [production admission gates](https://github.com/metronforge/concept-map/blob/022bff7/docs/placement-architecture/migration.md#production-admission-gates)
apply per slice. Require independent evidence before enablement, preserve
public behavior, no-hint lazy loading and package budgets, and retain
qualified specialist paths. Do not infer acceptance from a producer's
status or a design document. Separate internal proof qualification from
later author-approved public reporting.
