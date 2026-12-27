# Write and check a map

- Use `.cmp` for conditions, changing values or parallel work. See the [language reference](dsl/REFERENCE.md)
  and a complete file with two lanes, [the kitchen](../examples/dsl/corpus/kitchen.cmp).
- Use JSON to tell a story. See [format 3](FORMAT.md) and the [source schema](../source-map.schema.json).
- Use the trace recorder for code that already runs. See the [GCD example](https://github.com/metronforge/concept-map/blob/main/examples/gcd/trace.mjs).

## Check a process

Install `@metronforge/concept-map`. Save as `process.cmp`. An inspector checks a crate before release.

```cmp
value Condition = unchecked | sound | damaged

entity Crate {
  condition: Condition = unchecked
  sealIntact: boolean = true
  released: boolean = false
}

entity Worker {}

crate: Crate "Exhibit crate"
inspector: Worker
registrar: Worker

rule releaseNeedsInspection = not crate.released or crate.condition == sound

op inspect(c: Crate) by w: Worker {
  outcome sound when c.sealIntact {
    effect c.condition := sound
  }
  outcome damaged when not c.sealIntact {
    effect c.condition := damaged
  }
}

op release(c: Crate) by w: Worker {
  requires c.condition == sound
  effect c.released := true
}

scenario "Release an intact crate" {
  view interaction
  show crate.condition, crate.released
  parallel {
    lane inspector {
      step "Inspect": inspect(crate) by inspector outcome sound
    }
    lane registrar {
      step "Release": release(crate) by registrar note "Log the handoff" after "Inspect"
    }
  }
  end "Released" {
    crate.released
  }
}

scenario "Hold a damaged crate" {
  view interaction
  show crate.condition, crate.released
  start {
    crate.sealIntact = false
  }
  step "Inspect": inspect(crate) by inspector outcome damaged
  end "Held" {
    crate.condition == damaged and not crate.released
  }
}
```

A step's optional parts go in this order: `by`, `outcome` or `refused`, `actual`, `note`, `after`.
Use `view interaction` for who acts on what, as in a handoff. Use `view states` with instance names
for how chosen objects change, as in a device cycle. `show` picks values for the table in either view.

Run `npx concept-map check process.cmp`, fix the errors and repeat. For lanes use `check --all-orders`.
Remove `after "Inspect"` and save as `missing-after.cmp`. The same check on that file exits 1 and prints:

```text
FAIL  missing-after.cmp:39:7: scenario "Release an intact crate", step "Release": precondition failed: c.condition == sound (crate.condition is unchecked)
      order: "Release"
      "Release" needs after "Inspect"
ok    missing-after.cmp: "Hold a damaged crate": all orders checked (2 states); end: "Held"
```

## Check a JSON map

Save as `map.json`. The moving dot starts at the first `flow` node. Each later hop names its destination, step and arrow.

<!-- prettier-ignore -->
```json
{
  "format": 3, "id": "sample", "title": "File a lab sample",
  "layers": { "lab": { "label": "Lab" } },
  "nodes": {
    "bench": { "label": "Bench", "layer": "lab" },
    "reader": { "label": "Reader", "layer": "lab" },
    "shelf": { "label": "Shelf", "layer": "lab" }
  },
  "edges": {
    "scan": { "from": "bench", "to": "reader", "label": "Read the code" },
    "store": { "from": "reader", "to": "shelf", "label": "File the sample" }
  },
  "scenarios": [{
    "id": "sample-run", "label": "File one sample", "steps": [
      { "id": "scan", "title": "Scan", "text": "Read the code.",
        "show": ["bench", "reader"], "current": ["reader"], "edges": ["scan"] },
      { "id": "store", "title": "Store", "text": "Keep the sample.",
        "show": ["shelf"], "current": ["shelf"], "edges": ["store"] }
    ], "flow": [
      { "node": "bench", "step": "scan" },
      { "node": "reader", "step": "scan", "edge": "scan" },
      { "node": "shelf", "step": "store", "edge": "store" }
    ]
  }]}
```

Install `@dagrejs/dagre`. Run `npx concept-map check map.json`. It checks fields, names and the drawing, not the logic
of the story. To check the drawing of a process, run `npx concept-map check --drawing process.cmp`.

## Choose a check

| Command                                      | What it finds and what the exit code means                                                                                          |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `concept-map check process.cmp`              | Runs the written scenarios. 0 passes, 1 fails.                                                                                      |
| `concept-map check --all-orders process.cmp` | Tries all allowed lane orders. 1 finds a failure, an `end` that no order reaches or an incomplete check.                            |
| `concept-map check --coverage process.cmp`   | Lists unused operations, untested conditions, unreached outcomes and ends, and unseen enum values. 0 even with gaps. 1 on an error. |
| `concept-map fmt --check process.cmp`        | Checks formatting. 0 matches, 1 needs formatting or has a syntax error.                                                             |
| `concept-map check --drawing process.cmp`    | With `@dagrejs/dagre`, also lists hard defects of the drawing. 1 on a defect.                                                       |
| `concept-map preview process.cmp`            | With `@dagrejs/dagre`, writes HTML to inspect. 0 wrote the page, 1 failed.                                                          |
| `concept-map check map.json`                 | Checks JSON, lays it out and lists hard defects. 0 means none, 1 means an error or hard defects.                                    |

Read each `fix:` line for a suggested edit. Use `check --json` for diagnostics with codes and positions.

## What a passing check does not prove

- **Conditions.** A passing check proves a `requires` blocked a call only if a step tested it. Try `step "Release a damaged crate": release(crate) by inspector refused`.
  Set up the crate so exactly one condition is false. Use `--coverage` to find conditions that no refused step tested.
- **Rules.** A `rule` is checked only in the runs you wrote, not in every run that the model allows.
- **Orders.** Plain `check` runs one order of the lanes. Use `--all-orders` to try the others.
- **The drawing and the real system.** Without `--drawing` the check says nothing about the drawing. It never looks at your real system.

## Shape the story

Use short labels, one action per step and about 12 nodes at most. Write one run per scenario and name its ends in `.cmp`.

- **Standing rules** name facts that must hold at the start and after each step.
- **Outcomes** name different results of one operation. Use a guard for each.
- **Variables** expose values readers need. Use `show` in `.cmp` or `variables` and hop `set` in JSON.
- **Races** need one `end` for each result. The first `end` that matches counts. Plain `check` and the map show one run, and the lane written first moves first.
  `--all-orders` tries the others. When a result fits no `end`, it offers two ways: add an `end` if the result is allowed, or an `after`, which removes the race.
- **Shared instances** can be named inside an operation, as in `effect shelf.full := true`. In `view interaction`, arrows go only to arguments.
- **Constants** are definitions without parameters. Write `define maxTries() = 2` and use `maxTries()`.
- **Kinds** explain what nodes stand for with icons or colours. Use `look` in `.cmp` or `kinds` in JSON.
- **Shapes** carry meaning, such as a diamond for a decision. Set them in a `look` or kind.
- **Placement hints** express an order with `place` or `layout.hints`. Let layout find the coordinates.

## Reserved words

These words cannot be names in `.cmp`, even for properties. `use`, `value`, `entity`, `define`, `op`, `by`, `details`, `requires`, `effect`,
`outcome`, `when`, `scenario`, `view`, `start`, `step`, `parallel`, `lane`,
`repeat`, `end`, `actual`, `note`, `after`, `place`, `and`, `or`, `not`, `in`, `number`, `boolean`, `text`,
`set`, `of`, `unit`, `none`, `true`, `false`, `above`, `below`, `every`, `some`, `old`, `implies`, `if`, `then`, `else`.

## Errors and what to do

| Message (after the file, position and scenario)                          | Fix                                                             |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `"value" is a reserved word`                                             | Rename the property to `content` and update its uses.           |
| `charles.bodyTemp is not set`                                            | Run the measurement step first or supply a start value.         |
| `click needs a performer`                                                | Put `by` and the test instance after the operation call.        |
| `outcomes visible and enabled apply at the same time`                    | Make the conditions exclusive or put shared ones in `requires`. |
| `thermo.reading reads charles.bodyTemp, which the same start sets`       | Write the value itself. Start sets all its values at once.      |
| `thermo.reading is set twice in one step (a.reading and b.reading)`      | Keep one value. Two parameters here name the same instance.     |
| `run was not refused: it has no requires`                                | Add a requirement and set up the test so it fails.              |
| `run has several false conditions: approved; ready`                      | Write a separate attempt for each false condition.              |
| `no end state reached (declared: "Signed in") (signIn.clicked is false)` | Add the missing sign-in step or fix the intended end condition. |
| `no order ends at "Cancelled"`                                           | Fix its condition, move it above a wider end or remove it.      |
| `not all orders checked (50000 states)`                                  | Split the scenario or add `after` where the order is fixed.     |
