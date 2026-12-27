# ADR 0018: Show changing values beside the story

Status: accepted

## Context

A reader needs to see values evolve through a run.

## Decision

Declare scalar or short-list variables in order. Fold hop `set` values through the current hop and keep the log separately. Highlight changes per step or hop and announce changed values. See [Format](../FORMAT.md) and [DOM](../DOM.md).

## Reason

The same fold supports stepping, replay and server rendering.

## Cost

A scenario declares variables before it uses them and complex structures need a separate renderer.
