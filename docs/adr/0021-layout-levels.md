# ADR 0021: Choose how much placement to author

Status: accepted

## Context

Automatic drafts and carefully arranged stories need different amounts of control.

## Decision

Support engine placement, reading direction and other preferences, required relative placement, and fully authored geometry. Let a map combine compatible hints. See [Layout](../LAYOUT.md) and [ADR 0043](0043-placement-routing-and-geometry.md).

## Reason

Authors can express meaningful order and alignment without writing every coordinate.

## Cost

Constraints can conflict. Complete hand drawings keep all their coordinates and paths.
