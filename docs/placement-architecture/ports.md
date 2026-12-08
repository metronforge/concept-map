# Software ports

A port is a boundary where a caller and provider have different
responsibilities. The application needs one lazy mathematical execution
boundary exposing three distinct operations. Restriction is a model
operation and reduction is usually an internal service. Verification is
separately callable, including in standalone contract tests. ABS, graph
solvers, simplex and lattice do not implement an interchangeable plug-in
API. The [illustrative data types](data.md) define their shared values.

```ts
type Facts = Readonly<{
  claims: readonly CheckedClaim[];
  diagnostics: readonly Diagnostic[];
}>;
type FeasibleResult = Facts & {
  readonly feasibility: "nonempty" | "empty" | "unfinished";
};
type OptimizeResult = Facts & {
  readonly objective: ObjectiveSubject;
  readonly completion:
    | "optimal"
    | "empty"
    | "unbounded-below"
    | "unattained-infimum"
    | "unfinished";
};
type ClassifyResult = Facts & {
  readonly observables: readonly ClassificationProgress[];
};

type Execute = Readonly<{
  feasible: (scope: Scope, context: Execution) => FeasibleResult;
  optimize: (
    scope: Scope,
    objective: Objective,
    context: Execution,
  ) => OptimizeResult;
  classify: (
    scope: Scope,
    properties: readonly Property[],
    context: Execution,
  ) => ClassifyResult;
}>;

type Restriction =
  | {
      readonly kind: "source";
      readonly base: Model;
      readonly group: ValidatedGroup;
    }
  | {
      readonly kind: "branch" | "selection";
      readonly base: Scope;
      readonly predicate: Predicate;
    };
type RestrictionResult =
  | {
      readonly kind: "prepared-source";
      readonly expectedBase: Id<"model">;
      readonly draft: Model;
    }
  | { readonly kind: "scoped"; readonly scope: Scope }
  | { readonly kind: "incomplete"; readonly diagnostic: Diagnostic };
type Restrict = (request: Restriction, context: Execution) => RestrictionResult;

type ReductionResult = Facts &
  (
    | { readonly reduction: "exact"; readonly view: View }
    | { readonly reduction: "empty" | "unfinished" }
  );
type Reduce = (
  scope: Scope,
  equations: readonly Premise[],
  context: Execution,
) => ReductionResult;
```

`ValidatedGroup` owns the group and the rows needed by its tree.
`ClassificationProgress` identifies the scoped property, an accepted
property claim or an unfinished state tied to a diagnostic. A separate
scope-emptiness claim handles classification of an empty set.
The grouping above is illustrative, with a separate
[Verify signature](verification.md#trusted-verification-context).
Summary tags require matching receipts. They cannot be accepted simply by
constructing an object of that shape. A `prepared-source` result is a
successful mathematical edit, independent of unfinished follow-up
feasibility. It does not publish anything. An exact reduction requires a
checked correspondence receipt for the returned view; an unchecked
candidate stays private to its producer. An unfinished reduction may still
report earlier accepted claims and the caller may retain an earlier
independently checked view in its original scope.

All entry points validate the request's space, revision, domain,
occurrences and objective or observable dimensions. Invalid input produces
a targeted diagnostic or explicit invalid-request error before probing
capabilities. Valid but unsupported work has an explicit diagnostic.
Checking consumes the same allocated budget as search or an explicitly
reserved child share. Cancellation leaves accepted claims intact. Combine
only compatible receipts using the mathematical information order:
stronger supported information can entail weaker claims, while diagnostics
describe unfinished work and neither contradict nor supersede checked claims.
Rejection of evidence and disproving a proposition are different outcomes.

## Mathematical operation correspondence

| Operation and source                                                  | Responsibility, caller/provider and input/output                                                                                                                                                                                                                           | Invariant, scope, evidence, limits and independent test                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Restriction](../exact-placement/ports.md#restriction)                | Revision editor or policy/search calls the mathematical pure restriction service with scope, predicate and destination (source group, branch, selection). Returns prepared revision or scoped value, or incomplete diagnostic; publication is a separate owner transition. | Preserve exact intersection, occurrences and atomic group semantics; source insertion starts from base. Check replacement views by two inclusions. On cancellation before publication keep prior reference. Enumerate finite rational witnesses around a cross-axis group, compare replay of surviving ledger after withdrawal, and verify consumed work is unchanged by rollback. |
| [Reduction](../exact-placement/ports.md#reduction-or-parametrization) | Math orchestrator calls affine or graph-derived view builder with scope and scoped equality premises. Returns checked view with lift or a scoped contradiction.                                                                                                            | Require equality entailment and full-kernel coverage where applicable, preserve residual Boolean formula and H pullback. Retain earlier valid view if later reduction fails. Test rank zero, redundant rows, non-square lifts, wrong domains and missing kernel columns using direct substitution and rank checks.                                                                 |
| [Feasibility](../exact-placement/ports.md#feasibility)                | Placement, preference policy or another math operation requests a scoped witness or exclusion. Execution chooses applicable capabilities.                                                                                                                                  | Independently check member in requested domain or prove exclusion of whole scope. Grid-only diagnosis uses rational SAT plus exact grid exclusion. Preserve local results when search or cover is unfinished. Test rational, grid, disjoint and overlapping branches against explicit witnesses and covering proofs.                                                               |
| [Optimization](../exact-placement/ports.md#optimization-or-selection) | Policy supplies a scoped neutral ordered objective; mathematical execution returns incumbents, bounds, optima or unfinished stages.                                                                                                                                        | Scores in original coordinates, lex stages constrained by previous checked levels. Check attainment and covering bounds, keep feasible incumbents under stronger failure. Test unequal branch scores, tie, unbounded objective, finite candidate scope and budget cut immediately after verified membership.                                                                       |
| [Classification](../exact-placement/ports.md#classification)          | Optional caller or reduction requests an identified property over a scope. Mathematical execution produces independent qualified property claims.                                                                                                                          | Fixedness requires member and universal equality; variation needs two members, and emptiness is separately proved. Grid-only equality cannot reduce rational F. Preserve per-observable results on exhaustion. Test two disconnected points, empty domain and rational variability with grid fixedness.                                                                            |
| [Verification](../exact-placement/ports.md#verification)              | Math execution and replay callers bind expected scope and proposition independently, then submit untrusted evidence to the separate checker. It yields accepted checked claim, rejected evidence or undecided verification.                                                | Derive from live premises and approved rules under budget. Never rerun producer as oracle. Compare exact sums and geometry-free membership, mutate row IDs/signs/coverage/lifts and stop verification mid-proof. Previously accepted members survive unrelated rejection.                                                                                                          |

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
