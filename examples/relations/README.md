# Place boxes by their relations

`map.json` states how boxes relate to each other instead of where they are:

- the guest, cashier, barista and pickup are equally spaced from top to
  bottom (`equalSpacing`, required);
- the receipt is at least 48 units right of the cashier (`relation`,
  required) and on the cashier's row (`align`, preferred);
- the menu board sits halfway between the guest and the cashier on the
  vertical axis (`between`, preferred) and 48 units left of the cashier
  (`relation`, preferred).

Layout places the engine drawing first, then moves only the boxes these
relations need, on the exact 1/64 grid, and reroutes their arrows. Required
relations must all hold; a preferred relation that conflicts with them, or
whose arrows cannot be routed, is dropped and reported through
`onUnsupportedHints`. `check(source, resolved)` judges each relation from the
drawing alone, so the same hints also check a map drawn by hand.

A required relation that cannot be placed throws `StatedRelationsError`. Its
`data.status` says whether the relations contradict each other (with a
checked certificate naming the hints), only conflict with the engine's
drawing order, could not be placed on the grid (undecided), or could not be
routed. See [the format](../../docs/FORMAT.md#stated-relations) and
[the layout stage](../../docs/LAYOUT.md#stated-relations).

This example needs the version that adds stated relations.
