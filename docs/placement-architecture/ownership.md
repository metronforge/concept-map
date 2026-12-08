# Tactical DDD and invariant ownership

## Identity and lifecycle

| Identity                             | Creation, validation and comparison                                                                                                                                                                  | Retention and invalidation                                                                                                                  |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Source map and revision              | Host supplies a map; layout validates format and assigns or resolves an owned source reference and revision. Authored labels are scoped to that source.                                              | Retain provenance for compilation and diagnostics. A source edit needs new revision even if mathematical meaning is equivalent.             |
| Measurement snapshot                 | Layout freezes approved frame, units and extents before proposal. Compare owned revisions and applicable input meanings.                                                                             | A width or measurement change invalidates dependent scope, conversion and candidate evidence until rechecked.                               |
| Mathematical model                   | Trusted constructor validates copied logical ledger and space; application publication binds matching source and geometry. Compare revision for replay, prove equality of sets separately if needed. | Views and receipts keep model references for historical scope; a new model invalidates implicit reuse.                                      |
| Group and occurrence                 | Compiler records original and mathematical identities; constructor checks uniqueness and exact leaf resolution. Compare within the owner's revision and namespace.                                   | Keep redundant active occurrences. Withdrawal or recompile removes applicability even if an equivalent row survives.                        |
| Derived view                         | Math creates from an owned scope and validates map/coverage. Compare its dependencies, transformation and original domain.                                                                           | Reuse only on justified scope transport; stale view remains historical or is discarded.                                                     |
| Execution invocation                 | Orchestrator allocates budget and binds declared policy, target and seed profile.                                                                                                                    | Keep diagnostics tied to invocation; counters never roll back. Completion or cancellation releases scratch state, not mathematical facts.   |
| Checked claim and receipt            | Verifier checks expected problem then issues receipt. Authority requires issuer resolution and dependency checks.                                                                                    | A claim persists at its scope; serialization, issuer loss or context changes require replay or checked transport.                           |
| Placement candidate and route result | Layout tags candidate with snapshot, scope and actual coordinates. Router binds route to that candidate; publication compares the active pair.                                                       | Late or foreign results cannot publish against a new candidate even if node IDs match. Historical feasible evidence is retained separately. |

## Smallest consistency boundaries

Stable source, group and occurrence identities have entity-like lifecycle.
They are owned values with explicit revision context. Mathematical sets are
semantic values; F does not become an entity because the ledger has a key.
Coordinates, rational rows, frozen measurements, formulas, scopes and
checked propositions are value objects.

Use an immutable validated ledger as the mathematical consistency
boundary. All axes of a source group and all its logical leaves travel in
one edit. Use a controlled application publication transition as the other
boundary: compare prior publication and atomically install the new model
reference and its source/measurement correspondence. This has the invariant
purpose of an aggregate root but needs no mutable aggregate class. Route,
trial checkpoints, views, receipts and budgets remain separate. Rollback
changes references, not resource counters, and arbitrary withdrawal builds
from surviving source groups. Neither operation grants stale receipts an
exception.

Use trusted constructors for ledger, scope, view correspondence and issued
evidence. Neutral mathematical services perform operations and rule replay
without mutable domain entities. Application services orchestrate
measurement, trial policy and drawing acceptance. A policy interprets
existing hint behavior and produces explicit choice/criterion values;
mathematical specifications are declarative predicates, not host callbacks.
Owned revision lookup needs no repository abstraction or persistence.
Ordinary synchronous interactions use arguments and results; asynchronous
adapter returns are tagged and checked, with no event bus requirement.

## Invariant ownership

| Contract and origin                                    | Owner and enforcing point                                                                                          | Independent check and failure                                                                                                          |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| A2 unique Boolean denotation and occurrence provenance | Math constructor validates at creation; application pairs correspondence at publication.                           | Evaluate exact group trees and mutation/alias fixtures. Reject ambiguous references or withhold publication on correspondence failure. |
| Atomic cross-axis edit and rollback, M5/D2             | Layout revision owner publishes or restores references; math restriction prepares an edit.                         | Rebuild from surviving groups; stale compare fails; rollback preserves spent work and historical claims.                               |
| D1 measured geometry and occupied extent               | Layout snapshot creator freezes before any proposal.                                                               | Compare width, annotations and approved measurements. Refuse adoption without a new qualified revision.                                |
| Mandatory versus preferred and branch applicability    | Layout compiler and policy classify intent; math scope constructor records restrictions without source edits.      | Re-evaluate source and Boolean premises independently; reject leakage or coverage gap.                                                 |
| M4 domain and lifted exact view                        | Math reduction constructs proof of the declared correspondence before operation completion.                        | Check original membership, units and coverage; keep any earlier valid view and diagnostic on failure.                                  |
| A1/M3 proof and trusted target                         | Verifier binds expected problem before checking and issuing.                                                       | Replay with wrong revision/objective/row and missing premise; reject or return targeted undecided.                                     |
| M1/M2 execution and partial evidence                   | Math operation and application retry budget enforce selected profile; merge only compatible receipts.              | Cold versus incidental-cache traces and killed replay; retain earlier members and track unfinished work.                               |
| Mathematical-to-source translation                     | Compiler owns mapping, source checker independently checks needed implication or member on publication.            | Hint truth fixtures and omitted process obligations. Withhold source claim when inference is unsupported.                              |
| D2/publication, tolerance and route                    | Layout checks converted candidate, approved policy and active candidate-specific routes before drawing acceptance. | Re-evaluate resolved geometry and route independently; report drawing refusal even if math is SAT.                                     |
| Frame lifecycle                                        | Presentation consumes resolved geometry and owns frame updates.                                                    | Render resolved fixture without solver imports; a bad frame does not authorize geometry or source edits.                               |
