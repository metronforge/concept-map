# ADR 0001: keep five concepts in the kernel

Status: accepted

## Context

The [kitchen](../../corpus/kitchen.cmp) needs cooks with different skills.
The [Playwright model](../../stdlib/playwright.cmp) needs a timer and a
locator. Giving each of these its own language construct would make the
parser and interpreter depend on the subject of each map.

## Decision

Use five concepts to describe an executable process.

- An **entity** has identity.
- A **value** is immutable data without identity.
- A **property** holds a typed value or a link on an entity.
- An **operation** checks preconditions and applies effects to properties
  of one or more entities.
- **Order** constrains which actions must precede others. Independent
  actions can run in parallel lanes.

Extend the [kernel](../DSL.md#kernel) only when these concepts cannot
express a necessary part of a process. Keep derived concepts in model
declarations and the standard library. Use annotations for presentation.

## Consequences

The kitchen can require `fries in c.skills` using a set and a precondition.
The Playwright model can give a timer a state and a locator a link to an
element. Both use the same rules for reading and assigning properties.

Authors spell out the facts a step depends on. Changing the view or
adding a caption leaves those facts and the effects of the step intact.
