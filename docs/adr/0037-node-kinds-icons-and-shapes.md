# ADR 0037: Node kinds, icons and shapes

Status: accepted

## Context

Readers need cues for the role of each box.

## Decision

Use map-declared node kinds and outline icons with the optional shapes in [Format](../FORMAT.md). Keep the layer outline, apply kind colour to icons and include the icon in occupied geometry. All additions are optional in format 3.

## Reason

A map can show roles and state symbols using both shape and text. Icons are data, and the core holds behaviour. Maps supply their own icons, and 2.0 removes the deprecated built-ins ([#596](https://github.com/metronforge/concept-map/issues/596)).

## Cost

The box must reserve room for its icon and title.
