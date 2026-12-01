# ADR 0030: perceptual colour roles, palettes and colour checks

Status: accepted (approved by the author by merging the pull request that set
this status). The author chose a generator in the library, and WCAG 2 as the
hard norm with APCA for information only; the ghost rules were delegated.

## Context

The library leaves colour to the host. Every layer falls back to one neutral
colour, and nothing checks the colours a host supplies. Three failures follow:

- two layers can look the same, for everyone or for readers with a colour
  vision deficiency (about 8% of men);
- a layer can share the accent's hue, so the current step stops standing out,
  which defeats the purpose of the animation;
- lane labels are drawn in the layer colour, so text contrast depends on the
  host's choice.

There is no dark default either; hosts derive dark colours by hand.

A prototype (OKLCH, WCAG 2 contrast, Machado et al. 2009 simulation,
distance in OKLab) measured what is achievable on the default backgrounds:

| Layers | Worst pair, light | Worst pair, dark |
| -----: | ----------------: | ---------------: |
|      4 |             0.102 |            0.102 |
|      6 |             0.063 |            0.075 |
|      8 |             0.055 |            0.056 |

"Worst pair" is the smallest OKLab distance between two layers, or between a
layer and the accent, under normal vision and each of protanopia,
deuteranopia and tritanopia. Lines had to keep 3:1 against the node fill.

Findings that shape the decision:

- With equal lightness and chroma, hue alone separates only 3–4 layers under
  simulation. A small lightness spread is needed beyond that.
- On white, 3:1 for lines caps lightness at about 0.61 OKLCH. Yellows and
  greens become olive. Requiring 4.5:1 for layer-coloured text pushes all
  layers darker still and makes the palette muddy.
- Thin strokes carry colour poorly: pairs that pass the distance threshold
  are hard to tell apart on a 2 px border. Layer identity needs area.
- A thick accent stroke with a tinted fill stays distinct under all three
  simulations.

## Decision

**Roles.** Colours have roles, ordered by salience:

1. neutral base: background, node fill, text, borders;
2. layers: categorical, muted, roughly equal in salience;
3. accent: one saturated colour reserved for the current step.

No layer may compete with the accent. The accent's hue is kept out of the
layer hues.

**Perceptual space.** The library works in OKLCH and measures distance in
OKLab. Colours are emitted as sRGB hex for compatibility.

**Contrast.** WCAG 2.2 is the hard norm: 4.5:1 for text (1.4.3), 3:1 for
lines and marks that carry meaning (1.4.11). APCA Lc values are reported for
information only, because WCAG 3 is a draft.

**Not colour alone (1.4.1).** Every layer keeps a text label. Lane labels
use the text colour; the layer colour moves to marks with area (lane tint,
swatch). This removes the 4.5:1 constraint from layer colours.

**Distinguishability.** Layers must differ pairwise, and from the accent, by
at least 0.06 in OKLab under normal vision and each simulated deficiency
(Machado severity 1.0). Below 0.04 is a hard defect. More than six layers is
reported, because the threshold cannot then be guaranteed.

**Ghost elements.** Ghost nodes, edges and lanes are intentionally muted and
are exempt from the WCAG thresholds, as inactive content. They keep two
rules instead:

- a floor, so the structure stays visible on a phone in daylight: text at
  least 2:1, lines at least 1.3:1;
- an order: for each kind of mark, contrast of ghost < normal ≤ current.

**Palette generator.** `palette()` assigns a colour to each layer for a light
and a dark theme. Hues are spread evenly outside the accent's window;
lightness and chroma are then chosen from a small grid to maximise the worst
pair. The search is deterministic. Colours the host fixes are kept and the
rest are fitted around them.

**Checker.** `checkColors()` returns defects, hard or advisory, like the
layout `check()`. With `strict`, a hard defect throws `ColorError`.

**Packaging.** A new entry point `./color` in the core: no DOM, no Zod, its
own size limit. The player and the root entry do not import it. Its output is
CSS custom properties, so runtime rendering stays CSS-only.

## Consequences

- Hosts can get a checked palette for both themes without colour expertise,
  or check their own.
- Lane labels change colour (visible change); a lane swatch is added.
- The book can keep its colours and run the checker on them.
- Not decided here: semantic colour names for concepts (for example red for
  failure) and a colour tab on nodes. Both wait for measurements on the book
  maps.

## References

- WCAG 2.2, success criteria 1.4.1, 1.4.3, 1.4.11.
- Björn Ottosson, "A perceptual color space for image processing" (OKLab), 2020.
- G. M. Machado, M. M. Oliveira, L. A. F. Fernandes, "A physiologically-based
  model for simulation of color vision deficiency", IEEE TVCG 15(6), 2009.
- C. Gramazio, D. Laidlaw, K. Schloss, "Colorgorical: creating discriminable
  and preferable color palettes for information visualization", IEEE TVCG
  23(1), 2017.
