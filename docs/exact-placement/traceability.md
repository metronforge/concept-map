# Traceability

The [author interview](https://github.com/metronforge/concept-map/issues/318#issuecomment-7499988899)
is the source for the 21 decisions. Locators below identify the proposed
contract and worked checks. The review of the accepted record is in
[the correspondence appendix](correspondence.md#proposed-amendments-to-adr-0032).

## Decisions

| Decision                                  | Normative clause                                                                                                               | Worked checks         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| 1. Feasible set first                     | [Formulas and feasible set](ontology.md#formulas-and-feasible-set), [Restriction](ports.md#restriction)                        | X01, X05              |
| 2. Semantic identity and active ledger    | [Identity and ledger](ontology.md#identity-and-ledger)                                                                         | X04, X06, X24         |
| 3. History-independent representative     | [Glossary](ontology.md#glossary-of-operation-inputs-and-evidence), [Shared execution](ports.md#shared-execution-contract)      | X19, X26              |
| 4. Hard constraints and preferences       | [Identity and ledger](ontology.md#identity-and-ledger), [Scope](ontology.md#scope-and-output-domain)                           | X15                   |
| 5. Grid output domain                     | [Scope](ontology.md#scope-and-output-domain), [Feasibility](ports.md#feasibility)                                              | X12–14                |
| 6. Positive disjunction and lazy branches | [Scope](ontology.md#scope-and-output-domain)                                                                                   | X08, X10–11           |
| 7. Logic and linear theory                | [Feasibility](ports.md#feasibility), [Capabilities](ports.md#capability-composition)                                           | X10–11                |
| 8. Feasibility first                      | [Feasibility](ports.md#feasibility), [Classification](ports.md#classification)                                                 | X18, X22              |
| 9. Order-independent semantics            | [Identity and ledger](ontology.md#identity-and-ledger), [Restriction](ports.md#restriction)                                    | X04–06                |
| 10. Routing compatibility                 | [Policy, compatibility and invalidation](correspondence.md#policy-compatibility-and-invalidation)                              | X17                   |
| 11. Checked claims and scope              | [Feasibility](ports.md#feasibility), [Optimization](ports.md#optimization-or-selection), [Verification](ports.md#verification) | X11–12, X21–24        |
| 12. Global affine reduction               | [Reduction](ports.md#reduction-or-parametrization)                                                                             | X07–08, X13, X23      |
| 13. Implied equalities                    | [Reduction](ports.md#reduction-or-parametrization), [Classification](ports.md#classification)                                  | X08–09, X18           |
| 14. Completed canonical selection         | [Optimization](ports.md#optimization-or-selection)                                                                             | X19–21                |
| 15. Engine independence                   | [Policy, compatibility and invalidation](correspondence.md#policy-compatibility-and-invalidation)                              | X15, X25              |
| 16. Fixed measurements                    | [Space and snapshot](ontology.md#space-and-snapshot), [Compilation](correspondence.md#compilation-and-independent-checking)    | X16                   |
| 17. Domain-independent mathematics        | [Compilation](correspondence.md#compilation-and-independent-checking)                                                          | X16–17, X25           |
| 18. Minimal language                      | [Formulas and feasible set](ontology.md#formulas-and-feasible-set)                                                             | X01–03, X10, X20      |
| 19. External policy                       | [Optimization](ports.md#optimization-or-selection)                                                                             | X15, X19              |
| 20. Multiple representations              | [Reduction](ports.md#reduction-or-parametrization), [Capabilities](ports.md#capability-composition)                            | X07, X13–14, X23, X25 |
| 21. Operators and execution               | [Shared execution](ports.md#shared-execution-contract), [Verification](ports.md#verification)                                  | X05–06, X22–24, X26   |

## Ports

| Port                      | Contract                                                              | Evidence partitions    |
| ------------------------- | --------------------------------------------------------------------- | ---------------------- |
| Restriction               | [Signature, result and limits](ports.md#restriction)                  | X01, X04–06, X15       |
| Reduction                 | [Signature, result and limits](ports.md#reduction-or-parametrization) | X03, X07–09, X13, X23  |
| Feasibility               | [Signature, result and limits](ports.md#feasibility)                  | X01–03, X10–14, X25–26 |
| Optimization or selection | [Signature, result and limits](ports.md#optimization-or-selection)    | X15, X19–22            |
| Classification            | [Signature, result and limits](ports.md#classification)               | X09, X18               |
| Verification              | [Signature, result and limits](ports.md#verification)                 | X03, X11–12, X22–24    |

## Audit groups

Each ID locates a source and target-contract row in the
[source inventory](correspondence.md#source-inventory-at-c8b5dac).

| Group | Contract area                            | Worked checks    |
| ----- | ---------------------------------------- | ---------------- |
| A1    | Base model and derived views             | X04, X07–08      |
| A2    | Ledger replay                            | X05–06, X24      |
| A3    | Mandatory and preferred scopes           | X15              |
| A4    | Units and output domain                  | X12–14           |
| A5    | Branch cover                             | X10–11           |
| A6    | Reduction and independent classification | X07–09, X18, X22 |
| A7    | Application obligations                  | X17              |
| A8    | Selection and tie handling               | X19–22           |
| A9    | Proposal independence                    | X15, X25         |
| A10   | Measurement lifetime                     | X16              |
| A11   | Specialized representations              | X07, X14, X25    |
| A12   | Independent checked results              | X12, X22–24      |
| A13   | Bounded work                             | X14, X22, X26    |

## Adversarial review

| Claim challenged                                               | Check performed                                                                  | Qualification                                                                                  |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| The affine map is correct if its columns lie in the kernel.    | X07 removes a column and loses points. X13 applies the lift on the grid.         | Full kernel coverage and original-domain membership matter.                                    |
| A branch failure can be promoted to source failure.            | X10–11 check inclusive OR and compare local contradiction with a covering proof. | A parent exclusion requires coverage.                                                          |
| A successful rounded placement establishes exact grid SAT.     | X12 checks both divisibility and the tolerant inequality.                        | The verdicts have different propositions.                                                      |
| An attained rational score guarantees canonical selection.     | X19–21 separate tied, branch-local and unbounded criteria.                       | A declared tie rule needs attainment and uniqueness.                                           |
| A solver result suffices as an independent certificate.        | X23–24 replay a lifted proof and falsify its changed weight and premise list.    | Scope and arithmetic are independently checked.                                                |
| A change to engine behavior eliminated the architectural gaps. | Rechecked #314's retry and frame changes against A5 and A8.                      | More candidate scopes and translation behavior supply neither logical coverage nor optimality. |

Coverage is D=21/21, P=6/6, A=13/13, X=44 and U=0 blocking mathematical
questions in the proposed contract. Application decisions reserved for
later author review are listed in the correspondence appendix.

## Final review obligations

| Review item                           | Contract and interoperation                                                                                                                                              | Worked checks               |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| M1. Caching and deterministic budgets | [Execution profiles](results.md#determinism-and-reuse) and [Shared execution](ports.md#shared-execution-contract)                                                        | X19, X26, X31               |
| M2. Result composition                | [Claims and scopes](results.md#claims-and-scopes), [Information order](results.md#composition-and-information-order) and [Selection](ports.md#optimization-or-selection) | X22, X32–33, X42            |
| M3. Certificate composition           | [Rule catalogue](evidence.md#local-rule-catalogue) and [Linear lifting](evidence.md#lifting-linear-certificates)                                                         | X23–24, X34–36, X43         |
| M4. Original and derived domains      | [Transport and pullback](domains.md#transport-and-pullback) and [Shape of the pullback](domains.md#shape-of-the-equality-grid-pullback)                                  | X12–14, X30, X37–39, X43–44 |
| M5. Modification and invalidation     | [Source edits](revisions.md#source-edits-and-dependent-scopes) and [Claim transfer](revisions.md#which-claims-transfer)                                                  | X05–06, X28, X40–42, X44    |

The review tested the cross-contract implications in both directions.
Pointwise universal claims descend along proved inclusion, witnesses
require membership, and checked covers compose universal branch evidence.
An exact view needs both directions of correspondence. The bounded result
guarantee depends on the declared execution profile and evidence inputs.
The finite worked cases exercise these conditions and establish no claim
of completeness.
