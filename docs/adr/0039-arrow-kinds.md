# ADR 0039: arrow kinds

Status: accepted by the author on 25 Dec 2026. Follows
[ADR 0037](0037-node-kinds-icons-and-shapes.md). Issue #519.
[Mockup](../media/arrow-kinds-mockup.png): the whole map, then a blocked step.

## Decision

1. **One table of arrow kinds.** The map has optional `edgeKinds`: id →
   `{ label, color?, line? }`. An edge has optional `kind`, the id of a row.
   An edge has no colour of its own. An unknown `kind` is an error that names
   the edge. There are no built-in kinds.
2. **Two signals.** `color` is `#rrggbb`; a host replaces it with
   `--cmap-edge-kind-<id>`. `line` is `solid`, `dashed` or `dotted`, so a kind
   can be told apart without colour. `line` wins over the edge's `dashed`;
   without `line`, `dashed` works as before.
3. **States keep the kind's colour.** The current arrow and the trail of the
   dot get thicker and stay in the kind's colour. An arrow that is not
   revealed fades as before. A kind without a colour, and an arrow without a
   kind, use the accent colour as before.
4. **The arrowhead has the colour of its kind** in every state.
5. **The kind's label is a text alternative** for assistive technology. The
   drawing has no legend. When readers must know the meaning, the author
   labels the arrow.
6. **Geometry does not change.** Kinds have no effect on layout, line jumps,
   arrow labels or checks.
7. **The process language** declares a kind for an operation, or for one of its
   outcomes: `arrow OP [outcome ID] STRING [line ID] [color STRING]`. The more
   exact declaration wins. `arrow`, `line` and `color` are contextual words.
8. **Compatibility.** Every field is optional and format stays 3. A map without
   them gives byte-identical markup and drawings.

## Options considered

- A fixed set of meanings: rejected, subjects differ.
- The accent colour for the current arrow: rejected, the meaning would vanish
  at the step that explains it.
- A legend (#533) or special arrowheads: not now. Both can be added later without a
  change to existing maps.
