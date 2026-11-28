# ADR 0026: preserve clear authored annotations during refinement

Status: accepted; implemented in [the annotation fix](https://github.com/metronforge/concept-map/pull/98)
and [the anchor fix](https://github.com/metronforge/concept-map/pull/102).

## Context

Refinement measures text with real fonts. It used to place every arrow label
and step number again, even when its authored position was clear. On a map
without saved measurements, it also assumed a font-table size for each label
and shifted its anchor while replacing that estimate.

## Decision

Keep a label or step number at its re-measured position when the independent
contact check calls it clear. Only annotations with tight or defect contacts
enter placement; kept annotations remain obstacles. Apply this rule to both
hand drawings and automatically laid-out maps, without a provenance flag.

For a map without saved measurements, do not shift a label anchor while taking
the first real measurement; record that measurement instead. On later
refinements, adjust the anchor by the difference from the saved measurement so
the label centre stays in place as its font changes. Contact placement may
still move an anchor after either measurement.

## Consequences

Clear annotations on hand drawings retain their intended positions. Automatic
layouts use the same check, while contacts can still cause placement. The
resolved map format and public API do not change; measurement metadata already
provides the reference for later refinements.
