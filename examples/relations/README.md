# Place boxes by their relations

`map.json` states how boxes relate to each other instead of where they are:

- the guest, cashier, barista and pickup are equally spaced from top to
  bottom (`equalSpacing`, required);
- the receipt is at least 48 units right of the cashier (`relation`,
  required) and on the cashier's row (`align`, preferred);
- the menu board sits halfway between the guest and the cashier on the
  vertical axis (`between`, preferred) and at least 48 units left of the
  cashier (`relation`, preferred).

Layout starts with the engine drawing, then tries exact 1/64-grid placements
and reroutes affected arrows. Settling is a bounded heuristic: it does not
minimize the number of moved boxes, distance or area. A checked candidate
proves feasibility in its placement model, not uniqueness or visual quality.

Required relations must hold in a successful layout. Preferred relations are
tried in source order; dropped proposals reach `onUnsupportedHints` with
`reason: "contradiction"`, `"undecided"` or `"unsupported"` (including routing
refusals). These diagnostics describe proposals. The final drawing may still
satisfy a dropped preference.

Run this JavaScript from the repository root after `npm run build`. It loads
all four relation kinds from `map.json`, parses schema defaults for `check()`,
adds a preferred pin, and inspects both proposal diagnostics and the final
drawing:

```js
import { readFile } from "node:fs/promises";
import { SourceMapSchema } from "@metronforge/concept-map";
import {
  check,
  isStatedRelationsError,
  layout,
} from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const source = SourceMapSchema.parse(
  JSON.parse(await readFile("examples/relations/map.json", "utf8")),
);
source.layout.hints.push({
  kind: "pin",
  node: "guest",
  at: [240, 120],
  strength: "preferred",
});

try {
  const resolved = await layout(source, dagreEngine, {
    onUnsupportedHints: (hints) => console.log("Dropped proposals", hints),
  });
  const report = check(source, resolved);
  console.log(report);
} catch (error) {
  if (!isStatedRelationsError(error)) throw error;
  console.error(error.data.status, error.data.paths, error.data.message);
  if (error.data.status === "contradiction") {
    console.error(error.data.certificate);
  }
  process.exitCode = 1;
}
```

Use `elkEngine` from `@metronforge/concept-map/layout/elk` to run the same
source with ELK. Both built-in engines support these relations and pins.
A preferred pin sketches a centre that may move. Change its strength to
`"required"` to demand that centre exactly; this can make the combined hints
impossible or prevent routing. See the [pin comparison](../sketch/README.md)
for separate preferred, required and unpinned examples.

A required relation that cannot be placed throws `StatedRelationsError`.
Its `data.status` distinguishes four outcomes:

- `contradiction`: a checked certificate proves the exact source grid model
  has no solution; its rows identify the participating hints and constraints;
- `branch`: the source model has a checked grid point, but placement failed
  under the engine's choices;
- `undecided`: the bounded search found no grid placement and proves neither
  feasibility nor impossibility;
- `routing`: placement succeeded, but the arrows could not be routed.

Other failures, such as engine errors or invalid source data, propagate to
the caller. Keep the source and status when reporting a failure; rejection
of an engine drawing does not by itself prove the source contradictory.

`check(source, resolved)` independently judges the specified geometric
contract, including relations and pin distance, with drawing tolerances.
It can judge hand drawings too. A tolerant verdict can pass even when exact
grid synthesis fails, and the report does not compare all semantic content.
Inspect the drawing as well as the report. See [the format](../../docs/FORMAT.md#stated-relations)
and [placement limits and errors](../../docs/LAYOUT.md#stated-relations).
