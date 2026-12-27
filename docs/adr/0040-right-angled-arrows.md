# ADR 0040: Route right-angled arrows together

Status: accepted

## Context

Slanted edges and overlapping return lines obscure the flow.

## Decision

Use a shared right-angled routing stage for supported automatically placed drawings. Compare fully checked candidates and let existing geometry pass when no better candidate qualifies. See [ADR 0043](0043-placement-routing-and-geometry.md).

## Reason

Joint routing can avoid contacts missed by an edge-by-edge choice.

## Cost

The search is bounded, and some routes keep their earlier geometry.
