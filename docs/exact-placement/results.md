# Verified claims and bounded execution

## Claims and scopes

A mathematical result carries a collection of established propositions with
independently verified evidence. A claim identifies its space, model and
geometry revision, branch and selection assumptions, output domain and
quantifier scope. An objective claim also identifies the criterion, policy
inputs and any earlier lexicographic levels conditioning that claim. A claim
about the source additionally depends on the source-to-model correspondence.
The evidence records its actual premises and verification context. An
identically worded assertion about a different scope is a different claim.

Examples of propositions about a set S and objective f are x ∈ S,
S = ∅, ∀x ∈ S, f(x) ≥ L, and
∃x ∈ S, f(x) ≤ U. An incumbent includes a member and its exact evaluated
score. A reported fixed value needs nonemptiness and a universal equality.
Existential upper bounds and universal upper bounds have different meanings.
A feasible incumbent and an applicable lower bound at its score imply
optimality for that objective. A universal lower bound alone can hold on an
empty set. An optimal point and a unique optimum are different propositions.

SAT, UNSAT and OPTIMAL may summarize established claims. UNKNOWN and its
reason describe an unfinished question for a specific invocation, including
budget exhaustion, cancellation or unsupported calculus. They assert no
mathematical negation. A checker rejection concerns the submitted evidence.
A result can contain a verified incumbent, certified lower and upper bounds,
a fixed observable, and UNKNOWN for optimality. Later invocations can resolve
that question while its original execution report remains true.

## Composition and information order

Combine established evidence for compatible claims, applying only checked
inference rules and scope transports. Compatibility means the propositions
can hold together under their declared interpretations. An accepted member
and accepted emptiness at the same scope would expose a verification,
correspondence or scope error. Keep evidence for diagnosis and withhold a
conclusive summary until the conflict is resolved. An empty branch and a
nonempty parent can coexist. Different incumbent scores can coexist.
Several valid lower bounds on the same objective and scope can be kept or
summarized by their maximum. On a known nonempty scope the proved lower
bound cannot exceed an existential upper bound for the same criterion.

For a fixed request and trusted premises, order finite claim collections by
the information they establish. A ≤ B if every claim in A is established in
B or follows from B using admissible checked rules. Mutual derivability
identifies equivalent information, giving a partial order on those classes.
Literal inclusion is a simpler sufficient comparison. This explains why
adding compatible verified evidence preserves earlier conclusions and why a
stronger bound can summarize a weaker one. It does not require computing
deductive closure, deciding semantic equivalence, comparing different
requests, or ordering execution diagnostics. Verified claims can stay in the
record with their original scopes even when a new query cannot reuse them.

## Determinism and reuse

Semantic correctness requires every returned claim to hold in its declared
scope. Available work and prior computation affect which claims are
established. Completed canonical selection, when defined and uniquely
attained, depends on the scoped set and declared semantic selection inputs.
A prior witness can serve as checked evidence or a search seed, but cannot
override the policy's criterion or break a canonical tie.

A reproducible bounded execution fixes the declarative input and its
operational presentation, capability and execution policy, declared initial
evidence and its traversal order or normalization, deterministic work
accounting and limits, including any deterministic storage or arithmetic
limits. The execution policy must determine all observable choices,
including arbitration of concurrent results. External interruption, such
as wall time, cancellation or fluctuating physical memory, can prevent this
guarantee. It remains possible to make sound partial claims.

Under these assumptions, incidental cache state must be observationally
irrelevant to the promised reproducible result. A compliant profile may
ignore incidental caches or require them to preserve decisions and logical
work charges, even when physical work is saved. For an evidence-seeded
execution, applicable previously verified evidence can be an explicit
initial input. The profile states the charge for admission and any
reverification, and accounts for fresh work once. A change to the seed is
a change to the execution input. A cold run with no work can leave SAT
undecided while a seeded run reports a previously verified witness.
Any adaptive reuse of undeclared history can be sound, but comes without
the equal-partial-results guarantee. Which reproducible profile should be the
application default is an author policy choice.

Admission of prior verification requires trusted evidence of the earlier
check, the applicable proposition and matching premises, model and domain,
or a checked transport. A cache lookup alone verifies nothing. When
applicability or trust cannot be established, recheck under budget or leave
the claim unresolved. Search, checking, admission and child work share the
declared accounting context. Rollback never refunds consumed work. A proof
verified inside an invocation remains established after stronger work stops.
