# The process language

Write a process as executable scenarios in a `.cmp` file. Start with the [authoring guide](../AUTHORING.md) and see the
[language decisions](https://github.com/metronforge/concept-map/blob/main/docs/adr/0038-dsl.md). The language is preparing for stability. See [what 1.x promises](#grammar-and-stability).

## Kernel

| Concept   | Meaning                                                                            | Example from [the thermometer](https://github.com/metronforge/concept-map/blob/main/examples/dsl/corpus/thermometer.cmp) |
| --------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Entity    | An instance with identity and named properties                                     | `thermo: Thermometer`                                                                                                    |
| Value     | Immutable data without identity                                                    | `36.9` or `armpit`                                                                                                       |
| Property  | A typed slot on an entity, possibly a link to another entity                       | `reading: Temperature`, `placedOn: Person?`                                                                              |
| Operation | An action with parameters, optional performer, preconditions, outcomes and effects | `putIn(thermo) by charles`                                                                                               |
| Order     | A partial order on actions                                                         | Shake the thermometer down before putting it in place                                                                    |

A **fact** is one property value, such as `thermo.reading == 36.9`. The **state** collects the facts for all
instances. Two properties can share a type. An operation can read or change several entities.

A concept enters the kernel only if these five cannot express it. A definition such as `define fever(p: Person) = p.bodyTemp > 37.0` computes a fact from the current state.
Evaluation permits up to 64 nested definition calls. To remember a past event, store a property such as `served: boolean`.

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

An unassigned optional property reads as `none` and an unassigned set as `{}`. Other unassigned properties fail when
read. Traces omit implicit values until assigned.

Addition, subtraction, comparison, membership, min, max and storing values reject different known units. Ratios count as known.
A ratio preserves the other unit in multiplication or as a divisor. Dividing equal known units gives a ratio. Other products and quotients are unknown.
An unknown unit can match any unit. A unit is forgotten when a value goes through a plain number.

### Files and declarations

`use "path.cmp"` resolves relative to the importing file. The loader reads each file once, follows imports recursively and collects declarations, including rules. Only the main file's scenarios run. See the [login form](https://github.com/metronforge/concept-map/blob/main/examples/dsl/corpus/login-form.cmp) and its [Playwright model](../../examples/dsl/stdlib/playwright.cmp).

Value types, entity types, definitions, operations and instances share a namespace. Property names are local to an
entity type. Outcome names are local to an operation.

### Executing a scenario

Each scenario starts fresh. The interpreter applies property defaults first, then the assignments in `start`. Within
each group, it evaluates all assignments against the same state before writing any values. So a value in `start`
that reads a property set by the same `start` is an error (`invalid-start`). Write the value out again instead.
Setting one property of an instance twice in one `start` or step is an error too (`double-assignment`), even to equal values.

Loading checks expression types even without a scenario. Comparing values that can never be equal is an error. Runs check `none`, unset properties and number ranges.

1. Bind the operation's arguments and check their types. If the operation declares a performer, the step must supply
   a matching instance with `by`. Otherwise the step must omit `by`.
2. Check `requires` against the current state. For an ordinary step, the first false condition stops the run.
3. If the operation declares outcomes, select one. A step that names an outcome with a `when` guard needs that guard to
   be true and the guards of all other outcomes to be false. A second true guard is an error (`ambiguous-outcome`). An
   outcome without `when` must be named. For automatic selection, exactly one guard must be true.
4. Evaluate common and outcome effects in the old state, apply them together, and record the changes and resulting state.

Write `step "Delete without a yes": run(deleteCall) by agent refused` to expect a refusal. Use `refused` in place of
`outcome`, before `actual`, `note` and `after`. Elsewhere, `refused` is a name and can even name an outcome.
The step passes when exactly one condition is false. Each top-level part of `requires A and B` counts separately.
Conditions run in written order. An evaluation error before the first false condition fails the step. Later unreadable
conditions are skipped. A refusal applies no effects and chooses no outcome. It must pass in every order tried by `--all-orders`.

`rule NAME = EXPRESSION` uses the same expressions as `define`, without parameters. Rules have unique names across imports and run in declaration order, imported files first, after initialization and each complete step. The first false rule or expression fault stops the run. A rule must return a boolean. As with `requires`, reading through `none` faults. Guard with `pan.on == none or pan.on.heat != off`. Rules never appear on maps.

The first matching `end` supplies the trace's label. When a scenario declares ends, one must match.

### Order and parallel work

Steps run in source order. The loader expands `repeat N { … }` into N copies of its contents. A `parallel` block
preserves the order within each lane. The interpreter visits lanes in declaration order, taking at most one step per
lane per round. If a step names a performer, it must match its lane's actor. Work after the block waits for every
lane.

Only a step inside a lane may end with `after`. Each quoted label must identify exactly one step in another lane of
the same block after repetition expands. Nested blocks have separate label scopes. A lane waits until every named
step has run. If a whole round makes no progress, the interpreter reports the waiting steps.

`check --all-orders` tries every order that the lanes and `after` allow. It fails when an order fails, when no order
reaches a declared `end` (`unreachable-end`) and when it stops at its limit of 50,000 states before it has tried all
orders (`orders-incomplete`). It reports an unreachable end only after it has tried all orders.

In [the kitchen](../../examples/dsl/corpus/kitchen.cmp), `after "Fry"` makes Anna wait for Boris before she serves
dinner. The order describes logical time. Elapsed time matters only when the model represents it explicitly.

## Grammar and stability

Minor releases can change the language until the author declares it stable. Thereafter, 1.x keeps passing files working with the same result. See the [decision record](https://github.com/metronforge/concept-map/blob/main/docs/adr/0042-language-stability.md).

- New findings about such a file are warnings with exit code 0. Minor versions can add new forms.
- Old forms are removed only in 2.0. Before that, a form works for one more version with a warning, and `fmt` rewrites
  it. Files have no version line.
- If a later version adds a built-in function, a definition in the file with the same name wins.

| Part                                                                                                                                                          | Status       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Names, numbers, strings and comments. `value` with ranges, units and enumerations, `entity`, properties, defaults, sets, optional types, instances and labels | Covered      |
| `define`, `op`, `by`, `requires`, `effect`, `outcome`, `when`, `rule` and all expressions                                                                     | Covered      |
| `scenario`, `start`, `step`, `parallel`, `lane`, `after`, `repeat`, `refused`, `note`, `end`, `view interaction`, `show`, `look`                              | Covered      |
| Names, options and exit codes of the commands, the JSON of `map` and `run`, error kinds and codes                                                             | Covered      |
| The picture, step texts, the wording of messages, the functions and types of `./dsl`                                                                          | Not covered  |
| `view states`, `actual`, `details`, `icon` declarations, `use`, `place`, `arrow`                                                                              | Experimental |

An experimental form can change in a minor version, and so can the result of a file that uses it.

In the grammar below, quotes mark literal tokens, brackets enclose an optional part and braces enclose zero or more
repetitions.

```
file        = { use | value | entity | define | rule | op | instance | place | look | iconDecl | arrowDecl | scenario } ;
arrowDecl   = "arrow" ID [ "outcome" ID ] STRING [ "line" ID ] [ "color" STRING ] ;
look        = "look" ID [ "icon" ID ] [ "shape" ID ] [ "color" STRING ] ;
iconDecl    = "icon" ID STRING ;
use         = "use" STRING ;
value       = "value" ID "=" ( "number" [ NUM ".." NUM ] [ "unit" STRING ]
                             | "boolean" | "text" | ID { "|" ID } ) ;
entity      = "entity" ID "{" { property } "}" ;
property    = ID ":" type [ "=" expr ] ;
type        = "set" "of" ID | "number" | "boolean" | "text" | ID [ "?" ] ;
define      = "define" ID params "=" expr ;
rule        = "rule" ID "=" expr ;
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
show        = "show" ( "none" | path { "," path } ) ;
scenario    = "scenario" STRING "{" [ view ] [ show ] [ start ] { item } { end } "}" ;
view        = "view" ID { ID } ;
start       = "start" "{" { path "=" expr } "}" ;
item        = step | parallel | repeat ;
parallel    = "parallel" "{" lane { lane } "}" ;
lane        = "lane" ID "{" { item } "}" ;
repeat      = "repeat" NUM "{" { item } "}" ;
step        = "step" STRING ":" ID args [ "by" ID ] [ "outcome" ID | "refused" ]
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

`ID` starts with an ASCII letter or underscore and may also contain digits after the first character. `NUM` contains
digits with an optional fractional part. Double-quoted strings use backslash escapes and stay on one line.
Whitespace separates tokens. The formatter keeps `//` comments with their items.

The [reserved words](../AUTHORING.md#reserved-words) cannot be names. Some of them have no meaning yet and are kept for later expressions. Contextual words such as `rule`, and view names
such as `interaction` and `states`, are ordinary identifiers outside their grammar positions.

### Composite values (reserved)

Composite values will come in a later version. The language reserves named fields in value declarations such as
`value Money = { amount: number, currency: Currency }` and in literals such as `{ amount = 5, currency = usd }`. For
both forms, the parser reports `composite values are not supported yet` at the opening brace. Set literals such as
`{}` and `{ usd, eur }` keep their existing meaning.

### Appearance and playback

Copy the [browser and API icon file](https://github.com/metronforge/concept-map/blob/main/examples/icons/browser-api.cmp) and import it as in the [sign-in example](https://github.com/metronforge/concept-map/blob/main/examples/icons/sign-in.cmp).

```cmp
use "browser-api.cmp"
look Page icon tab shape rounded
```

Declare an icon with `icon NAME "PATH"` using an [SVG outline](../FORMAT.md#node-kinds).
A `look` needs an attribute and can target an imported entity. Shapes are `box`, `rounded`, `circle` and `diamond`.
Each file can define one look per entity. A main-file look replaces an imported look.
The type becomes a map kind. Actual-result nodes have no kind. `look`, `icon`, `shape`, `color` and `show` remain valid names.
The [twelve built-ins](../FORMAT.md#node-kinds) are deprecated. They work in 1.x, the list is closed, and 2.0 removes them ([#596](https://github.com/metronforge/concept-map/issues/596)).

After `view` in a scenario, `show burner1.heat, steak.coreTemp` selects table
rows in that order. Select direct instance properties once each. Paths
through links are errors. Use `show none` to hide the table.
Without `show`, the table takes the first eight changed properties by change
order. The `map`, `preview` and `check` commands report omissions on stderr.
Names use dotted IDs. A segment that starts with an underscore gains an `s-`
prefix to make it a valid map ID. Numbers with units show their units.

Whole map follows each step's arrows in order and jumps between disconnected
endpoints. A step without an arrow lights its current node. The start hop
seeds values, and the final hop of each step records its changes and log.
A first step can need a separate start hop to show values before its changes.
The dashed actual-result arrow comes last and marks a failed hop.

## Mapping to concept-map

The adapter turns all traces of one file into a format 3 source map validated by `SourceMapSchema` from
`@metronforge/concept-map`. Each trace becomes a map scenario. All scenarios must use the same view, which defaults
to `interaction`. An entity's type determines its layer and its instance label defaults to its name.

Use `arrow checkAccess outcome denied "Denied" line dashed color "#b3261e"`
to style a named operation or outcome. An outcome takes precedence over the
operation, and the main file replaces an imported declaration for the same
target. `arrow`, `line` and `color` remain valid identifiers. Without `line` and
`color`, the label replaces the operation's name on the arrow and needs no legend.

### Interaction view

Each involved instance gets one node. A step involves its performer, entity arguments and changed entities. The
step's `show` lists new nodes and `current` lists all involved nodes. Arrows run from the performer to each other
entity argument. Their labels give the operation and, when present, the outcome.

A lane contains its actor and the instances touched only by that lane. Shared instances stay outside the lanes
unless they are lane actors. A `place` declaration supplies a relative layout hint when both instances appear in the
interaction map.

### States view

A list such as `view states button timer` selects the instances to draw. Without a list, each scenario draws the
instances it changes and subjects of refused attempts. Each distinct set of values for the tracked properties gets one node.

| Property value  | Label fragment   |
| --------------- | ---------------- |
| `true`          | `<name>`         |
| `false`         | `not <name>`     |
| Empty text      | `<name> empty`   |
| `none`          | `no <name>`      |
| Any other value | `<name> <value>` |

If an instance changes only one property and it holds text, the node shows this text alone.
If the scenario starts without a value for it, the first node is a filled circle, as in UML.

A “Start” step shows the initial states. Arrows connect each changed instance's previous state to its new state.
When no watched instance changes, the adapter looks for a watched entity among the arguments, checking each
argument's links before moving to the next. It loops on the first match or keeps the current states lit.

### Step details in both views

- Step text reports changes and the outcome. The log records the changes. The last step names the end reached.
- A refused step explains the false condition with up to four facts. Its dashed arrow has the label `run refused` for
  operation `run`. It always loops on the current state in the states view. Without a performer, the interaction view shows only the explanation.
- The player numbers an arrow's first use. Each later use adds an `{ edge, step }` pair to the scenario's `repeatBadges`.
- `actual` keeps the expected transition and adds the observed result to the text. When the step has a starting
  node, a dashed arrow labelled “actual” leads from it to a node with `fail: true`. The observation leaves the
  trace's state unchanged. `note` adds a caption.
- An operation's `details` adds a link to the step's `deeper` list. For example, `details "Auto-waiting"` links to
  `#auto-waiting`.

## Tools

The experimental [Playwright adapter](../PLAYWRIGHT.md) records a run for `concept-map draft`.

Install `@metronforge/concept-map` and add `@dagrejs/dagre` for preview and watch. Run the package's `concept-map` command or use `node dist/dsl/cli.js` after building a checkout.

| Command                                           | Result                                                                                                                                                                 |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `concept-map check [--json] <files>`              | Loads and runs every scenario. Reports reached ends, the first failure of each scenario, and up to 20 wrong types per file.                                            |
| `concept-map check <map.json>...`                 | Checks the fields, names and drawing of JSON maps, laid out with dagre at their natural width. Does not check the logic of the story.                                  |
| `concept-map check --drawing [--json] <files>`    | Also lays each process out with dagre and lists hard defects and dropped hints. Cannot combine with `--coverage` or `--all-orders`.                                    |
| `concept-map check --coverage [--json] <files>`   | Reports unused operations, untested conditions, unreached outcomes and ends, and unseen enum values by file. Runs one order of the lanes. Incomplete coverage exits 0. |
| `concept-map check --all-orders [--json] <files>` | Tries all lane orders, up to 50,000 states per scenario. Exits 1 with a shortest failure, unreachable ends or an incomplete check. Cannot combine with `--coverage`.   |
| `concept-map replay <process.cmp> <run.json>`     | Checks an observed Playwright run against a written process. Experimental.                                                                                             |
| `concept-map fmt <files>`                         | Formats each file in place, preserving comments. Only the file's syntax is needed.                                                                                     |
| `concept-map fmt --check <files>`                 | Lists the files that would change as `file:line`, with the first line that differs. Exits with 1 if there are any. Writes no files.                                    |
| `concept-map compile <file>`                      | Prints the loaded program as JSON with imports resolved and repeats expanded.                                                                                          |
| `concept-map run <file> [--scenario NAME]`        | Prints all traces as a JSON array or a single named trace as an object.                                                                                                |
| `concept-map map <file>`                          | Runs the scenarios and prints the validated source map as JSON.                                                                                                        |
| `concept-map preview <file> [-o OUT.html]`        | Lays out the map with dagre and writes a self-contained HTML page with the player. Prints hard defects as warnings.                                                    |
| `concept-map watch <file> [--port N]`             | Serves a live preview on localhost, by default on port 4321. Saving a `.cmp` file under the watched directory triggers a rebuild.                                      |

The formatter indents blocks by two spaces and separates top-level declarations with one blank line. One-line
declarations of the same kind (`use`, `value`, `define`, `rule`, instances, `place`) stay together unless a comment or your
own blank line starts a new group. Each property, requirement, effect, outcome and step starts on its own line. Step
attributes wrap at 100 characters, with four spaces of indentation for a top-level step's continuation. A longer line with
the condition of a `rule`, `define`, `requires`, `when` or `end` is broken before each `or` outside parentheses, or before
each `and` if there is no such `or`. An `or` part that is still too long is broken before its `and`s. A syntax error
leaves that file untouched and exits with 1.

A trace from `run` contains the start state, each step's outcome, changes and full state, and the end label if reached.
A refused step has `refused` with the false condition's text and an empty `changes` list. The `outcome` field is absent.
In `compile` the step has `"refused": true`. Coverage counts calls that ran as uses of operations.
`check --coverage --json` adds `conditions` to each file group, with `operation` and `condition` for each untested condition.

`@metronforge/concept-map/dsl` exports `parse`, `print`, `loadProgram`, `runAll`, `runScenario` and `toSourceMap`.
These APIs are experimental. `loadProgram(path, read)` takes a synchronous reader that returns text or throws.
Paths use forward slashes. Imports resolve relative to the file that contains them. Each normalized path is read once.

The [VS Code extension](https://github.com/metronforge/concept-map/blob/main/editors/vscode/README.md) includes a TextMate grammar for syntax highlighting.

## Error messages

Run `concept-map check test/dsl/negative/<file>` from the repository root unless a row gives another command.
Each [negative example](https://github.com/metronforge/concept-map/tree/main/test/dsl/negative/) gives its expected error in a `// expect-error:` header.
An ellipsis shortens a path, position or list of facts. See the [authoring guide](../AUTHORING.md#errors-and-what-to-do) for fixes.

Where available, the tools prefix the message with `file:line:column`, `scenario "…"` and `step "…"`. For
`unexpected end of file`, the parser reports `-1:-1` because there is no next token. The `check` command prefixes
failures with `FAIL`. Failed conditions report up to four facts read from the state, with false facts first.
For a broken rule, the facts that the step has just changed come before all others.

`DslError.kind` (`syntax`, `model` or `scenario`) and `DslError.code` stay stable across versions, while message wording may change.
The data includes the span, scenario and step when known. `check --json` writes LSP diagnostics grouped by file, including imports, with no error count limit.

### Syntax and imports

| Message                                  | Negative example                                                                                                                                                                                                                                     | Code                   |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `unexpected character "#"`               | [unexpected-character.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unexpected-character.cmp)                                                                                                                          | `unexpected-character` |
| `unexpected "="`                         | [unexpected-token.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unexpected-token.cmp)                                                                                                                                  | `unexpected-token`     |
| `unexpected end of file`                 | [unexpected-eof.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unexpected-eof.cmp)                                                                                                                                      | `unexpected-token`     |
| `"value" is a reserved word`             | [reserved-property.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/reserved-property.cmp)                                                                                                                                | `reserved-word`        |
| `"start" is a reserved word`             | [reserved-instance.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/reserved-instance.cmp)                                                                                                                                | `reserved-word`        |
| `composite values are not supported yet` | [composite-declaration.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/composite-declaration.cmp), [composite-literal.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/composite-literal.cmp) | `unsupported-syntax`   |
| `cannot read file …/missing-model.cmp`   | [missing-import.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/missing-import.cmp)                                                                                                                                      | `read-failed`          |

### Declarations and operations

| Message                                                                                              | Negative example                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Code                    |
| ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `entity "Button" is already declared at …`, also for a value type, definition, operation or instance | [duplicate-entity.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-entity.cmp), [duplicate-value.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-value.cmp), [duplicate-definition.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-definition.cmp), [duplicate-operation.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-operation.cmp), [duplicate-instance.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-instance.cmp) | `duplicate-declaration` |
| `entity Light declares "powered" twice`                                                              | [duplicate-property.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-property.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `duplicate-declaration` |
| `operation inspect declares outcome "ready" twice`                                                   | [duplicate-outcome.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/duplicate-outcome.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `duplicate-declaration` |
| `unknown type "WaterState"`                                                                          | [unknown-type.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-type.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `unknown-type`          |
| `instance light: "Power" is not an entity`                                                           | [instance-not-entity.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/instance-not-entity.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `unknown-type`          |
| `place: unknown instance "confirm"`                                                                  | [unknown-place.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-place.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `unknown-instance`      |
| `unknown operation "submitForm"`                                                                     | [unknown-operation.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-operation.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `unknown-operation`     |
| `fill takes 2 argument(s), got 1`                                                                    | [operation-arity.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/operation-arity.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `invalid-arity`         |
| `resolve has no outcome "ready"`                                                                     | [unknown-outcome.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-outcome.cmp)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `unknown-outcome`       |

### Parallel steps

| Message                                                           | Negative example                                                                                                        | Code            |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | --------------- |
| `after is only allowed inside a lane`                             | [after-outside-lane.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/after-outside-lane.cmp) | `invalid-wait`  |
| `after refers to unknown step label "Fry" in this parallel block` | [unknown-after.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-after.cmp)           | `invalid-wait`  |
| `after "Read" requires a unique label in this parallel block`     | [ambiguous-after.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/ambiguous-after.cmp)       | `invalid-wait`  |
| `after "Start the burner" must name a step in another lane`       | [after-same-lane.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/after-same-lane.cmp)       | `invalid-wait`  |
| `the step is in lane boris but is performed by anna`              | [wrong-lane.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-lane.cmp)                 | `wrong-lane`    |
| `lanes wait for each other: "Start the stove", "Start the fryer"` | [lane-deadlock.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/lane-deadlock.cmp)           | `lane-deadlock` |

### Types and values

| Message                                                             | Negative example                                                                                                      | Code            |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------- |
| `oven.temp is in °C, but timer.left is in min`                      | [unit-mismatch.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unit-mismatch.cmp)         | `unit-mismatch` |
| `charles.bodyTemp must be a number, got "warm"`                     | [expected-number.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/expected-number.cmp)     | `invalid-type`  |
| `email.enabled must be true or false, got "yes"`                    | [expected-boolean.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/expected-boolean.cmp)   | `invalid-type`  |
| `argument "v" of fill must be text, got 1234`                       | [expected-text.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/expected-text.cmp)         | `invalid-type`  |
| `anna.skills must be a set of Skill, got meat`                      | [expected-set.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/expected-set.cmp)           | `invalid-type`  |
| `an element of anna.skills must be one of meat \| fries, got fried` | [wrong-set-element.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-set-element.cmp) | `invalid-type`  |
| `burner1.heat must be one of off \| low \| high, got cut`           | [wrong-enum.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-enum.cmp)               | `invalid-type`  |
| `thermo.reading = 45 is outside 35..42`                             | [outside-range.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/outside-range.cmp)         | `invalid-value` |
| `submit.selects cannot be none`                                     | [required-link.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/required-link.cmp)         | `invalid-type`  |
| `argument "b" of turnOn must be a Burner, got anna`                 | [wrong-entity.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-entity.cmp)           | `invalid-type`  |
| `performer of click must be a Test, got email`                      | [wrong-performer.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-performer.cmp)     | `invalid-type`  |

### Expressions and assignments

| Message                                                         | Negative example                                                                                                    | Code               |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `unknown name "send"`                                           | [unknown-name.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-name.cmp)         | `unknown-name`     |
| `Element has no property "contents"`                            | [unknown-property.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-property.cmp) | `unknown-property` |
| `charles.bodyTemp is not set`                                   | [unset-property.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unset-property.cmp)     | `unset-value`      |
| `submit.target is none, so submit.target.visible has no value`  | [read-none.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/read-none.cmp)               | `unset-value`      |
| `email.content is not an entity`                                | [read-scalar.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/read-scalar.cmp)           | `invalid-type`     |
| `email.content is not a number`                                 | [not-a-number.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/not-a-number.cmp)         | `invalid-type`     |
| `email.content is not true or false`                            | [not-a-boolean.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/not-a-boolean.cmp)       | `invalid-type`     |
| `email.content is not a set`                                    | [not-a-set.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/not-a-set.cmp)               | `invalid-type`     |
| `burner1.heat can never equal meat`                             | [never-equal.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/never-equal.cmp)           | `invalid-type`     |
| `burner1 can never be in anna.skills`                           | [never-in-set.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/never-in-set.cmp)         | `invalid-type`     |
| `max() needs at least one argument`                             | [empty-max.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/empty-max.cmp)               | `invalid-arity`    |
| `unknown function "average"`                                    | [unknown-function.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-function.cmp) | `unknown-function` |
| `actionable takes 1 argument(s), got 0`                         | [function-arity.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/function-arity.cmp)     | `invalid-arity`    |
| `cannot assign to "email"`                                      | [assign-instance.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/assign-instance.cmp)   | `invalid-target`   |
| `email.content.font.size: font is reached through a non-entity` | [non-entity-path.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/non-entity-path.cmp)   | `invalid-target`   |
| `submit.target.enabled: the owner is none or not an entity`     | [missing-owner.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/missing-owner.cmp)       | `invalid-target`   |

### Performers, conditions and outcomes

| Message                                                                                    | Negative example                                                                                                                                           | Code                   |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `click needs a performer`                                                                  | [missing-performer.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/missing-performer.cmp)                                      | `missing-performer`    |
| `render has no performer, but the step names "playwright"`                                 | [extra-performer.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/extra-performer.cmp)                                          | `unexpected-performer` |
| `precondition failed: actionable(l.target) (button.visible is false; …)`                   | [click-too-early.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/click-too-early.cmp)                                          | `precondition-failed`  |
| `precondition failed: ready(t) (thermo.reading is 36.9)`                                   | [forgot-to-shake.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/forgot-to-shake.cmp)                                          | `precondition-failed`  |
| `precondition failed: fries in c.skills (anna.skills is { meat })`                         | [wrong-cook.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-cook.cmp)                                                    | `precondition-failed`  |
| `expected outcome ready, but the state gives notReady (button.visible is false; …)`        | [wrong-outcome.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/wrong-outcome.cmp)                                              | `outcome-mismatch`     |
| `expected outcome hidden, but the state gives no outcome (signIn.visible is true)`         | [expected-outcome-none.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/expected-outcome-none.cmp)                              | `outcome-mismatch`     |
| `expected outcome hidden, but the state gives visible or enabled (signIn.visible is true)` | [expected-outcome-several.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/expected-outcome-several.cmp)                        | `outcome-mismatch`     |
| `several outcomes apply (visible, enabled)`                                                | [several-outcomes.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/several-outcomes.cmp)                                        | `outcome-required`     |
| `the outcome of toss is not determined by the state`                                       | [unguarded-outcome.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unguarded-outcome.cmp)                                      | `outcome-required`     |
| `no outcome of inspect applies`                                                            | [no-applicable-outcome.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/no-applicable-outcome.cmp)                              | `no-outcome`           |
| `no end state reached (declared: "Signed in") (signIn.clicked is false)`                   | [missed-end.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/missed-end.cmp)                                                    | `no-end`               |
| Another outcome's `when` is true as well as that of the named one                          | [two-true-outcomes.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/two-true-outcomes.cmp)                                      | `ambiguous-outcome`    |
| A `start` value reads a property that the same `start` sets                                | [start-reads-itself.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/start-reads-itself.cmp)                                    | `invalid-start`        |
| `thermo.reading is set twice in one step (a.reading and b.reading)`                        | [set-twice-in-step.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/set-twice-in-step.cmp)                                      | `double-assignment`    |
| All conditions of the attempted operation hold or it has no `requires`                     | [not-refused.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/not-refused.cmp)                                                  | `not-refused`          |
| Several conditions of the attempted operation are false                                    | [ambiguous-refusal.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/ambiguous-refusal.cmp)                                      | `ambiguous-refusal`    |
| No order reaches a declared `end`                                                          | [unreachable-end.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/all-orders/unreachable-end.cmp) with `check --all-orders`     | `unreachable-end`      |
| The check of all orders stopped before it had tried them all                               | [orders-incomplete.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/all-orders/orders-incomplete.cmp) with `check --all-orders` | `orders-incomplete`    |

### Map generation

These files pass `check`. Run `concept-map map` on them to exercise the adapter and its source map validation.

| Message                                                                                                               | Negative example                                                                                                  | Code           |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | -------------- |
| `the file has no scenarios to draw`                                                                                   | [no-scenarios.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/no-scenarios.cmp)       | `invalid-map`  |
| `all scenarios of one map must use the same view, found: interaction, states`                                         | [mixed-views.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/mixed-views.cmp)         | `invalid-map`  |
| `unknown view "timeline"`                                                                                             | [unknown-view.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/unknown-view.cmp)       | `invalid-view` |
| `the generated map is not a valid concept-map source: scenarios.0.steps: Too small: expected array to have >=1 items` | [empty-map-steps.cmp](https://github.com/metronforge/concept-map/blob/main/test/dsl/negative/empty-map-steps.cmp) | `invalid-map`  |

### Command and API errors

These errors depend on how the caller invokes the tool. The command examples use
[kitchen.cmp](../../examples/dsl/corpus/kitchen.cmp).

| Message                                     | Negative example                                                                                                                                                            | Code               |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `no scenario named "Lunch"`                 | `concept-map run examples/dsl/corpus/kitchen.cmp --scenario Lunch`                                                                                                          | `unknown-scenario` |
| `Usage:` followed by the supported commands | `concept-map draw examples/dsl/corpus/kitchen.cmp`                                                                                                                          | —                  |
| `` `use` needs a file path ``               | Pass the text of [login-form.cmp](https://github.com/metronforge/concept-map/blob/main/examples/dsl/corpus/login-form.cmp) to the internal test helper `programFromSource`. | `missing-part`     |

The interpreter also checks program objects supplied directly by callers. The file loader catches these mistakes
earlier. For each example below, start with a fresh `const p = loadProgram("examples/dsl/corpus/thermometer.cmp",
read)` in JavaScript, change it as shown and call `runAll(p)`.

| Message                          | Change to [thermometer.cmp](https://github.com/metronforge/concept-map/blob/main/examples/dsl/corpus/thermometer.cmp) in memory | Code               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| `unknown instance "thermo"`      | `p.entities = p.entities.filter(e => e.name !== "Thermometer")`                                                                 | `unknown-instance` |
| `shakeDown declares no outcomes` | `p.scenarios[0].steps[0].outcome = "ready"`                                                                                     | `no-outcome`       |
