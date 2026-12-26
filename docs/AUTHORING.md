# Write and check a map

- Use a `.cmp` file for conditions, changing values or parallel work. The
  [language reference](https://github.com/metronforge/concept-map/blob/main/docs/dsl/REFERENCE.md)
  lists the grammar and commands.
- Use JSON when the map only tells a story. Start with the
  [source schema](../source-map.schema.json).
- Use the trace recorder when you already have running code. See the
  [GCD example](https://github.com/metronforge/concept-map/blob/main/examples/gcd/trace.mjs).

## Check a process

Install `@metronforge/concept-map` in your project. Save this as `process.cmp`.

```cmp
entity Lamp {
  lit: boolean = false
}

op light(lamp: Lamp) {
  effect lamp.lit := true
}

lamp: Lamp

scenario "Light the lamp" {
  step "Turn on": light(lamp)
  end "Lit" { lamp.lit }
}
```

Run `npx concept-map check process.cmp`. Read the first error, fix it and
check again. For parallel lanes, also run `npx concept-map check --all-orders
process.cmp`. Use `after "Step name"` when a step must wait for another lane.

Install `@dagrejs/dagre` for layout. Run `npx concept-map preview process.cmp`
and open the HTML file it writes. Check that each step reads as you intended.

## Check a JSON map

Save this as `map.json`. Boxes need a layer. A step names the boxes it shows
by id. Let the layout engine place them.

```json
{
  "format": 3,
  "id": "bird-count",
  "title": "Count the birds",
  "layers": { "survey": { "label": "Survey" } },
  "nodes": { "watch": { "label": "Watch", "layer": "survey" } },
  "scenarios": [
    {
      "id": "count",
      "label": "Count",
      "steps": [
        {
          "id": "watch",
          "title": "Watch for birds",
          "text": "Count each bird once.",
          "show": ["watch"]
        }
      ]
    }
  ]
}
```

The command line does not check JSON maps. Install `zod` and
`@dagrejs/dagre`. Save this script as `check-map.mjs` and run
`node check-map.mjs` beside `map.json`. Fix invalid fields or references first,
then use the reported drawing defects to guide your edits.

```js
import { readFileSync } from "node:fs";
import { SourceMapSchema } from "@metronforge/concept-map";
import {
  check,
  describeDefects,
  layout,
} from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const source = SourceMapSchema.parse(
  JSON.parse(readFileSync("map.json", "utf8")),
);
const drawing = await layout(source, dagreEngine);
const report = check(source, drawing);
console.log(`Hard defects: ${report.hard}`);
for (const defect of describeDefects(report)) console.log(defect);
process.exitCode = report.hard > 0 ? 1 : 0;
```

## Shape the story

Keep labels short. Put one action in each step and give the reader its reason.
A scenario describes one run. Use separate scenarios for different runs and
declare the conditions that count as an end in each `.cmp` scenario. Aim for
at most about 12 nodes. Split the story if readers need to study two parts.

## Add detail when it helps

- **Standing rules.** Use `rule` for a fact that must hold at the start and
  after each complete step, such as two pans never sharing a burner.
- **Outcomes.** Use guarded outcomes when one operation can give different
  results. Name the expected outcome on the step.
- **Variables.** Show only values the reader needs. In `.cmp`, use `show`
  after `view`; in JSON, declare `variables` and update them with `set` on hops.
- **Kinds.** Give nodes a shared kind when a colour or icon explains what
  they stand for. Use `look` in `.cmp` and `kinds` in JSON.
- **Shapes.** Choose a shape for its meaning, such as a diamond for a choice.
  Use `shape` in a `look` or a JSON kind.
- **Placement hints.** Use `place a below b` in `.cmp` or `layout.hints` in JSON
  to express an order that matters. Leave coordinates to the layout engine.

## Reserved words

Do not use these words as names in `.cmp`, even for properties.

`use`, `value`, `entity`, `define`, `op`, `by`, `details`, `requires`, `effect`,
`outcome`, `when`, `scenario`, `view`, `start`, `step`, `parallel`, `lane`,
`repeat`, `end`, `actual`, `note`, `after`, `place`, `and`, `or`, `not`, `in`,
`number`, `boolean`, `text`, `set`, `of`, `unit`, `none`, `true`, `false`,
`above`, `below`.

## Errors and what to do

| Message (after the file, position and scenario)                          | Fix                                                             |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `"value" is a reserved word; choose another name`                        | Rename the property to `content` and update its uses.           |
| `charles.bodyTemp is not set`                                            | Run the measurement step first or supply a start value.         |
| `click needs a performer: add "by <Test>"`                               | Put `by` and the test instance after the operation call.        |
| `no end state reached (declared: "Signed in") (signIn.clicked is false)` | Add the missing sign-in step or fix the intended end condition. |

## What a check proves

A passing process check speaks only about the described scenarios.
`--all-orders` checks more allowed orders, up to its state limit. A JSON check
can find invalid references and drawing defects. It does not check the logic
of the story.
