# Concept map DSL 0.2

This domain-specific language describes processes as animated concept
maps. A `.cmp` file defines a model of what can happen and scenarios
that each give one run through it. The interpreter records each run as
a trace. The adapter turns the traces into a map and the layout engine
supplies the geometry.

For a first file, use the [authoring guide](AUTHORING.md) and its
[template](AUTHORING.md#template). This reference covers the
[kernel](#kernel), [grammar and stability](#grammar-and-stability),
[mapping to concept-map](#mapping-to-concept-map), [tools](#tools),
[error messages](#error-messages) and [open points](#open-points).

The decision records explain [the five kernel concepts](adr/0001-kernel.md),
[scenarios as runs](adr/0002-scenarios-are-runs.md) and
[the move into the library](adr/0003-part-of-the-library.md).

## Kernel

| Concept   | Meaning                                                                            | Example from [the thermometer](../corpus/thermometer.cmp) |
| --------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Entity    | An instance with identity and named properties                                     | `thermo: Thermometer`                                     |
| Value     | Immutable data without identity                                                    | `36.9` or `armpit`                                        |
| Property  | A typed slot on an entity, possibly a link to another entity                       | `reading: Temperature`, `placedOn: Person?`               |
| Operation | An action with parameters, optional performer, preconditions, outcomes and effects | `putIn(thermo) by mira`                                   |
| Order     | A partial order on actions                                                         | Shake the thermometer down before putting it in place     |

A **fact** is one property value, such as `thermo.reading == 36.9`.
The **state** collects the facts for all instances. Two properties can
share a type. An operation can read or change several entities.

A concept enters the kernel only if these five cannot express it.
For example, a definition such as `define fever(p: Person) = p.bodyTemp > 37.0`
computes a fact from the current state. To remember a past event, store
a property such as `served: boolean`.

| Derived concept           | Kernel form                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Named state               | A property with an enumerated type                                                     |
| Actor                     | An entity named as the performer of an operation (`by`)                                |
| Skill, permission         | An ordinary property of an actor plus a precondition on it                             |
| Timer                     | An entity whose state can be `running` or `expired`                                    |
| Reference (locator)       | An entity with a link to the element it found. Resolving the locator updates the link. |
| Query                     | An operation with no effects                                                           |
| Appearance, disappearance | An `exists` property                                                                   |
| Batch                     | One entity with a quantity or form, such as the potatoes in the kitchen                |

### Types and expressions

| Type        | Values and operations                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------- |
| `number`    | Arithmetic, comparisons, `min` and `max`. A named number type can specify an inclusive range and a unit. |
| Enumeration | A named list of members, tested with `==` and `!=`                                                       |
| `boolean`   | `true`, `false`, short-circuit `and` and `or`, and `not`                                                 |
| `text`      | Quoted strings with equality and inequality                                                              |
| Entity type | A link to an instance. A path such as `t.placedOn.bodyTemp` follows the link.                            |
| `T?`        | A named type that also accepts `none`                                                                    |
| `set of T`  | A set of values of a named type. Test membership with `in`, add with `+` and remove with `-`.            |

An unassigned optional property reads as `none` and an unassigned set as
`{}`. Other unassigned properties fail when read. Traces omit implicit
values until assigned.

### Files and declarations

`use "path.cmp"` resolves relative to the importing file. The loader reads
each file once, follows imports recursively and collects value types,
entities, definitions, operations, instances and placement hints. Only
scenarios in the main file run. [The login form](../corpus/login-form.cmp)
imports the [Playwright model](../stdlib/playwright.cmp) this way.

Value types, entity types, definitions, operations and instances share a
namespace. Property names are local to an entity type. Outcome names are
local to an operation.

### Executing a scenario

Each scenario starts fresh. The interpreter applies property defaults
first, then the assignments in `start`. Within each group, it evaluates
all assignments against the same state before writing any values.

The interpreter executes each step in four stages.

1. Bind the operation's arguments and check their types. If the operation
   declares a performer, the step must supply a matching instance with
   `by`. Otherwise the step must omit `by`.
2. Check every `requires` condition against the current state. A false
   precondition stops the run at this step.
3. If the operation declares outcomes, select one. A step that names an
   outcome must satisfy its `when` guard if present. An unguarded outcome
   requires an explicit choice. Without a choice, exactly one guard must
   be true.
4. Apply the common effects and the selected outcome's effects together.
   Evaluate paths and expressions in the state before the step. Record
   the changes and the resulting state in the trace.

After the last step, the first `end` whose conditions all hold supplies
the end label. If the scenario declares ends and none holds, the run
fails. With no `end` the trace has no end label. The authoring guide
requires an explicit end for finished examples.

### Order and parallel work

Steps run in source order. The loader expands `repeat N { … }` into N
copies of its contents. A `parallel` block preserves the order within
each lane. The interpreter visits lanes in declaration order, taking at
most one step per lane per round. If a step names a performer, it must
match its lane's actor. Work after the block waits for every lane.

Only a step inside a lane may end with `after`. Each quoted label must
identify exactly one step in another lane of the same block after
repetition expands. Nested blocks have separate label scopes. A lane
waits until every named step has run. If a whole round makes no progress,
the interpreter reports the waiting steps.

In [the kitchen](../corpus/kitchen.cmp), `after "Fry"` makes Anna wait
for Boris before she serves dinner. The order describes logical time.
Elapsed time matters only when the model represents it explicitly.

## Grammar and stability

Stability applies to each rule independently. A stable `step` can include
an experimental `after` clause.

| Constructs                                                                                                                                    | Status           |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `ID`, `NUM`, `STRING`, comments and whitespace                                                                                                | **stable**       |
| `file`, `use`, `entity`, `property` and defaults, `instance` and labels                                                                       | **stable**       |
| `value`, `type`, `number`, ranges, `unit`, `boolean`, `text`, enumerations, `set of` and optional types (`?`)                                 | **stable**       |
| `define`, `op`, `params`, `param`, `by`, `requires`, `effects` (`effect`), `assignment`, `outcome`, `when`                                    | **stable**       |
| `scenario`, `start`, `item`, `parallel`, `lane`, `repeat`, `step`, `end`                                                                      | **stable**       |
| `path`, `args`, `primary`, `postfix`, grouping, function calls including `min` and `max`, literals including sets, `true`, `false` and `none` | **stable**       |
| `expr` (`or`), `conjunction` (`and`), `negation` (`not`), `comparison` (including `in`), `sum`, `product`, `unary` and their operators        | **stable**       |
| `view` (`interaction`, `states` and the list of watched instances)                                                                            | **experimental** |
| `place` (`right-of`, `left-of`, `above`, `below`)                                                                                             | **experimental** |
| `details` on an operation                                                                                                                     | **experimental** |
| `actual`, `note` and `after` on a step                                                                                                        | **experimental** |

In the grammar below, quotes mark literal tokens, brackets enclose an
optional part and braces enclose zero or more repetitions.

```
file        = { use | value | entity | define | op | instance | place | scenario } ;
use         = "use" STRING ;
value       = "value" ID "=" ( "number" [ NUM ".." NUM ] [ "unit" STRING ]
                             | "boolean" | "text" | ID { "|" ID } ) ;
entity      = "entity" ID "{" { property } "}" ;
property    = ID ":" type [ "=" expr ] ;
type        = "set" "of" ID | "number" | "boolean" | "text" | ID [ "?" ] ;
define      = "define" ID params "=" expr ;
op          = "op" ID params [ "by" param ] [ details ]
              [ "{" { "requires" expr | effects | outcome } "}" ] ;
details     = "details" STRING ;
params      = "(" [ param { "," param } ] ")" ;
param       = ID ":" type ;
effects     = "effect" assignment { assignment } ;
assignment  = path ":=" expr ;
outcome     = "outcome" ID [ "when" expr ] [ "{" { effects } "}" ] ;
instance    = ID ":" ID [ STRING ] ;
place       = "place" ID ( "right-of" | "left-of" | "above" | "below" ) ID ;
scenario    = "scenario" STRING "{" [ view ] [ start ] { item } { end } "}" ;
view        = "view" ID { ID } ;
start       = "start" "{" { path "=" expr } "}" ;
item        = step | parallel | repeat ;
parallel    = "parallel" "{" lane { lane } "}" ;
lane        = "lane" ID "{" { item } "}" ;
repeat      = "repeat" NUM "{" { item } "}" ;
step        = "step" STRING ":" ID args [ "by" ID ] [ "outcome" ID ]
              [ actual ] [ note ] [ after ] ;
actual      = "actual" STRING ;
note        = "note" STRING ;
after       = "after" STRING { "," STRING } ;
end         = "end" STRING "{" { expr } "}" ;
path        = ID { "." ID } ;
args        = "(" [ expr { "," expr } ] ")" ;
expr        = conjunction { "or" conjunction } ;
conjunction = negation { "and" negation } ;
negation    = "not" negation | comparison ;
comparison  = sum [ ( "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" ) sum ] ;
sum         = product { ( "+" | "-" ) product } ;
product     = unary { ( "*" | "/" ) unary } ;
unary       = "-" unary | postfix ;
postfix     = primary { "." ID } ;
primary     = NUM | STRING | "true" | "false" | "none" | ID [ args ]
            | "{" [ expr { "," expr } ] "}" | "(" expr ")" ;
```

`ID` starts with an ASCII letter or underscore and may also contain digits
after the first character. `NUM` contains digits with an optional fractional
part. `STRING` uses double quotes on one line, with backslash escaping the
next character. The lexer skips whitespace and collects `//` comments
through the end of the line so the printer can keep them with their items.

Every quoted word in the grammar that matches the `ID` pattern is a
[reserved keyword](AUTHORING.md#rules), even in a property name.
The view names `interaction` and `states` are ordinary identifiers.

### Composite values (reserved)

Composite values will come in a later version. The language reserves named
fields in value declarations such as `value Money = { amount: number, currency: Currency }`
and in literals such as `{ amount = 5, currency = usd }`. For both forms, the
parser reports `composite values are not supported yet` at the opening brace.
Set literals such as `{}` and `{ usd, eur }` keep their existing meaning.

## Mapping to concept-map

The adapter turns all traces of one file into a format 3 source map
validated by `SourceMapSchema` from `@metronforge/concept-map`. Each trace
becomes a map scenario. All scenarios must use the same view, which
defaults to `interaction`. An entity's type determines its layer and
its instance label defaults to its name.

### Interaction view

Each involved instance gets one node. A step involves its performer,
entity arguments and changed entities. The step's `show` lists new nodes
and `current` lists all involved nodes. Arrows run from the performer to
each other entity argument. Their labels give the operation and, when
present, the outcome.

A lane contains its actor and the instances touched only by that lane.
Shared instances stay outside the lanes unless they are lane actors.
A `place` declaration supplies a relative layout hint when both instances
appear in the interaction map.

### States view

A list such as `view states button timer` selects the instances to draw.
Without a list, each scenario draws the instances it changes. For each
instance, the adapter tracks the properties that change in any scenario
of the file. Each distinct combination of their values gets one node.

| Property value  | Label fragment   |
| --------------- | ---------------- |
| `true`          | `<name>`         |
| `false`         | `not <name>`     |
| Empty text      | `<name> empty`   |
| `none`          | `no <name>`      |
| Any other value | `<name> <value>` |

A “Start” step shows the initial states. Arrows connect each changed
instance's previous state to its new state. When no watched instance
changes, the adapter looks for a watched entity among the arguments,
checking each argument's links before moving to the next. It draws a
loop on the first match. With no match, the current states stay lit.

### Step details in both views

- Step text reports changes and the outcome. The log records the changes.
  The last step also names the end reached, if any.
- In both views, an arrow shows the current step number each time a
  scenario uses it. The player numbers the first use. Each later step
  that uses the arrow adds one `{ edge, step }` pair of IDs to that
  scenario's `repeatBadges`. See the “Hidden, retry” steps in
  [auto-waiting](../corpus/auto-waiting.cmp).
- `actual` keeps the expected transition and adds the observed result to
  the text. When the step has a starting node, a dashed arrow labelled
  “actual” leads from it to a node with `fail: true`. The observation
  leaves the trace's state unchanged. `note` adds a caption.
- An operation's `details` adds a link to the step's `deeper` list.
  For example, `details "Auto-waiting"` links to `#auto-waiting`.

## Tools

After [building the project](../README.md#usage), use `node dist/src/cli.js`
in place of `concept-map` when running from a checkout.

| Command                                    | Result                                                                                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `concept-map check <files>`                | Loads and runs every scenario. Reports reached ends or the first failure per file.                                                |
| `concept-map fmt <files>`                  | Formats each file in place, preserving comments. Only the file's syntax is needed.                                                |
| `concept-map fmt --check <files>`          | Lists the files that would change and exits with 1 if any need formatting. Writes no files.                                       |
| `concept-map compile <file>`               | Prints the loaded program as JSON with imports resolved and repeats expanded.                                                     |
| `concept-map run <file> [--scenario NAME]` | Prints all traces as a JSON array or a single named trace as an object.                                                           |
| `concept-map map <file>`                   | Runs the scenarios and prints the validated source map as JSON.                                                                   |
| `concept-map preview <file> [-o OUT.html]` | Lays out the map with dagre and writes a self-contained HTML page with the player.                                                |
| `concept-map watch <file> [--port N]`      | Serves a live preview on localhost, by default on port 4321. Saving a `.cmp` file under the watched directory triggers a rebuild. |

The formatter indents blocks by two spaces and separates top-level
declarations with one blank line; one-line declarations of the same kind
(`use`, `value`, `define`, instances, `place`) stay together unless a
comment starts a new group. Each property, requirement, effect,
outcome and step starts on its own line. Step attributes wrap at 100
characters, with four spaces of indentation for a top-level step's
continuation. A syntax error leaves that file untouched and exits with 1.

The [program schema](../schema/program.schema.json) describes the JSON
from `compile`. `npm run schema` generates it from the
[Zod Mini schema](../src/schema/program.ts). `npm run contracts` checks
that they agree. A trace from `run` contains the start state, the steps
with their outcomes, changes and full states, and the end label if reached.

The [VS Code extension](../editors/vscode/README.md) includes a TextMate
grammar for syntax highlighting.

## Error messages

Run `concept-map check corpus/negative/<file>` from the repository root for
the file examples below, except where a different command is given.
Each [negative example](../corpus/negative/) names the expected text in
its `// expect-error:` header. An ellipsis in the tables shortens a path,
a source position or a list of facts. For fixes, see the
[authoring guide](AUTHORING.md#errors-and-what-to-do).

Where available, the tools prefix the message with `file:line:column`,
`scenario "…"` and `step "…"`. For `unexpected end of file`, the parser
reports `-1:-1` because there is no next token. The `check` command prefixes
failures with `FAIL`. Failed conditions report up to four facts read
from the state, with false facts first.

In the API, [`DslError`](../src/errors.ts) carries `kind` and `data`.
`DslSyntaxError` has kind `syntax`, `DslModelError` has kind `model` and
`DslScenarioError` has kind `scenario`. The data includes the source span,
scenario and step when available.

### Syntax and imports

| Message                                           | Negative example                                                                                                                             |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `unexpected character "#"`                        | [unexpected-character.cmp](../corpus/negative/unexpected-character.cmp)                                                                      |
| `unexpected "="`                                  | [unexpected-token.cmp](../corpus/negative/unexpected-token.cmp)                                                                              |
| `unexpected end of file`                          | [unexpected-eof.cmp](../corpus/negative/unexpected-eof.cmp)                                                                                  |
| `"value" is a reserved word; choose another name` | [reserved-property.cmp](../corpus/negative/reserved-property.cmp)                                                                            |
| `"start" is a reserved word; choose another name` | [reserved-instance.cmp](../corpus/negative/reserved-instance.cmp)                                                                            |
| `composite values are not supported yet`          | [composite-declaration.cmp](../corpus/negative/composite-declaration.cmp), [composite-literal.cmp](../corpus/negative/composite-literal.cmp) |
| `cannot read file …/missing-model.cmp`            | [missing-import.cmp](../corpus/negative/missing-import.cmp)                                                                                  |

### Declarations and operations

| Message                                            | Negative example                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------- |
| `value type "Power" is already declared at …`      | [duplicate-value.cmp](../corpus/negative/duplicate-value.cmp)           |
| `entity "Button" is already declared at …`         | [duplicate-entity.cmp](../corpus/negative/duplicate-entity.cmp)         |
| `definition "ready" is already declared at …`      | [duplicate-definition.cmp](../corpus/negative/duplicate-definition.cmp) |
| `operation "click" is already declared at …`       | [duplicate-operation.cmp](../corpus/negative/duplicate-operation.cmp)   |
| `instance "email" is already declared at …`        | [duplicate-instance.cmp](../corpus/negative/duplicate-instance.cmp)     |
| `entity Light declares "powered" twice`            | [duplicate-property.cmp](../corpus/negative/duplicate-property.cmp)     |
| `operation inspect declares outcome "ready" twice` | [duplicate-outcome.cmp](../corpus/negative/duplicate-outcome.cmp)       |
| `unknown type "WaterState"`                        | [unknown-type.cmp](../corpus/negative/unknown-type.cmp)                 |
| `instance light: "Power" is not an entity`         | [instance-not-entity.cmp](../corpus/negative/instance-not-entity.cmp)   |
| `place: unknown instance "confirm"`                | [unknown-place.cmp](../corpus/negative/unknown-place.cmp)               |
| `unknown operation "submitForm"`                   | [unknown-operation.cmp](../corpus/negative/unknown-operation.cmp)       |
| `fill takes 2 argument(s), got 1`                  | [operation-arity.cmp](../corpus/negative/operation-arity.cmp)           |
| `resolve has no outcome "ready"`                   | [unknown-outcome.cmp](../corpus/negative/unknown-outcome.cmp)           |

### Parallel steps

| Message                                                           | Negative example                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| `after is only allowed inside a lane`                             | [after-outside-lane.cmp](../corpus/negative/after-outside-lane.cmp) |
| `after refers to unknown step label "Fry" in this parallel block` | [unknown-after.cmp](../corpus/negative/unknown-after.cmp)           |
| `after "Read" requires a unique label in this parallel block`     | [ambiguous-after.cmp](../corpus/negative/ambiguous-after.cmp)       |
| `after "Start the burner" must name a step in another lane`       | [after-same-lane.cmp](../corpus/negative/after-same-lane.cmp)       |
| `the step is in lane boris but is performed by anna`              | [wrong-lane.cmp](../corpus/negative/wrong-lane.cmp)                 |
| `lanes wait for each other: "Start the stove", "Start the fryer"` | [lane-deadlock.cmp](../corpus/negative/lane-deadlock.cmp)           |

### Types and values

| Message                                                             | Negative example                                                  |
| ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `mira.bodyTemp must be a number, got "warm"`                        | [expected-number.cmp](../corpus/negative/expected-number.cmp)     |
| `email.enabled must be true or false, got "yes"`                    | [expected-boolean.cmp](../corpus/negative/expected-boolean.cmp)   |
| `argument "v" of fill must be text, got 1234`                       | [expected-text.cmp](../corpus/negative/expected-text.cmp)         |
| `anna.skills must be a set of Skill, got meat`                      | [expected-set.cmp](../corpus/negative/expected-set.cmp)           |
| `an element of anna.skills must be one of meat \| fries, got fried` | [wrong-set-element.cmp](../corpus/negative/wrong-set-element.cmp) |
| `burner1.heat must be one of off \| low \| high, got cut`           | [wrong-enum.cmp](../corpus/negative/wrong-enum.cmp)               |
| `thermo.reading = 45 is outside 35..42`                             | [outside-range.cmp](../corpus/negative/outside-range.cmp)         |
| `submit.selects cannot be none`                                     | [required-link.cmp](../corpus/negative/required-link.cmp)         |
| `argument "b" of turnOn must be a Burner, got anna`                 | [wrong-entity.cmp](../corpus/negative/wrong-entity.cmp)           |
| `performer of click must be a Test, got email`                      | [wrong-performer.cmp](../corpus/negative/wrong-performer.cmp)     |

### Expressions and assignments

| Message                                                         | Negative example                                                |
| --------------------------------------------------------------- | --------------------------------------------------------------- |
| `unknown name "send"`                                           | [unknown-name.cmp](../corpus/negative/unknown-name.cmp)         |
| `Element has no property "contents"`                            | [unknown-property.cmp](../corpus/negative/unknown-property.cmp) |
| `mira.bodyTemp is not set`                                      | [unset-property.cmp](../corpus/negative/unset-property.cmp)     |
| `submit.target is none, so submit.target.visible has no value`  | [read-none.cmp](../corpus/negative/read-none.cmp)               |
| `email.content is not an entity`                                | [read-scalar.cmp](../corpus/negative/read-scalar.cmp)           |
| `email.content is not a number`                                 | [not-a-number.cmp](../corpus/negative/not-a-number.cmp)         |
| `email.content is not true or false`                            | [not-a-boolean.cmp](../corpus/negative/not-a-boolean.cmp)       |
| `email.content is not a set`                                    | [not-a-set.cmp](../corpus/negative/not-a-set.cmp)               |
| `max() needs at least one argument`                             | [empty-max.cmp](../corpus/negative/empty-max.cmp)               |
| `unknown function "average"`                                    | [unknown-function.cmp](../corpus/negative/unknown-function.cmp) |
| `actionable takes 1 argument(s), got 0`                         | [function-arity.cmp](../corpus/negative/function-arity.cmp)     |
| `cannot assign to "email": name an entity's property`           | [assign-instance.cmp](../corpus/negative/assign-instance.cmp)   |
| `email.content.font.size: font is reached through a non-entity` | [non-entity-path.cmp](../corpus/negative/non-entity-path.cmp)   |
| `submit.target.enabled: the owner is none or not an entity`     | [missing-owner.cmp](../corpus/negative/missing-owner.cmp)       |

### Performers, conditions and outcomes

| Message                                                                                    | Negative example                                                                |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| `click needs a performer: add "by <Test>"`                                                 | [missing-performer.cmp](../corpus/negative/missing-performer.cmp)               |
| `render has no performer, but the step names "playwright"`                                 | [extra-performer.cmp](../corpus/negative/extra-performer.cmp)                   |
| `precondition failed: actionable(l.target) (button.visible is false; …)`                   | [click-too-early.cmp](../corpus/negative/click-too-early.cmp)                   |
| `precondition failed: ready(t) (thermo.reading is 36.9)`                                   | [forgot-to-shake.cmp](../corpus/negative/forgot-to-shake.cmp)                   |
| `precondition failed: fries in c.skills (anna.skills is { meat })`                         | [wrong-cook.cmp](../corpus/negative/wrong-cook.cmp)                             |
| `expected outcome ready, but the state gives notReady (button.visible is false; …)`        | [wrong-outcome.cmp](../corpus/negative/wrong-outcome.cmp)                       |
| `expected outcome hidden, but the state gives no outcome (signIn.visible is true)`         | [expected-outcome-none.cmp](../corpus/negative/expected-outcome-none.cmp)       |
| `expected outcome hidden, but the state gives visible or enabled (signIn.visible is true)` | [expected-outcome-several.cmp](../corpus/negative/expected-outcome-several.cmp) |
| `several outcomes apply (visible, enabled); name one with "outcome"`                       | [several-outcomes.cmp](../corpus/negative/several-outcomes.cmp)                 |
| `the outcome of toss is not determined by the state; name one with "outcome"`              | [unguarded-outcome.cmp](../corpus/negative/unguarded-outcome.cmp)               |
| `no outcome of inspect applies`                                                            | [no-applicable-outcome.cmp](../corpus/negative/no-applicable-outcome.cmp)       |
| `no end state reached (declared: "Signed in") (signIn.clicked is false)`                   | [missed-end.cmp](../corpus/negative/missed-end.cmp)                             |

### Map generation

These files pass `check`. Run `concept-map map` on them to exercise the
adapter and its source map validation.

| Message                                                                                                               | Negative example                                              |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `the file has no scenarios to draw`                                                                                   | [no-scenarios.cmp](../corpus/negative/no-scenarios.cmp)       |
| `all scenarios of one map must use the same view, found: interaction, states`                                         | [mixed-views.cmp](../corpus/negative/mixed-views.cmp)         |
| `unknown view "timeline"; use interaction or states`                                                                  | [unknown-view.cmp](../corpus/negative/unknown-view.cmp)       |
| `the generated map is not a valid concept-map source: scenarios.0.steps: Too small: expected array to have >=1 items` | [empty-map-steps.cmp](../corpus/negative/empty-map-steps.cmp) |

### Command and API errors

These errors depend on how the caller invokes the tool. The command
examples use [kitchen.cmp](../corpus/kitchen.cmp).

| Message                                                          | Negative example                                                                    |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `no scenario named "Lunch"`                                      | `concept-map run corpus/kitchen.cmp --scenario Lunch`                               |
| `Usage:` followed by the supported commands                      | `concept-map draw corpus/kitchen.cmp`                                               |
| `` `use` needs a file path; load the program with loadProgram `` | Pass the text of [login-form.cmp](../corpus/login-form.cmp) to `programFromSource`. |

The interpreter also checks program objects supplied directly by callers.
The file loader catches these mistakes earlier. For each example below,
start with a fresh `const p = loadProgram("corpus/thermometer.cmp")` in
JavaScript, change it as shown and call `runAll(p)`.

| Message                          | Change to [thermometer.cmp](../corpus/thermometer.cmp) in memory |
| -------------------------------- | ---------------------------------------------------------------- |
| `unknown instance "thermo"`      | `p.entities = p.entities.filter(e => e.name !== "Thermometer")`  |
| `shakeDown declares no outcomes` | `p.scenarios[0].steps[0].outcome = "ready"`                      |

## Open points

- Can queries without effects express everything an observer needs to
  know, or must the model record what each observer has learned?
- The adapter currently translates traces to format 3. Which parts of a
  trace, if any, should the player consume directly?
