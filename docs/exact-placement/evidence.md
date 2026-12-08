# Composing evidence

A checked derivation is finite and grounded in trusted declarative inputs
and independently checked premises. Each step identifies its conclusion and
premise scopes. Shared steps may be reused with their checked dependencies.
A cycle of claims that cite one another supplies no grounding. The rules
below describe implications between propositions. They neither select a
solver algorithm nor promise that every valid claim has a proof of a
supported form within the available budget.

## Local rule catalogue

| Rule                 | Validity conditions and conclusion                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Membership           | Independently evaluate the original formula, assumptions and domain at x to prove x ∈ S. Dependencies include exact conversions where the claim crosses a coordinate boundary.                                                                                                                                                                                                                                                                                                                       |
| Linear combination   | Within S, independently establish every input row used. Multiply inequalities in ≤ form by nonnegative rational coefficients, and equalities by signed rational coefficients, then sum exactly. Derive an equality using only equality premises or mutual bounds. Result 0 ≤ c with c < 0 proves S empty. A row appearing in an OR is usable only when separately entailed in S, for example by a branch predicate.                                                                                  |
| Substitution         | Under x=L(t), replace every occurrence by its exact expression, including constants, objectives and domain constraints. This establishes equivalence of evaluation at corresponding points, not coverage of all original points.                                                                                                                                                                                                                                                                     |
| Logical implication  | From separately verified P ⇒ Q and P at the same assignment and premises, infer Q. For a model-level entailment, the implication must hold on all of the declared set. AND introduction requires all conjuncts. OR introduction requires a witnessed alternative. An OR premise allows common conclusions by cases over all its alternatives, each keeping other assumptions in scope.                                                                                                               |
| Inclusion            | Given a checked S ⊆ T, any universal point predicate on T holds on S, including an objective bound when the objective is unchanged and defined there. Emptiness of T implies emptiness of S. An S witness lifts to T. The converse directions require separate proof.                                                                                                                                                                                                                                |
| Cover                | Given a checked S ⊆ ⋃ᵢ Tᵢ, the same universal point predicate verified on every Tᵢ holds on S. In particular, empty children imply empty S. Overlapping children are valid for these universal conclusions. Empty cover certifies S empty only if coverage itself is established. For a lower bound on a union, different child bounds can be weakened to their minimum over the nonempty covering family of bounds. An existential conclusion needs a checked member of S, for instance via Tᵢ ⊆ S. |
| Affine lift          | For parameter domain T and requested S, L(T) ⊆ S suffices to transport parameter witnesses. S ⊆ L(T) suffices to transport emptiness and universal point predicates checked after composition with L. Both inclusions are required to claim an exact representation. A reverse witness transport must provide or check a preimage. Injectivity is required for the kernel parameterization contract and for recovering a unique parameter, although coverage alone suffices for universal transport. |
| Objective attainment | Compose x ∈ S, exact score f(x)=v and ∀y∈S, f(y)≥v using the same objective and stage. This proves optimality. Uniqueness requires a further claim about the attaining set. A primary score bound cannot certify a later stage; restrict that stage to the proved earlier optimum levels.                                                                                                                                                                                                            |

Coverage can be established symbolically. For example when S entails
P₁ OR P₂, the scopes S ∩ P₁ and S ∩ P₂ cover S by propositional
reasoning. An omitted alternative needs an independent argument of
exclusion, coverage by retained alternatives, or sufficient bound for the
claim under consideration. Coverage must account for the original request
domain and all assumptions. A claim about an extra selection or engine
predicate stays local unless discharged by a checked rule.

## Lifting linear certificates

Suppose Ax=b has a checked full-kernel parameterization x=p+Nt. For an
inequality combination with original left side w and right side c, the
substituted combination is wNt ≤ c−wp. If it is contradictory, wN=0 and
c−wp<0. The full-kernel condition implies w is in the row span of A.
A supplied multiplier μ with μA=−w is checked against the original
equations. Since Ap=b, μb=−wp, and adding the original weighted rows gives
0 ≤ c+μb = c−wp < 0. Any equality premises used in the original combination
also require scoped entailment. If only a subset of kernel directions was
used, zero projected coefficients may be an artifact of the missing
directions. A direct original-row derivation or independent coverage proof
is then needed. After nested lifts, replay every premise and coefficient
at its stated scope.

Integrality requires additional checked rules. For instance from
a·z=b with integer coefficients and z ∈ Z^d, a nonzero gcd of the
coefficients must divide b. The all-zero coefficient case separately
reduces to the constant equation 0=b. Clearing denominators and the
integer variable domain must themselves be checked. Bounded enumeration
certifies exclusion only with valid bounds, complete coverage and a checked
reason for excluding each covered candidate. No integer proof is promoted to
a rational claim without an independent justification.
