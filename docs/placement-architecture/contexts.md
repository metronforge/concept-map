# Strategic DDD and context map

DDD describes meanings and their owners. Hexagonal architecture describes
the seams through which those owners interact. C4 describes the system and
its software components. A mathematical capability may be an internal
component without owning a bounded context or having a runtime of its own.

## Subdomains

Concept Map's differentiating work is authoring and presenting conceptual
relationships, including the semantics of hints and guided playback.
Layout makes those semantics visible. Source interpretation and presentation
are core to the product. Measurement, geometry, routing, preference
selection and drawing verification support faithful layout. Font metric
acquisition, generic graph proposals and exact arithmetic are replaceable
technical capabilities. This classification describes responsibility and
investment, with no consequence for module or package count.

Exact placement is an independent mathematical context used by the layout
subdomain. If it were modeled as part of the Concept Map vocabulary, its
operations might naturally accept a map, edge or engine rank, which would
obscure the difference between declared predicates and routing/process
semantics. The neutral contract permits direct use with rational predicates
and no geometry provider. It requires an explicit compiler and independent
source correspondence in exchange. Reuse here means an internally reusable
model and operation boundary, with no promise of a separate package,
public API or independently deployable solver.

## Bounded contexts

| Context                   | Meaning, authority and invariants                                                                                                                                                                                                         | Contracts, dependencies and exclusions                                                                                                                                                                                                                                                                                |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Concept Map layout        | Interprets source maps and hint semantics. Owns source provenance, approved measurement revisions, occupied extents, policy and publication of a compatible drawing. Mandatory intent remains independent of proposals and preferences.   | Consumes source/format values, measured metrics and candidate proposals; produces declarative requests and resolved geometry or application diagnostics. Uses neutral mathematics and driven ports. Does not own mathematical proof truth or DOM playback.                                                            |
| Exact placement           | Owns the meaning of the identified rational space, logical ledger, scope, output domain, operation and checked proposition. Its published model has one denotation per measured revision, independent of presentation and search history. | Consumes validated neutral values and explicit execution context. Provides scoped operations and independent verification. No source vocabulary, adapter knowledge, policy, routing or drawing publication. The verifier and search are separate components in this context because they share proposition semantics. |
| Presentation and playback | Owns frame derivation, styling/render integration and playback transitions of a resolved map. Resolved geometry is received, while frame state and UI lifecycle belong here.                                                              | Consumes resolved map and host inputs; emits frames and markup or browser updates. Uses existing schema/model/render/DOM boundaries. Can observe browser metrics and refine or select display variants. Cannot adopt model measurements or reinterpret mathematical and source claims.                                |

The authored file and format are a published input contract, not a new
placement bounded context. Host authoring tools have their own model
outside this design. Measurement, selection, routing and source checking
belong inside layout: they need consistent source meaning, while their
individual operations own distinct checks. Boolean search, grid operations,
and verification belong inside exact placement rather than each owning
independent source facts.

## Context map

Upstream describes who owns the meaning exchanged, not the direction a
function call or import must take. Engine and measurement relationships
are adapter seams, with these providers outside layout's authority even
when their code ships in the same process.

| Upstream → downstream                      | Exchange and translation owner                                                                                                                                                                                           | Compatibility, failures and proof boundary                                                                                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authoring host → Concept Map layout        | Published format and authored intent; existing format parser, reference checks and domain interpretation owned by layout/schema.                                                                                         | Parse and applicability failures remain input diagnostics. Structural validation alone cannot establish feasible placement.                                                                                                                   |
| Concept Map layout → exact placement       | Domain compiler is an anti-corruption layer. It translates mandatory facts, group occurrences and fixed exact constants into the neutral ledger. Optional guidance and process/route obligations follow their own seams. | Preserve original meaning, units, logical roles and provenance. Require the needed direction of source/model correspondence before claiming source membership or exclusion. Unsupported translation withholds claims for omitted obligations. |
| Exact placement → Concept Map layout       | Scoped claims and diagnostics through an internal neutral published language. Layout binds expected request, carries proof identity and translates outcomes to existing public behavior.                                 | Math controls proof meaning; layout owns compatibility. Checked members need conversion and source checks. Exhaustion or rejection is never translated to contradiction. No shared model or proof schema with the presentation context.       |
| Host metric provider → Concept Map layout  | Measurer adapter supplies metrics; layout owns approved conversion, extent calculation and measurement revision.                                                                                                         | Failure withholds a snapshot. Changed width or inputs require new measured identity and revalidation.                                                                                                                                         |
| Graph engine → Concept Map layout          | Proposal adapter isolates engine box, order, capability and failure terminology. Layout translates into proposed coordinates or optional ordering guidance.                                                              | D1 freezes the approved snapshot before the call. Incompatible engine dimensions can only lead to a separately approved sizing transition, never a change to F. No engine output proves a source fact.                                        |
| Concept Map layout → presentation/playback | Resolved map, the existing published data language; layout owns drawing acceptance, presentation owns frames.                                                                                                            | A resolved drawing includes the required source, numeric and compatibility checks. Diagnostics remain on the layout/check interface. Reading resolved geometry supplies no mathematical receipts.                                             |

The proposal and compiler adapters prevent downstream types from redefining
source meaning. The neutral published language is a typed in-process
contract and carries no service deployment requirement. No Open Host Service
or distributed choreography is needed. Existing format sharing remains at
the schema boundary; the mathematical model does not share a writable
kernel with layout. Exact arithmetic and proof primitives are internal
shared code within the mathematical context.

See [responsive geometry](responsive-geometry.md) for shared pure drawing
semantics, measurement adoption and display authority.
