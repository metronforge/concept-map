# ADR 0006: Maps declare their own layers

Status: accepted

## Context

Different maps use different layer names.

## Decision

Format 3 declares layers by ID with labels. Nodes, lanes and concept groups use those IDs. Hosts style `--cmap-layer-<id>` with a neutral fallback. Root `id` and `deeper` use the shared [format](../FORMAT.md).

## Reason

Any host can use its own vocabulary and theme.

## Cost

Hosts using an older format translate it in their adapters.
