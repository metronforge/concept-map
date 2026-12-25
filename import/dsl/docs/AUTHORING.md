# Writing a .cmp file

Start with the [template](#template) and describe one concrete run of
the process. Use the [language reference](DSL.md) for the full grammar
and execution rules. A file is ready only when `concept-map check` passes.

## Workflow

1. **Frame the process.** Write down, in one sentence each: where it starts,
   where it ends (one or more end states), and what is outside the frame.
   Things outside the frame are not described.
2. **Choose the view.**
   - `view interaction` when the point is who acts on what (a test drives
     Playwright, a chef gives orders).
   - `view states X Y` when the point is how one or two objects change
     (an element becomes visible, a timer expires). List only the entities
     the reader should watch.
     All scenarios of one file share a view. Need both? Write two files.
3. **Check the [standard library](../stdlib/)**. If it declares the entities
   and operations you need, `use` it and do not redeclare them.
4. **Declare the model**, top to bottom:
   - `value` types: enumerations, numbers with a range and unit, `boolean`,
     `text`;
   - `entity` types with their properties; give a default (`= true`) to
     every property most instances start with;
   - `define` for facts derived from properties (`ready`, `fever`);
   - `op` for every action, with `requires`, `outcome … when …` and
     `effect`.
5. **Declare the instances** (`charles: Person "Charles"`). Give a label when
   the name is not good English for a reader.
6. **Write the scenarios.** `start` lists only values that differ from the
   defaults. One `step` per action. End with every `end` state that makes
   sense for the process.
7. **Run the loop until it passes:**
   ```
   node dist/src/cli.js check path/to/file.cmp
   ```
   Fix the first error, run again. Errors name the file, line, scenario and
   step, and say what is wrong. A failed condition ends with the facts it
   read, false ones first: `precondition failed: p.form == cut
(potatoes.form is peeled)`.
8. **Look at the result.** `concept-map map` prints the concept-map source; check
   that the node and arrow counts are what a reader can take in (aim for at
   most 12 nodes). If you have a browser, `concept-map preview` writes the page.

## Rules

- **One step is one action** at the chosen level of detail. Use ready-made
  blocks (`fill`, `click`) unless the wait itself matters. Their `details`
  link leads to the detailed map.
- **`by` names the performer**, and only that. Who ordered the action and
  why is another process. Physical or page events have no performer.
- **Outcomes, not branches.** When an action can end in different ways, give
  the operation outcomes with `when` guards and name the expected outcome on
  the step (`outcome notReady`).
- **A scenario is one run.** Use `repeat N { … }` for exactly N identical
  attempts. Write separate steps when the inputs or expected outcomes differ.
- **Do not invent geometry.** Only relative hints: `place a below b`.
- **Documented versus observed behaviour:** keep the documented step and add
  `actual "…"` and `note "…"` to it. Do not change the model to match a bug.
- **Names** are English identifiers. Types in `UpperCamelCase`, everything
  else in `lowerCamelCase`. Labels are short and quoted.
- **Reserved words** cannot be names: `use value entity define op by details
requires effect outcome when scenario view start step parallel lane repeat
end actual note after place and or not in number boolean text set of unit none
true false above below`. Rename (`putIn`, not `place`; `content`, not
  `value`; `inside`, not `in`).
- **Parallel work:** `parallel { lane anna { … } lane boris { … } }`, one
  lane per performer; every step in a lane is performed by that lane's actor
  or by no one. To wait for Boris to finish frying, end Anna's serving
  step with `after "Fry"`. A third lane could wait for both cooks with
  `after "Fry", "Steak cooks through"`. Each named step must occur exactly
  once in the same `parallel` block and belong to another lane.

## Reading the map

**`view states`** shows the current value of every property that changes
for that object in any scenario. True flags appear by name (`powered`).
When the kettle switches off, its label becomes
`Electric kettle: water boiled · not powered`. A disabled field with empty
text reads `Name field: not enabled · content empty`. When `target` is
`none`, the label shows `no target`.

Arrows connect successive states of watched objects. A check can loop back
to the same state. With `view states cars walk`, the button press and delay
change only the crossing button, so they appear in the log without arrows.

**`view interaction`** draws an arrow from the performer to each other entity
argument. `serve(order, coffee, pastry) by maya` draws three. Steps with the
same performer, target, operation and outcome share an arrow. One customer's
wrong and correct PIN entries share the `enterPin` arrow. In both views, a
reused arrow shows the number of each step that uses it. If CI runs
`runChecks` on the same request at steps 2 and 5, the arrow shows 2 on the
first run and 5 on the second.

## Readiness and completion

- **Automatic action.** Guard shutoff with `requires k.powered and k.water == boiled`
  and give it `effect k.powered := false`. Write `shutOff(kettle)` without
  `by` just after `reachBoil(kettle)`. Check both facts in
  `end "Water boiled, kettle off" { kettle.water == boiled and not kettle.powered }`.
- **Full cycle.** When the lights finish in their starting colours, also
  require `button.served` in `end`. Start it at false and set it to true
  only when traffic resumes.
- **Parallel work.** Put `serve` after the `parallel` block to wait for both
  baristas. Require both items to be ready, set `order.served` on delivery
  and test it in `end`.

## Retrying an action

For up to two wrong PINs, give the ATM `wrongPins: number = 0`. In `enterPin`,
add `requires pin == correct or a.wrongPins < 2`. Each bank reply has its
own effects.

```
op answer(a: Atm) by b: Bank {
  requires a.stage == awaitingReply
  outcome retry when a.pin == wrong {
    effect a.wrongPins := a.wrongPins + 1
    effect a.pin := missing
    effect a.stage := awaitingPin
  }
  outcome approve when a.pin == correct and b.sufficientFunds {
    effect a.stage := approved
  }
  outcome decline when a.pin == correct and not b.sufficientFunds {
    effect a.stage := declined
  }
}
```

After `outcome retry`, enter the correct PIN and resubmit. With sufficient
funds the next `answer` gives `outcome approve`.

For a review that returns `requestChanges` when `needsFix` is true, have
`pushFix` clear the flag and return the request to `awaitingChecks`. Run CI
again so the next review can approve the fix.

## A fill request that can time out

In the [Playwright library](../stdlib/playwright.cmp), `fill` requires an
enabled field and has no timeout outcome. To show the wait, import the
library and add a request and a page event locally.

```
op requestFill(l: Locator) by t: Test

op enableAfterLoad(e: Element) {
  requires e.attached and not e.enabled
  effect e.enabled := true
}
```

Start two scenarios with `field.enabled = false` and `nameInput.selects = field`.
In both, the test calls `requestFill(nameInput)`. Playwright calls
`resolve(nameInput)` with `outcome found`, then `checkActionable(nameInput, timer)`
with `outcome notReady`.

- **Data arrives.** Run `enableAfterLoad(field)`, check again for
  `outcome ready`, then call `fill(field, "Ada") by test`.
- **Time runs out.** Run `expire(timer)` and check again for `outcome timedOut`.
  Skip `fill`. Check `timer.state == expired and not field.enabled and
field.content == ""` in `end`.

## Errors and what to do

For the full list of [diagnostics and failing examples](DSL.md#error-messages),
see the language reference.

| Error says                                        | Usually means                                           | Fix                                                          |
| ------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------ |
| `precondition failed: X`                          | the state before the step does not allow it             | add the missing earlier step, or correct `start`             |
| `expected outcome A, but the state gives B`       | the scenario claims a result the model does not produce | fix the step's `outcome`, or the state that leads to it      |
| `X is not set`                                    | a property is read before it has a value                | set it in `start` or give the property a default             |
| `must be one of …`                                | a value outside an enumeration                          | use a declared member, or extend the `value` type            |
| `needs a performer` / `has no performer`          | `by` missing or extra                                   | match the operation's `by` declaration                       |
| `the step is in lane A but is performed by B`     | a step in the wrong lane                                | move the step or change `by`                                 |
| `lanes wait for each other`                       | no lane can run its next step                           | check the listed steps and remove the circular wait          |
| `no end state reached`                            | the run stops before any `end` holds                    | add the missing steps, or correct the `end` condition        |
| `"value" is a reserved word; choose another name` | a property or another name uses a keyword               | choose a name such as `content` and update its references    |
| `unexpected "…"`                                  | the token does not fit here                             | check the punctuation and the order of the surrounding words |

## Template

```
// <One line: what the process is.>
// <One line: where it starts and where it ends.>

// use "../stdlib/playwright.cmp"     // only if it fits

value State = idle | busy

entity Worker {}

entity Thing {
  state: State = idle
}

op work(t: Thing) by w: Worker {
  requires t.state == idle
  effect   t.state := busy
}

someone: Worker "Someone"
thing:   Thing  "The thing"

scenario "What happens" {
  view states thing
  step "Start work": work(thing) by someone
  end "Busy" { thing.state == busy }
}
```

## Before you hand it over

- [ ] `concept-map check` passes for the file.
- [ ] Every scenario declares at least one `end`.
- [ ] No step does two things; no step label repeats the operation name only.
- [ ] Nothing outside the frame is described.
- [ ] The map has at most about 12 nodes, or you have a reason for more.
- [ ] A new example in `corpus/` that can fail has a matching file in
      `corpus/negative/` with an `// expect-error:` header.
