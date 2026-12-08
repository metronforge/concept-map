# Concept Map boundary and source correspondence

## Compilation and independent checking

Concept Map owns measurement, hint semantics, structural geometry, selection
policy, routing and rendering. It calls mathematical operations with exact
declarative inputs and opaque provenance. Mathematics depends only on those
inputs. A source proof requires a separate correspondence check in addition
to a mathematical proof. With source placement predicate P and exact formula
Φ in the same snapshot, compilation must establish P ⇔ Φ for exact claims.
For partial correspondence, Φ ⇒ P suffices to lift a witness and P ⇒ Φ
suffices to lift an exclusion. Neither implication substitutes for the
other. Unsupported required obligations remain explicit instead of vanishing
from an apparently complete verdict.

The adapter supplies coordinate identities, origins, units, attachment
rectangles and occupied extents as defined in ADR 0031. For an axis-aligned
occupied box with fixed offsets l_i, r_i, b_i, t_i from (x_i,y_i), a
horizontal separation alternative can be written
x_i + r_i + g ≤ x_j + l_j with applicable gap g. The reverse inequality and
both vertical alternatives give a four-way OR where those are the domain's
separation rules. This example assumes face contact is allowed at the
specified gap. Actual pair applicability, gap, reachability of attached
elements and contact rules are established by domain semantics and checked
against shared occupied geometry. Route endpoints attach to attachment
geometry. The adapter must not infer occupied bounds from attachment bounds
alone or silently replace a shape rule by a bounding-box approximation with
a stronger exclusion claim.

Compiled mandatory facts refer to measured values fixed for the snapshot.
Record the conversion that made them exact. Existing public gap and center
encodings continue to be adapter constraints. Current relation measurement
uses ceiling to ticks, and the doubled-center representation avoids dividing
integer widths when compiling a center relation. Keep the approved meanings
of relations, align, between, equalSpacing, pins and sameRank. Quantization
produces a candidate, which must be checked separately for exact synthesis or
for the existing tolerant drawing contract. A checker for source geometry
and a checker for the compiled mathematical claim establish different facts.
Shared geometry definitions and conversion rules can be reused while
derivations and solver decisions are independently replayed.

## Policy, compatibility and invalidation

Dagre and ELK are optional proposal adapters at the mathematical boundary.
One may provide coordinates to a policy or suggest an order of exploration.
Failure, capability refusal and proposal-derived held coordinates do not
supply a source impossibility proof. Preferred hints may define separate
selection scopes. Preserve the approved application policy until the author
reviews a change.

For each x ∈ F let R(x) contain the compatible routes under the declared
routing contract. Drawings are D = {(x,r) : x ∈ F, r ∈ R(x)}. A grid drawing
adds x ∈ (h Z)^I and any separately declared obligations on r. A verified
R(x) = ∅ excludes routes only for that x. A router refusal without exhaustive
evidence can leave even that fiber undecided. Required free is a
rank-exclusion process or capability obligation. Side hints have route
endpoint meaning. Applicability and reporting of these obligations belong
to the application boundary.

Apply the [revision and evidence rules](revisions.md) to derived models.
A changed measured snapshot or source revision starts a new correspondence
check. A derived artifact records model and geometry revision, source
dependencies, transforms and applied assumptions. Changed branch, output
domain, objective, policy or proposal invalidates dependent results unless
their conclusion and evidence can be reestablished in the new scope.
A rational source proof independent of a changed proposal can remain
applicable. A frame shift must lift coordinates and apply to all coordinate
dependent data. A grid is preserved by shifts in (h Z)^I. Working in a
proposal-relative frame does not change the original space of claims.

## Source inventory at c8b5dac

The starting SHA is
[c8b5dac412848fbc23ca6ca48d6232298d24cf70](https://github.com/metronforge/concept-map/commit/c8b5dac412848fbc23ca6ca48d6232298d24cf70).
Relative to the [A1–A13 audit](https://github.com/metronforge/concept-map/issues/318#issuecomment-7500017905)
at f8e32a9, the layout source changes are in stated-axis, stated-branch,
stated-frame and stated-solve from #314. The following are static source
findings and proposed mathematical correspondence.

| Audit | Current source evidence                                                                                                                                                                                                                                                                                                                                                                                                                                | Gap and future correspondence                                                                                                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1    | [LayoutProblem](../../src/layout/problem.ts) holds domain data. [placeWithHints](../../src/layout/place-with-hints.ts), [axisModel](../../src/layout/relations/stated-model.ts) and [jointSketchPlacement](../../src/layout/relations/joint-placement.ts) compose distinct stage models.                                                                                                                                                               | One declarative base model with explicit lifts. Keep domain data at the compiler boundary and retire competing semantic ownership rather than local computations. [Identity and ledger](ontology.md#identity-and-ledger)                              |
| A2    | [AffineState](../../src/layout/relations/affine-state.ts) retains independent rows. [selectRelations](../../src/layout/relation-selection.ts) solves successive accepted prefixes.                                                                                                                                                                                                                                                                     | Preserve all active occurrences. Derive reusable reductions and check withdrawal against the remaining ledger. [Restriction](ports.md#restriction)                                                                                                    |
| A3    | [placeWithHints](../../src/layout/place-with-hints.ts) omits some mandatory hints from its first stage. [joint preferences](../../src/layout/relations/joint-preferences.ts) and [relation selection](../../src/layout/relation-selection.ts) admit preferred hints through different paths. [finishSketch](../../src/layout/finish-sketch.ts) can detect undone preferences.                                                                          | All mandatory placement facts contribute at the base scope. Keep tentative acceptance under selection and preserve the approved ordering. [Optimization](ports.md#optimization-or-selection)                                                          |
| A4    | [Gap schema](../../src/schema/hints.ts), [normalize](../../src/layout/relations/normalize.ts) and [addPins](../../src/layout/relations/stated-model.ts) embed grid assumptions, including rejection of off-grid leading edges. [relation-check](../../src/layout/stages/relation-check.ts) uses half-tick tolerance.                                                                                                                                   | Distinguish public inputs and conversion, rational feasibility, exact grid and tolerant geometry. [Scope](ontology.md#scope-and-output-domain)                                                                                                        |
| A5    | [addSeparations](../../src/layout/relations/stated-model.ts) selects an order from candidate geometry. [stated-solve](../../src/layout/relations/stated-solve.ts) tries both ordinary axis orders and can now try both source-derived axis orders for required placements. [stated-branch](../../src/layout/relations/stated-branch.ts) can preserve a checked source-axis point when a required engine branch reports a grid conflict.                | These retries still lack proof of coverage. Keep them as candidate exploration and preserve the Boolean separation obligation. A point from a source-axis subproblem still needs a full placement check. [Feasibility](ports.md#feasibility)          |
| A6    | [placeMixed](../../src/layout/relations/mixed-place.ts) tries rational projection, lattice/nearby grid points, then classification seeds as needed. [mixed-feasible](../../src/layout/relations/mixed-feasible.ts), [affine-simplex](../../src/layout/relations/affine-simplex.ts) and [mixed-fixed](../../src/layout/relations/mixed-fixed.ts) build separate representations. The simplex wrapper is outside this production path.                   | Keep early checked witnesses and reuse exact views when the scope admits it. Share the global affine reduction. [Reduction](ports.md#reduction-or-parametrization)                                                                                    |
| A7    | [placeRelations](../../src/layout/place-relations.ts) retries after routing refusal. [placeFree](../../src/layout/place-free.ts) coordinates rank exclusion, placement and routing. [checkHints](../../src/layout/stages/hints.ts) checks side endpoints and returns unknown holds for free.                                                                                                                                                           | Keep route and process evidence separate. A refusal does not exclude source placements. [Compatibility](#policy-compatibility-and-invalidation)                                                                                                       |
| A8    | [settle](../../src/layout/relations/stated-axis.ts) uses a finite offset schedule. [selectRelations](../../src/layout/relation-selection.ts) traverses preferred hints in source order. #314 adds [inEngineFrame](../../src/layout/relations/stated-frame.ts) for unpinned cases, using a grid origin from the proposal and preserving unchanged coordinates on lift.                                                                                  | A relative frame can preserve translation behavior without proving optimality or semantic canonicality. Keep policy and original-coordinate objective evidence explicit. [Optimization](ports.md#optimization-or-selection)                           |
| A9    | [layout](../../src/layout/layout.ts) requires an engine. [place](../../src/layout/place.ts) may return capability refusal or engine failure before other stages.                                                                                                                                                                                                                                                                                       | Retain the public adapter and allow direct mathematical requests without an engine. [Compatibility](#policy-compatibility-and-invalidation)                                                                                                           |
| A10   | [graph](../../src/layout/graph.ts) measures minima. [checkedResult](../../src/layout/check.ts) permits larger boxes, and [statedInput](../../src/layout/place-relations.ts) takes dimensions from the placed outcome. [resolveExistingAtWidth](../../src/layout/layout.ts) may retain earlier sketch input across width passes.                                                                                                                        | Freeze the measured extents for each model. Establish correspondence before transferring a candidate across measurements. The audit identifies a risk, without reproducing a mixed-width defect. [Compilation](#compilation-and-independent-checking) |
| A11   | [RelationSystem](../../src/layout/relations/types.ts) embeds geometry and difference relations. [LinearRelation](../../src/layout/relations/linear.ts) carries integer equality coefficients and [MixedGraph](../../src/layout/relations/mixed-rows.ts) adds difference bounds.                                                                                                                                                                        | Use exact specialized views with explicit correspondence to the rational Boolean model. [Capabilities](ports.md#capability-composition)                                                                                                               |
| A12   | [layout required checks](../../src/layout/layout.ts) reject holds:false. [stated errors](../../src/layout/stated-errors.ts) attach a certificate to contradiction. [checkStatedCertificate](../../src/layout/relations/stated-certificate.ts) reconstructs scoped source rows and checks their weighted contradiction. [exact simplex](../../src/layout/relations/exact-simplex.ts) returns a point and value without independent optimality evidence. | Keep the checker and distinguish public outcomes from mathematical verdicts. Grid diagnostics with paths and solver objective values are insufficient as independent proofs. [Verification](ports.md#verification)                                    |
| A13   | [Exact simplex](../../src/layout/relations/exact-simplex.ts) iteration has no shared work limit. [integerLattice](../../src/layout/relations/integer-lattice.ts) has no arithmetic-size budget. [emptyState](../../src/layout/relations/affine-state.ts) constructs a dense identity.                                                                                                                                                                  | Account for child work, arithmetic growth and storage explicitly. Allow sparse and implicit views. [Execution](ports.md#shared-execution-contract)                                                                                                    |

The [buildProblem](../../src/layout/build-problem.ts) boundary and
[statedRows](../../src/layout/relations/stated-rows.ts) formulas are useful
adapter foundations. Preserve the no-hint lazy path and specialized graph
capabilities. Alignment or eventual retirement of independent solver owners
is implementation work after design approval.

## Proposed amendments to ADR 0032

See [the accepted record](../adr/0032-shared-exact-placement-state.md).

- **Decision 1** changes authority from per-axis and per-branch state to one
  logical F and ledger per model. Derived views can be rebuilt with justified
  correspondence.
- **Decisions 2, 3 and 8** retain separate operations, parameter-space work
  and checkpoints. Define arbitrary withdrawal by replay, global before local
  reduction, and source-verifiable implied equality scope.
- **Decisions 4 and 10** distinguish exact Q feasibility, exact grid
  feasibility and checked tolerant rounding. The existing Hermite lattice
  supersedes conditional wording about adding an equality-lattice capability.
  Equality-grid feasibility alone gives no inequality-grid verdict.
- **Decision 5** keeps engine-near L1 as a policy option. Treat order retries
  as heuristic scopes. The free-after-pins reasoning applies only where free
  quantities have compatible lower bounds without additional coupled
  restrictions and pinned pairs are excluded from those separations.
  Require explicit cover for logical disjunctions.
- **Decisions 6, 7, 9 and 12** retain exact units, checked specialized graph
  paths, rational simplex as a method and measured representation choices.
  Refresh historical context for the existing lattice, simplex and fixedness
  machinery. No method defines the feasible set.
- **Decision 11** retains the reviewed public certificate timetable. Specify
  the source, branch, grid, selection and drawing scopes before any public
  status or format change.

Author review is required for adoption. Public canonical tie policy, any
change to approved preferences, any revised measurement conversion or
differing certificate/status format, and the concrete process witness for
free belong to subsequent design. The abstract contracts take these as
explicit inputs or capability obligations. They do not require choosing
them to state or check mathematical claims in Phase A.
