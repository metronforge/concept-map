# ADR 0026: Authored annotations keep their geometry

Status: accepted

## Context

Hand drawings include positions for labels and repeated badges.

## Decision

Preserve authored annotations on complete hand geometry. Compute positions only for derived annotations. Local display refinement and diagnostics use the applicable occupied extents. See [ADR 0043](0043-placement-routing-and-geometry.md).

## Reason

A layout pass should preserve intentional positions.

## Cost

Authors resolve diagnosed contacts in fixed geometry or use the display fallback.
