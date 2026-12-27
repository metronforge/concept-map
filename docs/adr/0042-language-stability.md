# ADR 0042: what a stable process language promises

Status: accepted by the author on 26 Dec 2026. Issues #601 to #605. Builds on [ADR 0038](0038-dsl.md).
The language is preparing for stability. The author declares it stable after a release.

## Context

In [the trial](https://github.com/metronforge/concept-map/issues/567), four agents wrote ten processes with only the
installed package, and all ten files passed plain `check` on the first run. The trial also found five decisions
that cannot be made later without breaking files.

## Decision

1. **Reserve words for later expressions now.** `every`, `some`, `old`, `implies`, `if`, `then` and `else` cannot be names.
   `count`, `sum` and `all` stay free, because people use them as property names. A definition in the file wins over a
   built-in function that a later version adds.
   Why: line ends mean nothing in the language, so a new word could change how an old file is read.
   Cost: a file that uses one of the seven words as a name must rename it.
2. **In 1.x, a file that passed keeps passing with the same result.** New findings about it are warnings with exit code 0.
   Old forms are removed only in 2.0. Before that, a form works for one more version with a warning, and `fmt` rewrites
   it. Files have no version line.
   Why: an update of the package must not force people to repair their files.
   Cost: a mistake that a later 1.x version learns to find cannot fail the check.
3. **A step that names an outcome fails when the `when` of another outcome is also true.** An outcome without `when` stays
   the author's choice.
   Why: without a name this is already an error. In the trial, a coordinator that commits after one yes passed.
   Cost: guards must exclude each other, so an outcome for "everything else" repeats the other guards, negated.
4. **`start` keeps its meaning, but it cannot read what it sets.** All its values are read in the state before `start`. A
   value that reads a property set by the same `start` is an error.
   Why: the old value was used without a message. Another meaning would change results without an error.
   Cost: the author writes such a value out again.
5. **The promise has a stated limit.** It covers the grammar, the meaning, command names, options and exit codes, the JSON
   of `map` and `run`, and error kinds and codes. It does not cover the picture, step texts, the wording of messages or the
   functions and types of `./dsl`. `view states`, `actual`, `details`, `icon` declarations, `use`, `place` and `arrow` stay experimental.
   Why: the drawing must be free to improve, and the trial gave little or no evidence for the experimental forms.
   Cost: a test that compares pictures or texts can break in a minor version.

`check --all-orders` also fails now when no order reaches a declared `end`, or when it stops before it has tried
all orders. After the promise, these findings could only be warnings. Cost: a process too large for the check fails it.

One `start` or one step also fails now when it sets the same property of an instance twice, even to equal values (#612).
Why: the last value won without a message. Cost: common effects cannot give a value that an outcome then replaces.

A `refused` step requires exactly one false condition so that deleting the condition makes its test fail.
The author writes separate attempts when several conditions could block the same operation.
