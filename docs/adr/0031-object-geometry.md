# ADR 0031: an object's geometry is everything it draws

Status: accepted (approved by the author by merging the pull request that set
this status). The principle is the author's decision of 6 Dec 2026 (issues
#190 and #264); this record states it for the whole library.

## Context

Placement used node rectangles only. Elements attached to a node (callout
markers, node step numbers, repeat numbers, text that overflows the box)
were handled one by one: a fixed 16-unit margin in the viewport, its own
callout geometry in the viewport check, separate contact checks for labels.
Each new element brought another correction procedure, and they disagreed
with each other (#190, #191, #194, #195).

#264 replaced this for nodes with one function, `occupiedNodeExtents`, used
by the viewport check, label and number placement and the separation rows.
Book map 6-1 lost both of its occupied overlaps; the cost was a small, measured
increase in distance from the hand sketches.

## Decision

1. **Every drawn object has two geometries.**
   - _Attachment geometry_ is what other objects connect to: the node
     rectangle for arrow ends, the path for an arrow, the lane band for its
     members.
   - _Occupied extent_ is everything the object draws in any reachable
     presentation state: the attachment geometry plus attached elements,
     overflowing text, headings, arrowheads and stroke width. It depends on
     the displayed text size and is the union over reachable states only.
2. **One shared function per object kind** computes the occupied extent.
   No stage keeps its own margin, constant or private geometry for an
   attached element; a safety margin is not a concept of the library but
   follows from the geometry and the placement constraints.
3. **Automatic layout uses occupied extents from the start.** Adapting to the
   screen recomputes them at the new text size with the same formulation; it
   does not add corrections afterwards. A layout that needs the viewport to
   grow after text was measured is wrong (#190).
4. **Hand layouts keep their coordinates.** Violations are diagnosed by
   separate check functions (`checkNodeText`, `checkHeadings`), never fixed
   by moving the author's boxes.
5. **A new visual element joins the occupied extent of its owner** in the
   same change that draws it.

## Where it applies

| Object        | Attachment geometry | Occupied extent adds                                                  | Issue                         |
| ------------- | ------------------- | --------------------------------------------------------------------- | ----------------------------- |
| Node          | rectangle           | callout marker, node step numbers, repeat numbers, overflowing text   | #264 (done), #191, #193, #195 |
| Lane, frame   | band, frame box     | heading                                                               | #194                          |
| Arrow         | path                | arrowhead, label, step and repeat numbers on the arrow                | #270                          |
| Whole drawing | —                   | union of all occupied extents; this is what the viewport must contain | #190 (done)                   |

Arrow routing still ends on attachment geometry; it avoids the occupied
extents of other objects (#270).

## Consequences

- Placement quality guards may move when space is reserved; such a reset is
  the author's decision, with a per-map diff, as on 6 Dec 2026.
- Checks and placement measure the same geometry, so a check cannot report a
  defect that placement could not see.
- Tests check occupied extents with an independent geometric oracle on
  generated drawings, not only on book maps.

## Exact placement integration

[ADR 0033](0033-authoritative-exact-placement.md) applies this shared
extent rule to frozen model inputs and responsive drawing checks. A change
to adopted placement extents requires a new measured revision, while
hand-authored coordinates remain fixed.
