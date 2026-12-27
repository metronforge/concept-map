# ADR 0001: Pure core, object shell

Status: accepted

## Context

Maps cross the server and browser boundary as JSON.

## Decision

Keep maps, player state, frames and plans immutable. Put browser lifecycle and replaceable ports in the shell. Keep decisions in pure core functions. See [Architecture](../ARCHITECTURE.md#4-where-objects-where-functions-adr-0001).

## Reason

Pure decisions are easy to test and JSON keeps the same shape at both ends.

## Cost

The shell must wire events, ports and adapters explicitly.
