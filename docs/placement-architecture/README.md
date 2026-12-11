# Exact placement architecture

> Since 11 Dec 2026 [ADR 0034](../adr/0034-one-placement-component.md) makes one
> placement state the target. This design is no longer the integration
> contract; it describes the authority that is being reduced to the
> explanation of a failed placement.

Phase B of [#318](https://github.com/metronforge/concept-map/issues/318)
and [#154](https://github.com/metronforge/concept-map/issues/154).
The [accepted mathematical specification](../exact-placement/README.md) at
`f8cf22c2ec4e21f229b5c75f52b200ce7bacf0f6` is the source of truth. The target was adopted in [ADR 0033](../adr/0033-authoritative-exact-placement.md).
Illustrative software shapes remain internal. The caller inventory marks current implementation.

- [Boundaries and vocabulary](boundaries.md)
- [Software ports](ports.md)
- [Data, scopes and lifetimes](data.md)
- [Trusted verification context and admission](verification.md)
- [Evidence, capabilities and execution](execution.md)
- [C4 views and interactions](views.md)
- [Current code and migration](migration.md)
- [Proposed amendment to ADR 0032](adr-0032-proposal.md)
- [Failure scenarios and traceability](review.md)
- [Strategic DDD and context map](contexts.md)
- [Ubiquitous language](language.md)
- [Tactical DDD and invariant ownership](ownership.md)
- [Cross-context lifecycle traces](lifecycle.md)
- [Cross-view correspondence, fitness rules and task DAG](alignment.md)
- [Responsive geometry ownership and claim validity](responsive-geometry.md)
- [Browser composition, imports and interactions](browser-views.md)
- [Architecture reconciliation and responsive fitness](reconciliation.md)
