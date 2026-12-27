# ADR 0002: The player takes a resolved map

Status: accepted

## Context

Hosts may author maps with domain-specific references. The player needs plain geometry and text.

## Decision

Resolve host references outside the library. Validate the player input with `ResolvedMapSchema`. Layout also accepts source maps under [ADR 0011](0011-source-map-and-layout.md).

## Reason

The player can render the same map on the server and in the browser.

## Cost

A host supplies its own authored-format adapter.
