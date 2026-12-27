# ADR 0013: Format 3 schema boundary

Status: accepted

## Context

Source and resolved maps share meaning and require different geometry.

## Decision

Use the generic source schema as the semantic kernel. Resolved schemas extend it with geometry. Source maps reject geometry. JSON Schemas describe input, while runtime parsing applies defaults and checks layer references. See [Format](../FORMAT.md) for field rules and [Architecture](../ARCHITECTURE.md#5-contracts) for API status.

## Reason

One shared schema avoids drift and catches misplaced geometry.

## Cost

Layer lookup and other semantic checks need runtime data.
