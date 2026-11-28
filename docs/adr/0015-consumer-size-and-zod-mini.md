# ADR 0015: consumer bundle budgets and a Zod Mini decision

Status: accepted — budgets and packaging as below; the classic Zod decision
was replaced by the Zod Mini amendment below (2026-11-28)

## Context and measurements

ADR 0009 measured the mixed entry with peer Zod external. That 9,936-byte result
is not the download cost of schema validation. Size Limit 14 automatically
externalizes every peer, even when the configuration has no `ignore` entry.
Override its Rolldown `external` setting to an empty list for all consumer cases.
An unused peer can then disappear through tree shaking, but is never omitted
merely because it is a peer.

Measured on base `2ce39e4`, Node 24, locked Zod 4.6.7, Size Limit 14/Rolldown,
minified gzip bytes (the tool subtracts its tiny wrapper overhead):

| Consumer imports                                                  | Before |  After | Limit (+10%, rounded up) |
| ----------------------------------------------------------------- | -----: | -----: | -----------------------: |
| MapPlayer, connectConcepts                                        | 34,332 |  7,711 |                    8,483 |
| renderSvg, renderPanelParts, renderConcepts, derive, initialState | 30,580 |  3,807 |                    4,188 |
| SourceMapSchema, ResolvedMapSchema                                | 26,943 | 26,943 |                   29,638 |
| layout, measureLabel (host supplies engine)                       | 29,654 | 29,654 |                   32,620 |
| complete root API                                                 | 35,599 | 35,599 |                   39,159 |

The first two scenarios consume already resolved maps and need no validation.
The latter three include the real Zod dependency. Engines are not imported by
these consumers; their comparison belongs to task item 4. CSS is an independent
host import, not included in JavaScript sizes.

## Packaging correction

Mark JavaScript modules side-effect-free while retaining `./css/*.css` in
`sideEffects`. Import Zod as `import * as z from "zod"` in schema modules. No
public entry point, schema behavior or engine selection changes. With the locked
Zod version, the namespace spelling produces no additional measured reduction;
the demonstrated savings come from dropping unused schema initialization when
only playback or rendering is imported. Keep both explicit choices in source.

The five executable limits in `.size-limit.js` replace the peer-external mixed
entry budget. Dependency bundling is intentional for measurement only: published
files remain unbundled ESM and Zod remains a shared peer (ADR 0007).

## Proposed Zod Mini decision — stop for the author

Recommendation: retain classic Zod for the public shared kernel for now. Do not
silently switch existing schema exports to Mini. Reconsider a separately reviewed
migration only if the remaining validation cost is unacceptable.

Alternatives:

1. **Retain classic Zod** (recommended): keep the existing method-based public
   schemas, generic `z.ZodType` leaves and the book's schema-extension workflow.
   Validation consumers pay the measured cost above; playback-only consumers do
   not. No migration is required.
2. **Migrate the public kernel to Mini**: potentially reduce validation bundles,
   but change the exposed types and schema-building API. Audit consumers using
   `.extend()`, `.default()`, `.optional()`, refinements and `instanceof`; update
   API reports, JSON Schema parity, defaults, unknown-key behavior and errors.
   Treat this as a separate breaking proposal with a migration guide and measured
   project-specific savings before adoption.
3. **Keep classic public schemas and add a private Mini validator**: avoids a
   direct public schema change but risks duplicate validators, drift and shipping
   both implementations. Not recommended without evidence of a net reduction.

[Zod's official Mini documentation](https://zod.dev/packages/mini) describes its
functional API and `ZodMiniType` rather than classic `ZodType`. Its example size
reductions are not measurements of this project's schemas. This PR neither
migrates to Mini nor claims a Mini size result. The author must choose before any
such implementation starts.

## Decision

The author accepts the packaging correction and the five budgets, and option 1:
classic Zod stays the public schema kernel. Revisit only with a measurement
showing the custom element (task item 5) is too heavy because of validation.

## Integration budget

The browser player scenario now imports `MapPlayer` and `connectConcepts` from
`./dom`; its measured 7,711 bytes gzip and 8,483-byte limit are unchanged.
A sixth scenario loads the complete `./element` entry with a resolved map. It
includes registration, markup, mounting, validation and Zod, with no engine:
36,954 bytes gzip, limited to 40,650 bytes (10% headroom, rounded up). The peer
externalization override applies to this scenario too. Existing limits are not
raised. CSS remains a separate host import, as in the player scenario.

For lazy element layout (ADR 0024), the component scenario selects the
`element` build entry. Size Limit follows its static chunk imports and excludes
its dynamic imports. All dependencies are still bundled, including Zod and the
optional engines; only deferred downloads are excluded from the ready-map
scenario. The 40,650-byte limit is unchanged.

## Zod Mini amendment (2026-11-28)

### Context

The original decision kept classic Zod until a measured migration justified
changing the public schemas. The later comparison found that validation cost
could be reduced while preserving map data, parsed outputs and validation
messages. The migration shipped in [PR #87](https://github.com/metronforge/concept-map/pull/87).

### Decision

The exported map schemas now use `zod/mini`. This replaces the earlier choice
to retain classic Zod. Keep Zod as a shared peer dependency and continue to
measure consumer bundles with that dependency included.

### Consequences

Schema consumers use Mini's functional helpers for composition and inspect
error `issues` rather than checking for a classic `ZodError`. `parse` and
`safeParse` remain available. The measured component fell from 48,182 to
32,108 bytes gzip, and the validation consumer from 27,165 to 11,053 bytes
gzip. The size limits above record the earlier baseline; current limits live
in `.size-limit.js`.

## On-demand layout size amendment (2026-11-28)

### Context

Most maps have no `sameRank` or `free` hint. Counting every optional solver and
router in the ordinary layout download would obscure its cost, while excluding
them entirely would leave their download sizes unchecked.

### Decision

Keep separate gzip budgets for the static layout entry, on-demand same-rank
alignment, and on-demand channel routing in `.size-limit.js`. Measure each entry
with Zod and shared imports included where they are used. The alignment and
routing entries shipped in [PR #81](https://github.com/metronforge/concept-map/pull/81)
and [PR #88](https://github.com/metronforge/concept-map/pull/88).

### Consequences

Maps without these hints pay only for the layout entry. Size checks still catch
growth in the optional downloads. The current limits are 24,810 bytes for the
layout entry, 29,032 for alignment, and 4,525 for channel routing; future
changes must measure and explain any increase under the repository size rule.
