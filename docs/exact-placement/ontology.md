# Ontology

## Space and snapshot

Let I be a finite set of coordinate identities. The configuration space X is
Q^I, together with the meaning, reference frame and unit of each coordinate.
An enumeration gives notation Q^d, d = |I|. Equal vector lengths alone convey
no correspondence. The empty coordinate set gives the singleton {()}, with
one empty assignment. Input scalars are exact rationals. Each affine row uses
compatible units (coefficients can carry conversion factors). A conversion
must transform coordinates, constants, objectives and the output lattice
consistently. Clearing denominators with a positive multiplier preserves an
inequality. Floating measurements enter only through a declared adapter
conversion with recorded units and values.

Fix a geometry snapshot before compiling formulas. Attachment dimensions,
shape and occupied extents are measured parameters. Width, font or other
changes affecting measurement define a new geometry snapshot. A changed
snapshot can produce the same feasible set by coincidence.

## Formulas and feasible set

Use true, false, affine atoms a·x = b and a·x ≤ b with rational coefficients,
and finite AND and OR. Interpret constants as X and ∅, atoms by exact
evaluation, AND as intersection and OR as union. Empty AND is true. Empty OR
is false. Thus every denotation is the rational points of a finite union of
closed rational polyhedra. It can be empty, full, disconnected, unbounded or
lower-dimensional. A finite union can be reasoned about via conjunctive
regions without expanding it in storage. The language has no strict,
nonlinear or integer atoms.

One logical source model per placement request defines F = {x ∈ X : Φ(x)},
where Φ consists of all applicable mandatory placement facts from that
snapshot. An application may use several snapshots during a layout call,
each with its own model. Axis and component representations are derived views.

## Identity and ledger

Semantic identity is equality of sets in the same identified space. Mandatory
row reordering, positive scaling of inequalities and insertion of entailed
facts preserve that identity. Equality rows may also be scaled by a negative
nonzero scalar. Arbitrary semantic equivalence need not be decided.

Source identity binds the active group and row occurrences, their original
formula positions, coefficients/constants, units, strength, origin, tier or
axis when present, source references, and measurement snapshot. Keep even
redundant occurrences, each with stable identity within its source lifetime.
Rows in OR retain their roles as alternatives. The ledger can distinguish
authored and structural facts from preferred source entries, whose predicates
do not contribute to Φ. Engine assumptions and generated bounds belong to
derived scopes with their own provenance. Computational identity also
distinguishes derivation, representation, scope and execution inputs.
Equality of F alone cannot justify replaying a certificate with different row
identities.

## Scope and output domain

The request set S is F ∩ B ∩ C ∩ H. Here B is an explicit branch predicate,
C an explicit selection restriction, and H either X or the declared grid
(h Z)^I for positive rational h in the coordinate units. Unrestricted branch
and selection scopes use true. Keep all scope descriptors even if the sets
happen to coincide. G_h = F ∩ (h Z)^I is the base exact output set.
Transformed spaces use the [transported or pulled-back domain](domains.md). Off-grid
rational feasibility, exact-grid existence and acceptance by a tolerant
drawing checker have distinct propositions. A grid-only exclusion diagnosis
needs both rational SAT and grid UNSAT in the corresponding scope.

Splitting a scope on a mandatory OR covers its parent by union, with overlaps
allowed. A heuristic order, held coordinate or preferred predicate gives a
subset whose omission of points requires explicit accounting. Search may
introduce conjunction branches lazily. Logic establishes coverage, and
exact linear theory establishes local claims.

## Glossary of operation inputs and evidence

- **Representation** is exact for its declared set when the decoded points
  equal that set. An over-approximation may prove exclusion, and an
  under-approximation can supply checked witnesses. Each use must justify the
  corresponding implication.
- **Affine parameterization** is a particular solution p and an injective
  kernel map N giving x = p + Nt. The parameter set carries remaining
  predicates and pulls back any requested grid.
- **Objective** is a declared ordered criterion evaluated on original
  coordinates with explicit policy inputs. A proposal may supply a reference
  point. Previous drawings and solver history are excluded inputs.
- **Witness** is explicit evidence, such as coordinates and scope membership.
  A **certificate** is replayable evidence for a claim such as a contradiction
  or an objective bound. Both need independent verification.
- **Classification property** is a declared proposition of the scoped set,
  such as nonempty coordinate fixedness, with a defined truth condition.
- **Budget** is a compositional work context. It limits search, arithmetic,
  memory and verification and can carry cancellation. It leaves S unchanged.
- **Outcome** collects [independently established claims](results.md) and
  reports unresolved questions and execution diagnostics.
