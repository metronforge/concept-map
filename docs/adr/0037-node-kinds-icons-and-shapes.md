# ADR 0037: node kinds, icons and shapes

Status: accepted by the author on 25 Dec 2026. Replaces the shape part of
[ADR 0020](0020-node-shapes-and-nesting.md). Issue #476.
[Mockup](../media/node-kinds-mockup.png).

## Decision

1. **One table of kinds.** The map has optional `kinds`: id → `{ label, icon?, color?, shape? }`.
   A node has optional `kind`, the id of a row. A node has no icon, colour or
   shape of its own: a different look is a different kind. An unknown `kind`
   or `icon` is an error that names the node or row.
2. **The layer keeps the outline.** Kind colour paints only the icon. `color`
   is `#rrggbb`; a host replaces it with `--cmap-kind-<id>`, as it does for
   layers. Without a colour the icon takes the layer's colour. The icon and
   the kind's label carry the meaning too, so colour is never the only signal.
3. **Icons are outlines.** Optional `icons`: id → `{ path }`, SVG path data on
   a 24 × 24 grid, drawn as a stroke. Only path commands and numbers are
   valid, so a map cannot carry a script, markup or a link. The package has
   twelve icons: database, cloud, service, server, script, queue, user,
   browser, file, message, clock, lock. An icon in the map wins over a
   built-in one with the same name, so a new built-in cannot change a map.
4. **The icon is part of the box.** It takes 20 × 20 drawing units left of the
   text, which moves right by 26. Measurement, node text checks and
   narrow layout use the same numbers (ADR 0031).
5. **Shapes**: `box` (default), `rounded`, `circle`, `diamond`, `initial`,
   `final`, `bar`. Placement uses the bounding box; an arrow ends on the real
   outline. Text must fit inside the outline. `initial`, `final` and `bar`
   draw no label and accept no icon; assistive technology still gets the label.
6. **Compatibility.** Every field is optional and format stays 3. A map without
   them gives byte-identical markup and drawings.

## Order of work

Kinds with icons first, then shapes, each in its own pull request; `shape`
enters the schema with the second. SVG files and PNG images (#477) come later
in 1.x as another form of a row in `icons`.

## Options considered

- Look on every node: rejected, it repeats and drifts.
- Kind colour on the whole box: rejected, the layer could no longer be read.
- Any SVG markup as an icon: rejected here, it needs a sanitiser (#477).
