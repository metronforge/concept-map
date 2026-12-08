# Data, scopes and lifetimes

Use immutable validated values and opaque revision references to identify
their contents inside one owner. Use plain readonly arrays at the boundary
and let internal representations share immutable structures where useful.
This permits replay and easy contract testing without mandating persistent
container libraries. Reserve mutability for invocation-local scratch
storage and accounting. Publication swaps a revision reference, never
mutates a previously published value.

## Illustrative data types

Brand declarations below stand for validated values. Brands and
`readonly` do not validate incoming data or prevent external aliases;
constructors establish invariants and capture owned immutable values before
publication. Mathematical IDs carry no Concept Map vocabulary.

```ts
declare const brand: unique symbol;
type Id<K extends string> = string & { readonly [brand]: K };
type Rat = Readonly<{ n: bigint; d: bigint }>; // reduced, d > 0
type Vec = readonly Rat[];
type Matrix = readonly Vec[];
type Coord = Readonly<{ id: Id<"coord">; unit: Id<"unit"> }>;
type Space = Readonly<{
  id: Id<"space">;
  frame: Id<"frame">;
  axes: readonly Coord[];
}>;
type Row = Readonly<{ a: Vec; b: Rat; relation: "eq" | "le" }>;
type Formula =
  | { readonly kind: "true" | "false" }
  | { readonly kind: "atom"; readonly occurrence: Id<"row"> }
  | { readonly kind: "and" | "or"; readonly children: readonly Formula[] };
type Ledger = Readonly<{
  groups: readonly Readonly<{ id: Id<"group">; formula: Formula }>[];
  rows: readonly Readonly<{ id: Id<"row">; row: Row; origin: Id<"origin"> }>[];
}>;
type Model = Readonly<{
  revision: Id<"model">;
  space: Space;
  geometry: Id<"measurement">;
  ledger: Ledger; // sole authority for the mandatory formula
}>;
type Domain =
  | { readonly kind: "rational" }
  | { readonly kind: "lattice"; readonly origin: Vec; readonly basis: Matrix };
type Scope = Readonly<{
  model: Model;
  branch: Predicate;
  selection: Predicate;
  domain: Domain;
}>;
type AffineMap = Readonly<{ from: Space; to: Space; p: Vec; n: Matrix }>;
type View = Readonly<{
  original: Scope;
  lift: AffineMap;
  residual: Predicate;
  domain: PulledBackDomain;
  correspondence: CheckedClaim<Extract<Proposition, { kind: "exact-view" }>>;
}>;
type ObjectiveLevel =
  | { readonly kind: "affine"; readonly a: Vec; readonly b: Rat }
  | { readonly kind: "l1"; readonly target: Vec; readonly weights: Vec };
type Objective = readonly ObjectiveLevel[]; // ordered stages
type Proposition =
  | { readonly kind: "member"; readonly point: Vec }
  | { readonly kind: "nonempty" | "empty" }
  | {
      readonly kind: "score";
      readonly subject: ObjectiveSubject;
      readonly point: Vec;
      readonly value: Rat;
    }
  | {
      readonly kind: "exists-at-most" | "all-at-least" | "all-at-most";
      readonly subject: ObjectiveSubject;
      readonly bound: Rat;
    }
  | {
      readonly kind: "optimal" | "unique-optimum";
      readonly subject: ObjectiveSubject;
      readonly point: Vec;
    }
  | { readonly kind: "unbounded-below"; readonly subject: ObjectiveSubject }
  | {
      readonly kind: "unattained-infimum";
      readonly subject: ObjectiveSubject;
      readonly value: Rat;
    }
  | {
      readonly kind: "fixed";
      readonly observable: Observable;
      readonly value: Rat;
    }
  | { readonly kind: "varies"; readonly observable: Observable }
  | { readonly kind: "exact-view"; readonly representation: ViewDescriptor };
type CheckedClaim<P extends Proposition = Proposition> = Readonly<{
  [brand]: P;
}>; // opaque, runtime issuance verified independently of the brand
type Diagnostic = Readonly<{
  work: WorkTarget;
  reason:
    | "invalid-request"
    | "unsupported"
    | "resource-exhausted"
    | "cancelled"
    | "undecided";
}>;
type Verdict<P extends Proposition> =
  | { readonly kind: "accepted"; readonly claim: CheckedClaim<P> }
  | { readonly kind: "rejected"; readonly invalidEvidence: EvidenceError }
  | { readonly kind: "undecided"; readonly diagnostic: Diagnostic };
type Profile =
  | { readonly kind: "request-only" }
  | { readonly kind: "evidence-seeded"; readonly seeds: readonly SeedInput[] };
```

`Predicate` is a formula together with its scoped atom occurrences.
`PulledBackDomain` is original membership composed with the lift. A proved
lattice may implement it. `ViewDescriptor` identifies the owned residual
model, lift and pulled-back domain without including a receipt for itself;
a returned `View` additionally carries its exact correspondence receipt.
`ObjectiveSubject` binds the objective, stage, preceding optimum levels
and relevant policy inputs. A `score` checks the exact evaluation of a
member. An incumbent consists of the member and its verified score.
`exists-at-most` asserts a feasible score at most its bound; a universal
bound can hold vacuously on an empty scope. Nonempty requires a witness
under the feasibility contract. Fixedness needs a member and a universal
equality, variation two distinct observable values at members.
Unboundedness and supported unattained infima require the corresponding
proof obligations in the mathematical specification. Unsupported objective
classes remain unsupported.
The rule calculus additionally checks internal premise judgments such as
inclusion, implication and coverage on the way to these conclusions.

`WorkTarget` identifies an invocation and the particular operation, scope
and unfinished proposition, objective stage, observable or proof admission
step as applicable. `EvidenceError` describes the rejected submission and
its expected target. A diagnostic or rejection asserts no negation.
`SeedInput` couples an explicitly declared expected target, established
by the caller independently of the seed payload, to an opaque receipt or
untrusted serialized proof. `Execution` carries profile, budget and
cancellation. Receipts resolve in the [trusted verifier](verification.md)
to the scoped proposition, evidence and dependencies. Structural types
illustrate caller contracts, not runtime trust.

## Authoritative construction

One trusted constructor validates and owns the complete ledger input, then
creates one revision. The denotation is the conjunction of the active
group trees, including true for no groups. Each group tree is finite,
acyclic, and preserves its AND/OR/constant structure. A requirement made
of alternatives is kept in one group tree, with source provenance for all
participating leaves. Each occurrence ID labels just one leaf in the
revision and resolves to exactly one dimensionally valid row. Require
unique group IDs and row IDs, reject missing and dangling references and
reject surplus rows. Repeated equal-content rows have distinct occurrence
IDs. A normalized DAG may share derived content only through a checked
mapping back to occurrence IDs and their contexts. An occurrence under
OR is available as a proof premise only after the current scope entails it.

Owned immutable trees, row data and model descriptors are the only source
of authority. Validate coordinates, keys, rationals and ownership before
publishing the revision, with a copy or immutable persistent values that
exclude every writable external alias. The conjunction and any caches are
derived from these values; no writable formula field or second submission
of a mandatory formula exists. Evaluation is unique by structural recursion:
each leaf resolves a unique row, each connective combines uniquely evaluated
children, and the active groups have one conjunction. Empty and contradictory
sets are valid denotations.

A source group insertion or withdrawal creates a validated speculative
revision from the complete replacement ledger. Arbitrary withdrawal
reconstructs from surviving groups. Internal checking can run on a draft
but its claims remain attached to that draft identity. Application
publication checks the expected base revision and commits one validated
revision reference plus matching source correspondence in one transition.
A stale draft cannot replace a newer publication. Branch and selection
restriction create scoped values and do not publish a source update.
A rollback restores local checkpoint references, with any publication
restore requiring an explicit owner transition. Existing claims keep their
original bindings, and resource charges remain spent.

## Identity and source correspondence

The application ledger retains stable group, source path, strength, original
units, geometry revision, axis and compiler provenance, including redundant
occurrences. It references mandatory mathematical occurrences through the
compiler correspondence. These are two sides of one source translation,
with the active source mapping owned by the same application revision.
A preferred hint has its original provenance but its trial atoms live in a
selection scope. Derived branch atoms have their own premise namespace.
Normalization may discard redundancy only in views. Neither a content hash
nor a revision ID certifies equality of feasible sets. Replaying across
different identities uses checked maps and active premises, not pointer
equality. A scope keeps its exact semantic descriptors even when physical
keys cache its lookup.

## Numeric conversion

Record whether a source scalar comes from approved exact tick encoding,
a semantic rational ratio, or the binary64 measurement followed by a
declared rounding policy. Ratios are preserved from their declared
numerator and denominator. Measure and freeze geometry before compilation.
Any conversion of measurements to mathematical constants is explicit and
revision-bound. Reject non-finite inputs, unsafe tick encodings and values
outside the current adapter contract. Converting a rational witness to
existing numeric geometry must demonstrate exact round-trip on every
coordinate for an exact claim. Otherwise a separately tagged quantized
candidate must be checked at the new point, or reported unsupported for
exact conversion. Drawing tolerance has its own verdict and cannot repair
mathematical membership. A new width, font measurement or approved sizing
input creates a new snapshot.

## Revisions and lifetimes

A published model owns its immutable ledger and derives its exact formula. Scoped
trials hold references to that revision. An application checkpoint holds
references to prior model, selection and candidate scope state. Rollback
restores the references atomically across axes while keeping spent work.
Old evidence remains scoped to its originating model. Admission into a new
scope requires matching dependencies or checked transport. Geometry,
output grid, branch, preference or objective revisions can invalidate
different parts of one composite outcome. Reuse decisions are per claim
and per view, never a blanket restoration of cache entries.
