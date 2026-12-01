# Lane labels in the text colour with a layer swatch

Issue: [#141](https://github.com/metronforge/concept-map/issues/141). Read first: [ADR 0030](../adr/0030-perceptual-colour.md) and AGENTS.md. Independent of the colour palette task.

## Goal

Lane labels are drawn in the layer colour today, so their contrast depends on the host's colour, and a layer is shown only by a thin outline and a 6% tint. Thin lines carry colour poorly: two layers that differ enough on a large area can look the same on a 2 px border, especially for readers with a colour vision deficiency. Draw lane labels in the text colour and show the layer colour on a small filled swatch before the label, so colour sits on an area and text contrast no longer depends on the layer.

## Change

- `.lane text`: `fill: var(--cmap-fg)` instead of `var(--c)`. Ghost lanes keep the muted colour and opacity they have now.
- Add a swatch to each lane in `src/render/svg.ts`: a rounded square of about one cap height (≈ 8×8 units, `rx` 2) filled with `var(--c)`, placed before the label on the same baseline; the label moves right by the swatch width plus a gap. Class `swatch`. Ghost lanes: swatch at the ghost opacity.
- Update `src/render/positions.ts` (and the label-fitting width, if lanes reserve label space) so the label, the swatch and their gap never cross the lane edge at any width, including 390 px.
- `docs/CSS.md`: lane labels use `--cmap-fg`; the layer colour is on the swatch, outline and tint. No new custom property.

## Measure

- Lane label contrast against the lane fill on today's light defaults and on the book colours: before and after (it must be at least 4.5:1 after).
- Resolved maps and the layout quality baseline: unchanged (the swatch is drawn inside the existing label space or the label space grows; say which and why).

## Checks

- `npm run verify` every iteration; browser specs for lanes and labels in Chromium; full Chromium suite before `DONE`.
- Visual acceptance per AGENTS.md: the drawing changes, so before/after pictures of the examples with lanes, light and dark theme, 1280 px and 390 px, saved outside the repository; paths in the report.
- Server rendering and hydration produce identical markup.

## Limits

- No format or public API change. No new custom property.
- Size limits: server render and player may grow only within their current margin.
- Do not touch `src/color/` (issue #140 runs in parallel).

## Author decisions

- If the swatch makes labels crowd narrow lanes and a fix needs more lane height, stop and report with pictures.

## Pull request

Type `fix`: lane labels could fail text contrast with host colours. Plain title, for example "fix: draw lane labels in the text colour with a layer swatch". Changelog block per AGENTS.md.
