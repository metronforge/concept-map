# ADR 0002: each scenario describes one run

Status: accepted

## Context

An action can have several possible results. In
[auto-waiting](../../corpus/auto-waiting.cmp), a button can become visible
before a timeout or stay hidden. To animate a specific attempt, the player
needs to know which result occurred and what changed at each step.

## Decision

Keep the alternatives on the operation as outcomes. Each scenario
describes a finite sequence of attempts from a particular starting state.
The interpreter checks preconditions and outcome guards on that run.
A step may specify the expected outcome and must name an unguarded
outcome to select it.

Expand `repeat N` into N copies before execution. Each copy runs against
the state left by earlier steps. Record the start state, the outcome and
changes of each step, the resulting states and the end reached in a trace.

Use executability as the main check. [`concept-map check`](../DSL.md#tools)
runs each scenario and reports the first failing step or an unmet end
condition. Corpus scenarios must reach a declared end.

## Consequences

In the timeout scenario, `repeat 2` produces two “Hidden, retry” trace
entries that share one arrow. The successful click after a delay uses
the same operations in a separate scenario.

A passing check establishes that the described runs are possible under
the model. Other paths through its outcomes need their own examples.
