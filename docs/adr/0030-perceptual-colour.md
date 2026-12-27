# ADR 0030: Use perceptual colour roles

Status: accepted

## Context

Readers need to distinguish layers and follow the current step.

## Decision

Use OKLCH for palette design, a neutral base, categorical layer hues and a distinct accent. Check contrast floors and the ghost, normal and current contrast order with the independent colour API. See [Colour](../COLOR.md).

## Reason

The separation keeps the structure and current step legible across themes.

## Cost

A small number of colours is easier to distinguish. More categories need labels or other marks.
