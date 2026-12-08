# Mathematical operations

## Shared execution contract

Every operation declares its identified space, source snapshot, branch and
selection predicates, and output domain as applicable. The result binds
these inputs and the proposition claimed. Malformed or mismatched inputs
are invalid requests. Valid inputs without a supported representation,
capability or proof system produce UNKNOWN (unsupported), unless another
capability supplies a checked answer. Exhausted work, arithmetic or storage
limits and cancellation also have explicit UNKNOWN reasons. Preserve
separately checked results at their original scopes.

Budget is shared across child operations, retries and independent checking.
A child spends only its allocation from remaining work. Checkpoint rollback
never restores spent work. Exact arithmetic limits include coefficient growth.
Deterministic work claims assume identical declared inputs, capability and
execution policy, deterministic limits and no external interruption. Warm
state cannot change the returned result of such a request. Budget-limited
witnesses can differ across equivalent formula presentations. No timeout,
failed check or capability refusal proves anything about emptiness.

## Restriction

**Signature and preconditions.** Given a scoped model and a well-formed
predicate K in its identified space, return the model of S ∩ ⟦K⟧, recording
whether K is a mandatory source group, branch predicate or selection
restriction. A source operation is on the base model and gives a new source
revision, with declared dependencies replayed for any views. Branch and
selection operations leave the base source model and ledger intact.

**Result and obligations.** Preserve exactly the old points satisfying K
with original IDs and add the new group or assumption with provenance.
Restrictions commute semantically within a scope and cannot create points.
An exact symbolic conjunction suffices and says nothing about consistency.
Any replacement representation needs a two-way correspondence proof.
Commit a whole source group atomically. Rollback restores its prior ledger
and denotation. Arbitrary withdrawal is the model constructed from the
remaining groups, with affected derived proofs invalidated or rechecked.
A certificate using a removed fact requires new justification even if the
fact remains implied. Insertion and withdrawal are generally neither
mutual inverses on sets alone nor reversible from their reduced forms.

**Limits and failure.** An incomplete update may have checked derived facts
but cannot be exposed as a completed source change. Retain the previous
committed state on cancellation or invalid input. UNKNOWN on feasibility
after a completed restriction leaves that restriction in force.

## Reduction or parametrization

**Signature and preconditions.** Given a scoped model and a finite bundle E
of rational equalities, each known mandatory or proved implied throughout
that scope, return a lifted parameter model or checked emptiness. First
factor equalities mandatory on the rational base F across the whole formula.
A grid-only implication cannot be used for this base reduction. Branches
inherit this reduction and can compose local reductions. Implied equalities
can be added in the scope proved, with a replayable derivation. Discovering
every implied equality is optional.

**Result and obligations.** For E = {Ax = b}, if consistent, check Ap = b,
AN = 0, and rank N = number of columns = d − rank A. These conditions
give a bijection onto the solutions of E. Rewrite all residual predicates by
substitution, preserving their Boolean structure. Show that lifting maps
the residual parameter set onto exactly S. Pull back the domain as
p + Nt ∈ H. In particular a rational kernel map need not transport a
rectangular grid in t to the grid in x. An alternative integer-lattice
representation must prove coverage and soundness for all grid solutions of E
and still apply the inequalities. Compose affine maps, domain restrictions
and row explanations all the way back to original coordinates. A projection
that drops coordinates without a reconstructible lift has a separate scope.

**Limits and failure.** Inconsistent E plus checked entailment proves scoped
emptiness. Vacuous implication on an empty scope supplies no point or affine
dimension. An unproved implication cannot justify reducing the scope.
On exhaustion return an earlier checked exact representation if available,
with UNKNOWN for the unfinished request. An internal rank or substitution
failure prevents accepting that map.

## Feasibility

**Signature and preconditions.** Given a well-formed scoped model and a
declared domain H, determine whether S contains a point.

**Result and obligations.** SAT includes a witness x satisfying the original
formula, restrictions and domain on independent evaluation. UNSAT includes
a checked contradiction on all of S. Over Q, a conjunctive leaf can use
rational combinations of equalities and inequalities. For Ax = b, Mx ≤ q,
a contradiction has multipliers μ unrestricted and λ ≥ 0 with
μA + λM = 0 and μb + λq < 0. Over a grid, valid evidence can also use
checked integrality arguments. For example, after substituting x = hz and
clearing denominators, a divisibility obstruction in an integer combination
of equations can exclude all z. Bounded enumeration requires checked bounds,
complete coverage within them and a checked violation for every point.
Failure of a finite window search alone is UNKNOWN. The diagnostic
“grid-only exclusion” additionally requires checked rational SAT.

For disjunctions, demonstrate coverage of the parent by checked child
scopes. Inductively a covered parent with all children empty is empty.
Child sets used as a decomposition must be subsets of the parent. A
cover by supersets can still prove exclusion, but requires checking parent
membership before promoting a child witness. An empty
child with an extra engine assumption is only local. Coverage needs a
logical derivation from the original formula or other independently checked
set inclusions. Conflict replay verifies premise availability on each leaf.

**Limits and failure.** Return UNKNOWN with any separately checked child
conclusions on incomplete coverage, uncheckable exclusion or exhausted
search or checking. Checked existence survives subsequent failures.

## Optimization or selection

**Signature and preconditions.** Given S, explicit policy inputs and a
declared supported minimization criterion in original x, return an objective
claim and possibly a representative. Supported mathematical criteria are
rational affine expressions, nonnegative rational weighted L1 distances,
finite lexicographic lists of supported criteria, and ordered finite policy
stages with independently expressible comparisons. A finite policy may, for
example, try admitting a preferred predicate by a feasibility check. The
policy must state its order, subproblems and the evidence required for each
decision. This contract preserves existing approved preference semantics and
does not choose a new public tie or preference policy.

**Result and obligations.** Check membership, exact score and a lower bound
over the entire declared scope for OPTIMAL. For lexicographic minima, prove
each next bound on the set attaining the earlier optima, and show that the
reported point attains all of them. Finite candidate optimization covers
only the declared candidates unless a checked coverage or dominance proof
relates them to all of S. With disjunctions, certify a bound on every
covering region or prove an equivalent global bound. Lift objective
evaluations through any representation. Feasibility proof and objective
proof are independent. An empty scope needs an emptiness proof. A claim of
unbounded below needs a checked family of feasible points with scores
tending to −∞ in the stated domain. If a policy claims a finite unattained
infimum, it must prove the lower bound, arbitrary approximation and absence
of equality in the declared scope. This is a semantic obligation for a
supported policy claim. The port need not support a policy that creates
open level sets or offer a method to decide nonattainment.

For a nonempty rational scope, each affine or nonnegative weighted L1
stage with a finite infimum attains it. On each conjunctive region the L1
objective has a rational linear epigraph using auxiliary coordinates
u_i ≥ ±(x_i − q_i). Projection of a rational polyhedron onto the score
axis is a closed rational polyhedron. A finite union has the same attainment
property, and restricting to a level of an attained minimum uses an affine
equality or the L1 sublevel formula (a finite intersection of affine
inequalities). On the exact rational grid each such score lies in a fixed
rational multiple of Z up to a rational constant. A nonempty subset bounded
below therefore has a least attained score. These facts apply stage by
stage. They provide no guarantee for arbitrary policy functions or unrestricted
tie orders. For example increasing-coordinate order alone has no least
element on Q. A deterministic tie rule must be declared and either establish
an attained unique point or report the unresolved tie. An optional
mathematical example is minimizing a strictly positive weighted L1 distance
to a fixed rational reference, followed by successive original-coordinate
minima on its bounded minimizer set. The closed rational (or finite grid)
set then has one lexicographic minimum.

**Limits and failure.** Return checked feasible incumbents and certified
bounds separately if the stronger result is UNKNOWN. A policy rejection,
nonoptimal solution or tied optimum does not imply UNSAT. Under identical
semantic selection inputs (including any proposal, preferences, measurements,
domain and tie rule), a completed uniquely specified representative depends
only on S. Reproducible execution alone provides a weaker guarantee.

## Classification

**Signature and preconditions.** Given S and a supported property Q(S),
decide the specified proposition. For fixedness of an affine observable
v(x), use “S is nonempty and v is constant on S.” Distinguish the empty
case, and declare whether classification is for Q or the exact grid.

**Result and obligations.** Report the fixed value with a member and proof
of the same upper and lower bound throughout S, or show variation with
two valid witnesses of different values. Empty requires checked UNSAT.
A proof of an affine equality used for reduction must match the intended
scope, even if obtained via classification. A single point or failure to
find a second one is insufficient. If a coordinate is fixed on the grid it
need not be fixed over Q. Rank of explicit equalities alone need not
describe the affine hull after inequalities.

**Limits and failure.** On unsupported properties or resource exhaustion,
return UNKNOWN for the unfinished proposition while retaining any checked
witness, bound or separately classified coordinate.

## Verification

**Signature and preconditions.** Given the declared model, scope, claim and
candidate evidence in a supported proof calculus, independently accept,
reject or return UNKNOWN. Request identity, active rows and assumptions
must be established from trusted inputs. The checker needs only the
declarative inputs, exact arithmetic and explicit proof rules.

**Result and obligations.** Accept only if evidence establishes the stated
claim, including domain, coverage, objective and scope. Replay row
combinations against original occurrences with exact coefficients and
correct inequality signs. For example, when a sum of substituted rows has zero parameter coefficients,
its corresponding original left side lies in the row span of A because the columns of N
span the full kernel. The checker must verify the supplied cancellation
against the actual equality rows. Supply equality multipliers
to cancel that left side and check the resulting original right side.
Nonlinear integrality steps require their own rules. A bound can be checked
by a nonnegative combination of premise inequalities and signed equality
terms, or a proof of the equivalent bound for the declared objective on
the whole scope. Solver pivot routines, cache contents, search failure and
solver-assigned status cannot serve as evidence. A checker may share
exact arithmetic with the solver.

**Limits and failure.** Reject a detected mismatch, malformed or invalid
proof in a supported format. An invalid proof need not make the proposition
false. UNKNOWN distinguishes unsupported proof format or exhaustion before
a verdict. A checked result from an independent prior verification remains
available for the identical claim and scope.

## Capability composition

ABS supplies an affine equality map and row explanations. A graph solver
can implement appropriate difference-only restrictions or leaf feasibility
with checked graph-derived witnesses or proofs. A rational simplex can
supply feasible points, linear bounds and rational contradictions on a
conjunctive region. Logic handles covering unions and carries assumption
scope to theory leaves. Lattice operations can characterize equality-grid
points or certify their absence, leaving inequality search and proofs to a
grid-capable operation. Compose by shared semantics, explicit lifts and
checked evidence. No single capability is required to implement every port.
