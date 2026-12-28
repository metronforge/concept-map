# ADR 0039: Arrow kinds carry meaning

Status: accepted

## Context

Arrows may have different roles in one map.

## Decision

Use optional `edgeKinds` with a label, line style and colour. Keep the kind colour on arrows and heads through playback states. A process can style an operation or one outcome. Geometry stays the same. Authors can show the used arrow kinds in a legend below the map. See [Format](../FORMAT.md).

## Reason

Line style and accessible text convey the role alongside colour.

## Cost

Authors choose styles that remain distinguishable in their theme.
