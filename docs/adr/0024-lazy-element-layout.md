# ADR 0024: Load engines only for source maps

Status: accepted

## Context

Resolved and hand-placed maps can mount without placement.

## Decision

Pick and validate the active input first. The element loads the layout facade and the selected optional engine dynamically only for built-in source resolution. A host resolver can supply resolved data instead. Keep pure browser drawing refinement independent of engines.

## Reason

Resolved-map consumers pay only for playback and display.

## Cost

A caller of the built-in source path installs its chosen peer engine.
