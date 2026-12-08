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
  ledger: Ledger; // mandatory placements only
  formula: Formula;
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
  correspondence: CheckedClaim;
}>;
type ObjectiveLevel =
  | { readonly kind: "affine"; readonly a: Vec; readonly b: Rat }
  | { readonly kind: "l1"; readonly target: Vec; readonly weights: Vec };
type Objective = readonly ObjectiveLevel[]; // ordered stages
type Proposition =
  | { readonly kind: "member"; readonly point: Vec }
  | { readonly kind: "empty" }
  | {
      readonly kind: "bound";
      readonly subject: ObjectiveSubject;
      readonly lo: Rat;
    }
  | {
      readonly kind: "optimal";
      readonly subject: ObjectiveSubject;
      readonly point: Vec;
    }
  | {
      readonly kind: "property";
      readonly property: Property;
      readonly value: PropertyValue;
    };
type ProposedClaim = Readonly<{ scope: Scope; proposition: Proposition }>;
type CheckedClaim = Readonly<
  ProposedClaim & {
    evidence: Evidence;
    dependencies: Dependencies;
    [brand]: "checked";
  }
>;
type Verdict =
  | { readonly kind: "accepted"; readonly claim: CheckedClaim }
  | { readonly kind: "rejected"; readonly reason: string }
  | { readonly kind: "undecided"; readonly diagnostic: Diagnostic };
type Outcome = Readonly<{
  claims: readonly CheckedClaim[];
  diagnostics: readonly Diagnostic[];
  artifacts?: Readonly<{ revision?: Model; scope?: Scope; view?: View }>;
}>;
type Profile =
  | { readonly kind: "request-only" }
  | {
      readonly kind: "evidence-seeded";
      readonly seed: readonly CheckedClaim[];
    };
```

`Predicate` is a formula together with its scoped atom occurrences.
`PulledBackDomain` is original domain membership composed with the lift;
a proved lattice may implement it. A lattice basis at the original grid
boundary is full rank. `Property` names a supported observable and
property, including fixedness or variation. `ObjectiveSubject` identifies
the original objective and stage with the preceding optimum levels and
policy inputs. Evidence propositions for view equivalence, implication and
coverage are checked proof-rule claims in addition to the illustrative
application-facing propositions. `Restriction` tags source insertion,
branch or selection restriction, with the proposed group or predicate.
Arbitrary source withdrawal is a rebuild from remaining groups.
`Execution` carries the profile, budget and cancellation described in
[execution](execution.md). An incumbent is a checked member and
independently evaluated score for the tied objective subject. An exact
artifact is usable only after validation of its declared correspondence.
A concrete implementation may use distinct typed responses instead of the
illustrative optional artifact fields.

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

A published model owns its immutable ledger and exact formula. Scoped
trials hold references to that revision. An application checkpoint holds
references to prior model, selection and candidate scope state. Rollback
restores the references atomically across axes while keeping spent work.
Old evidence remains scoped to its originating model. Admission into a new
scope requires matching dependencies or checked transport. Geometry,
output grid, branch, preference or objective revisions can invalidate
different parts of one composite outcome. Reuse decisions are per claim
and per view, never a blanket restoration of cache entries.
