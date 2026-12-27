# ADR 0011: Source maps and resolved maps

Status: accepted

## Context

Authors can describe meaning without placing every object.

## Decision

Accept geometry-free source data for layout. Rendering and playback use resolved geometry. Keep complete authored geometry. The [format](../FORMAT.md) and [layout API](../LAYOUT.md) define both boundaries.

## Reason

Hosts can lay a map out at build time or when it is displayed.

## Cost

Source maps need a layout engine before playback.
