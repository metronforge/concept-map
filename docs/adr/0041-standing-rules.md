# ADR 0041: Check standing rules throughout a run

Status: accepted

## Context

Requirements only run when their operation is attempted.

## Decision

Check `rule` at initialization and after each complete step. A failure stops the scenario. See [the language reference](../dsl/REFERENCE.md).

## Reason

A process can require a fact to stay true between actions.

## Cost

The rule is tested in the runs that the author checks.
