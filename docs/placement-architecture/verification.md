# Trusted verification context

The verifier answers a proposition about the **expected problem** established
by a trusted caller. The caller resolves the intended model revision from
validated, owned model data and supplies its identified space, frame,
branch and selection predicates, original domain and expected proposition.
For optimization the context also binds the original objective, stage,
policy inputs and independently established earlier optimum levels.
For a leaf or a transported proof it binds the exact assumptions and map
relationship required by the parent operation. Untrusted submission data
cannot select any of these inputs. Comparing an evidence envelope to itself
would allow a correct proof of a different problem to pass.

```ts
type Expected<P extends Proposition = Proposition> = Readonly<{
  scope: Scope; // validated model, frame, predicates and original domain
  proposition: P; // includes original objective subject where applicable
}>;
type Verify = <P extends Proposition>(
  expected: Expected<P>,
  submission: unknown,
  context: Execution,
) => Verdict<P>;
```

The verifier resolves all row references against the expected revision and
scope, checks any asserted model, frame or objective binding against that
context, and independently evaluates the proposition with the submitted
evidence. References using the same numeric ID in a different revision or
namespace are foreign. A transported claim uses its own independently
specified source context and a checked transport into the expected context.
Evidence cannot supply an alternative trusted model, stage or correspondence
premise. For instance a verification request for nonemptiness of x=0 admits
witness 0 and rejects witness 1, even if witness 1 comes with a correct
certificate for x=1. A candidate's point or claimed bound may be proposed
as untrusted data. The orchestrator chooses the proposition template and
binds it to the original query, then the verifier checks the filled
proposition. That is different from allowing a supplier to change the query
or objective.

Trusted data is validated and owned before an invocation. The verifier may
trust small exact arithmetic and semantic primitives, the trusted caller's
request binding, and the constructor and receipt issuance boundary. It
cannot trust a producer's status, pivot, hash, TypeScript brand or apparent
immutability. Application-level source verification is separate. The
application independently binds original source revision, measurement,
candidate and desired source or drawing claim. Exact verification of a
compiled model does not by itself prove source correspondence or routing.

## Issuance and admission

One adequate in-process design is an opaque receipt whose real payload the
verifier retains in private, immutable storage keyed by issued handles.
The issuing verifier resolves handles before use. A correctly shaped
object, a copied receipt, a handle from an unknown issuer or a parsed
serialization provides no such runtime authority. Reestablish authority
by validating the expected application and mathematical inputs and replaying
the submitted evidence. Serialized proofs can carry references and bytes,
but any submitted expectation is only metadata for comparison. Unknown proof
formats stay undecided; invalid evidence is rejected. An independent attempt
can still prove the same proposition.

In request-only execution no prior receipt or proof enters implicitly.
Evidence-seeded execution declares its admission list, expected proposition
bindings and deterministic order. It charges trust resolution, premise and
scope checks, dependency comparison, proof replay or checked transport as
specified by the execution policy. If an issued receipt concerns the same
expected context and its dependencies remain applicable, reuse can avoid
replaying the original derivation. When applicability is uncertain, replay
or transport under budget, or leave that seed unadmitted. Admission changes
information available to this execution, with no change to mathematical
semantics or canonical selection. A failed seed neither disproves its claim
nor discards any separately established claims.
