# Software ports

A port is a boundary where a caller and provider have different
responsibilities. The application needs one lazy mathematical execution
boundary. Its request is a closed union of explicit operations, not a
common plug-in API for graph, ABS, simplex and lattice. Restriction is a
model operation and reduction is usually an internal service. Exposing
reduction to the application buys nothing for ordinary layout. Verification
is separately callable, including in standalone contract tests. The
[illustrative types](data.md) specify the common values.

```ts
type Query =
  | { kind: "feasible"; scope: Scope }
  | { kind: "optimize"; scope: Scope; objective: Objective }
  | { kind: "classify"; scope: Scope; property: Property };

type Execute = (request: Query, context: Execution) => Outcome;
type Restrict = (request: Restriction, context: Execution) => Outcome;
type Reduce = (
  scope: Scope,
  equations: readonly Premise[],
  context: Execution,
) => Outcome;
type Verify = (
  claim: ProposedClaim,
  evidence: Evidence,
  context: Execution,
) => Verdict;
```

All declarations are internal examples. A scoped request validates space,
revision, row identifiers, domain and objective/observable dimensions before
execution. Failure to validate is invalid input. A valid but unsupported
capability, proof calculus or unfinished search yields an explicit
diagnostic. No operation asserts infeasibility merely because a request
failed. Functions pass one accounting context to children and verification.
Cancellation preserves already accepted claims at their original scopes.
An invalid request cannot publish a new validated revision. A verifier's
rejection applies to evidence; unsupported verification or exhaustion is
undecided. Evidence never enters the checked collection just because a
provider returned it.

## Mathematical operation correspondence

| Operation and source                                                  | Responsibility, caller/provider and input/output                                                                                                                                                                                    | Invariant, scope, evidence, limits and independent test                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Restriction](../exact-placement/ports.md#restriction)                | Revision editor or policy/search calls the mathematical pure restriction service with scope, predicate and destination (source group, branch, selection). Returns updated immutable base or scoped value, or incomplete diagnostic. | Preserve exact intersection, occurrences and atomic group semantics; source insertion starts from base. Check replacement views by two inclusions. On cancellation before publication keep prior reference. Enumerate finite rational witnesses around a cross-axis group, compare replay of surviving ledger after withdrawal, and verify consumed work is unchanged by rollback. |
| [Reduction](../exact-placement/ports.md#reduction-or-parametrization) | Math orchestrator calls affine or graph-derived view builder with scope and scoped equality premises. Returns checked view with lift or a scoped contradiction.                                                                     | Require equality entailment and full-kernel coverage where applicable, preserve residual Boolean formula and H pullback. Retain earlier valid view if later reduction fails. Test rank zero, redundant rows, non-square lifts, wrong domains and missing kernel columns using direct substitution and rank checks.                                                                 |
| [Feasibility](../exact-placement/ports.md#feasibility)                | Placement, preference policy or another math operation requests a scoped witness or exclusion. Execution chooses applicable capabilities.                                                                                           | Independently check member in requested domain or prove exclusion of whole scope. Grid-only diagnosis uses rational SAT plus exact grid exclusion. Preserve local results when search or cover is unfinished. Test rational, grid, disjoint and overlapping branches against explicit witnesses and covering proofs.                                                               |
| [Optimization](../exact-placement/ports.md#optimization-or-selection) | Policy supplies a scoped neutral ordered objective; mathematical execution returns incumbents, bounds, optima or unfinished stages.                                                                                                 | Scores in original coordinates, lex stages constrained by previous checked levels. Check attainment and covering bounds, keep feasible incumbents under stronger failure. Test unequal branch scores, tie, unbounded objective, finite candidate scope and budget cut immediately after verified membership.                                                                       |
| [Classification](../exact-placement/ports.md#classification)          | Optional caller or reduction requests an identified property over a scope. Mathematical execution produces independent qualified property claims.                                                                                   | Fixedness requires member and universal equality; variation needs two members, and emptiness is separately proved. Grid-only equality cannot reduce rational F. Preserve per-observable results on exhaustion. Test two disconnected points, empty domain and rational variability with grid fixedness.                                                                            |
| [Verification](../exact-placement/ports.md#verification)              | Math execution and replay callers submit original model/scope, proposition and evidence to a separate checker. It yields accepted checked claim, rejected evidence or undecided verification.                                       | Derive from live premises and approved rules under budget. Never rerun producer as oracle. Compare exact sums and geometry-free membership, mutate row IDs/signs/coverage/lifts and stop verification mid-proof. Previously accepted members survive unrelated rejection.                                                                                                          |

## Application port inventory

| Seam                                 | Direction and provider                                                      | Values and obligations                                                                                                                | Contract check                                                                                        |
| ------------------------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Public layout and check              | Driving, existing package facades into placement and diagnostic workflows   | Existing map shapes, options, resolved values and diagnostics. `check()` also accepts authored geometry and never repairs it.         | Public declaration and strict-check fixtures.                                                         |
| Measurement                          | Driven, current measurer adapters                                           | Font and width input to identified measurements. Application constructs the geometry snapshot using shared occupied extents.          | Fixed fixture metrics and a forced change of measured width.                                          |
| Domain compilation                   | Local application operation, used by placement                              | Source plus snapshot to base ledger, mathematical model and correspondence data. Route and process obligations classified separately. | Independent original hint predicates and exact comparisons in both directions.                        |
| Engine proposals                     | Driven, Dagre/ELK and legacy adapter seam                                   | Layout problem to optional proposal or capability/failure diagnostic. Results cannot become source facts.                             | Failing provider with a satisfiable direct math problem.                                              |
| Preference and representative policy | Local application operation                                                 | Explicit preference groups and source order, measurements and optional proposals to scoped trials and objective requests.             | Recheck rejected multi-row trial and compare accepted priority behavior.                              |
| Math execution                       | Driven from application, provided by math driving API                       | `Query` and execution profile to independently checked claims and diagnostics.                                                        | Standalone exact calls and substitute executor results with explicit provenance on application tests. |
| Output conversion                    | Local application operation                                                 | Exact point and snapshot to numeric geometry candidate with representability and scope checks. Tolerant checking is separate.         | Half-tick and unsafe-number counterexamples.                                                          |
| Source verification                  | Local independent application boundary                                      | Original source and measurements, candidate or scoped proof to a drawing, process or source-correspondence verdict.                   | Tamper with domain input even when compiled math proof remains valid.                                 |
| Routing                              | Driven where routing provider varies; current local router may implement it | Snapshot and placed geometry to compatible routes or scoped refusal.                                                                  | Keep a placement witness through an exhausted route attempt.                                          |
| Rendering integration                | Resolved geometry output consumed outside placement                         | Existing resolved map as a data transfer boundary.                                                                                    | Render and play an independent fixture with no solver imports.                                        |

Avoid interface indirection for pure, single-owner transformations.
Composition chooses engine, measurer and relevant math entry points through
existing or narrow internal seams. The application imports only neutral
types eagerly and loads the exact runtime where a request needs it.
