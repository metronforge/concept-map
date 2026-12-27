# ADR 0015: Measure what consumers download

Status: accepted

## Context

Consumers can import independently usable entries.

## Decision

Set gzip budgets per consumer with its real dependencies. Keep layout engines and optional stages separately loaded. Use Zod Mini internally and keep the shared Zod 4 peer boundary. Measure the static entry with its real dependencies and each optional stage separately. Schema consumers compose with Mini helpers and inspect error issues. See [Architecture](../ARCHITECTURE.md#8-budgets).

## Reason

A package total hides costs paid by particular consumers.

## Cost

Each supported entry needs a separate measurement.
