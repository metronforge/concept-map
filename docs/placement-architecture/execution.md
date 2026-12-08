# Evidence, capabilities and execution

## Evidence and trusted boundary

An evidence node contains rule data and references to its premise
judgments. Proofs may share a finite acyclic graph. The
[verification context](verification.md) independently binds the expected
model, scope and conclusion. Dependencies record the actual premise and
scope bindings checked during replay, including frame, measurements,
origins, branch, selection, original domain and objective stage where used.
An opaque receipt can be used only after runtime issuance and applicability
are resolved. Serialized or constructed inputs are untrusted and replayed
against independently established expectations.

| Rule data                                        | Independent checker action                                                                                                                          |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Membership point and scope                       | Evaluate original rows and Boolean formula, branch, selection and output domain.                                                                    |
| Linear combination of occurrence IDs and weights | Resolve live scoped premises, require nonnegative inequality weights, sum exact original coefficients and constants.                                |
| Substitution with affine map and expressions     | Recompute pullback, including constants, domain and score.                                                                                          |
| Implication with rule and premises               | Check a supported logical step or case analysis. An OR alternative is conditional until discharged.                                                 |
| Inclusion with premises and direction            | Check the set relation and apply the correct membership or universal-claim direction.                                                               |
| Coverage with children and justification         | Prove parent inclusion in their union independently of solving the children.                                                                        |
| Affine lift and scope correspondence             | Check rank or stated map obligations, both inclusions for equivalence, and transport in the correct direction for a single claim.                   |
| Objective attainment                             | Recompute original-coordinate score, verify member and matching global lower bound. Check earlier lexicographic levels and tie evidence separately. |

The mathematical trusted computing base includes validated exact rational
arithmetic, dimensions, Boolean interpretation, domain predicates,
proof decoding and the implemented inference rules. A solver's pivots,
basis, cache flags and stopping logic are outside it. Integrality needs
its own rule and finite enumeration needs verified bounds and cover.
The application has a separate trust boundary for source semantics and
measurements. It checks correspondence directions or directly checks source
geometry using independent predicates. One may share exact conversion and
occupied-extent primitives while independently evaluating the claim.
A checked formula member establishes a drawing claim only with the needed
source correspondence and output, process and route checks.

On revision, reuse an artifact only after validating its dependencies
and separately proving any changed scope relation. Old universal bounds
descend along checked inclusion; old members transfer only in the safe
direction or after checking membership. Replaying a removed row still
requires replacement justification. Replay failure leaves the earlier
claim at its old scope. Inconclusive verification cannot be promoted to
a proof of the opposite proposition.

## Computational capability inventory

| Capability                 | Applicability and handoff                                                                                        | Obligations                                                                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ABS global factorization   | Mandatory exact equalities at rational base; supply p,N or an equivalent implicit map to all branches.           | Retain row weights and rank/coverage; no mandatory dense basis.                                                                                                        |
| Branch-local factorization | Entailed equalities in a child of the inherited model.                                                           | Compose lifts and domain pullbacks; no promotion to global equality.                                                                                                   |
| Implied equality discovery | Verified mutual bounds, exact classifications or another checked proof.                                          | Entailment in declared scope; no completeness requirement.                                                                                                             |
| Difference graph and flow  | Difference-only constraints with exact translation, origin and component structure.                              | Prove applicable equivalence or state approximation direction; check original-row solution, contradiction or objective. A cross-component OR can defeat factorization. |
| Rational simplex           | Conjunctive rational view with projected predicates and declared linear or supported L1 request.                 | Lift primal, dual or contradiction evidence, keep original objective scope. No global or grid optimum from one LP.                                                     |
| Logical search             | Positive Boolean model or exact transported view.                                                                | Generate branches lazily. Record assumptions and cover; local theory supplies no global conclusion without discharge.                                                  |
| Equality lattice           | Exact grid intersection of equality model; complete particular solution and integer kernel or checked exclusion. | Derive from original pulled-back lattice. Retain scope and completeness proof, reuse across unchanged equality dependencies.                                           |
| Bounded grid search        | Candidates in exact output-domain view, narrowed by qualified search limits.                                     | Check residual constraints and original membership. Finite misses yield undecided unless a complete cover or exclusion proof is checked.                               |

One invocation may factor global equalities, branch logically, use a graph
fast path on one leaf and simplex on another, then use a lattice view for
the requested domain. These capabilities receive only their respective
input views. The math dispatcher is operation-specific and lazy.
Candidate generation and verification are separate.
If optimization stops after checking a feasible point, return that point
and any checked bounds along with an unfinished optimization diagnostic.
If classification later stops, it does not remove those claims.

## Execution and work accounting

Use the [accepted profile decision](https://github.com/metronforge/concept-map/issues/318#issuecomment-7501147166).
Request-only is the default. Fix request presentation, capability policy,
scheduled order, arithmetic and memory limits and logical accounting.
Incidental cache cannot affect observable partial results. A conservative
initial profile ignores prior executions and uses deterministic local
scheduling; optional memoization is allowed only when this specified
behavior and accounting are preserved. Evidence-seeded execution is
explicit. Apply the independent expected context to each declared seed, with
deterministic traversal or normalization, and charge admission or replay
according to the profile. Seed evidence can change partial output but
cannot alter F or a completed unique semantic choice. #333 concerns
qualification of more aggressive reuse, with no dependency on its solution.

The execution context owns budget counters and an external cancellation
signal. The application can enforce an outer layout budget across route
and preference retries, handing each math invocation a deterministic
allocation. If an external adapter affects interruption, determinism is
conditional on the resulting declared requests and limits. Within an
invocation, reserve from the parent before child work and return unused
allowance, never spent units. Charge rule replay, Boolean nodes,
branch and retry visits, arithmetic operations with bit-growth constraints,
and logical storage accounting before allocations. Check cancellation at
bounded checkpoints in search and checking, including growth-heavy loops.
Physical OOM or wall-time interruption is an external failure, not a source
claim. The design specifies categories and invariants; actual charges and
limits belong to #162 evidence and qualification. With five units,
a rolled-back branch spending three leaves at most two for its sibling.
Checked claims collected before interruption remain available at their
scopes for permitted admission.
