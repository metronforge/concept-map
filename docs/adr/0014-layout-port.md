# ADR 0014: Explicit engines and measurement

Status: accepted

## Context

Layout must work without a browser and support different engines.

## Decision

Validate references before placement and validate the result. Use optional dagre and ELK adapters through the measured layout port. Use committed font advances by default and allow injected measurement. Keep lane order and hand geometry. ELK uses native partitions and measured labels with real text. Dagre stacks lane groups and adjusts their routes. Both adapters support down and right direction without rotating text measurements. See [ADR 0043](0043-placement-routing-and-geometry.md).

## Reason

A fixed engine, version, input and measurer yields repeatable output.

## Cost

Font tables approximate browser glyphs and the adapters implement lanes differently.
