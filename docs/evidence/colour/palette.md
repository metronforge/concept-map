# Generated palette distances

Reproduce: `npm run build && node scripts/colour-palette.mjs`.
Check without writing: `node scripts/colour-palette.mjs --check`.
This measures the public `./color` palette API. Measure its combined generator,
checker and CSS serializer gzip with `npm run size` (the colour entry).

Each distance is the minimum across all layer–layer and layer–accent pairs,
under normal vision and the three Machado simulations, after hex rounding.
Fixed colours are retained, including their spelling. Both themes keep all
text and line contrast requirements. These 28 cases have no hard defects;
seven and eight layers still receive the layer-count advice.

| Layers | Theme | Fixed layer1 | Worst distance | Vision       | Limiting pair                 | Hard defects |
| ------ | ----- | ------------ | -------------- | ------------ | ----------------------------- | ------------ |
| 2      | light | none         | 0.212477678    | tritanopia   | layers.layer2 / accent        | 0            |
| 2      | light | #753646      | 0.194331536    | protanopia   | layers.layer1 / layers.layer2 | 0            |
| 2      | dark  | none         | 0.144390788    | deuteranopia | layers.layer1 / accent        | 0            |
| 2      | dark  | #daa4b2      | 0.117615133    | protanopia   | layers.layer1 / accent        | 0            |
| 3      | light | none         | 0.135025740    | deuteranopia | layers.layer1 / accent        | 0            |
| 3      | light | #753646      | 0.144214762    | protanopia   | layers.layer1 / layers.layer2 | 0            |
| 3      | dark  | none         | 0.117923199    | deuteranopia | layers.layer3 / accent        | 0            |
| 3      | dark  | #daa4b2      | 0.117615133    | protanopia   | layers.layer1 / accent        | 0            |
| 4      | light | none         | 0.113704161    | tritanopia   | layers.layer3 / accent        | 0            |
| 4      | light | #753646      | 0.114423220    | tritanopia   | layers.layer2 / layers.layer3 | 0            |
| 4      | dark  | none         | 0.103253862    | tritanopia   | layers.layer3 / accent        | 0            |
| 4      | dark  | #daa4b2      | 0.109387236    | tritanopia   | layers.layer2 / layers.layer3 | 0            |
| 5      | light | none         | 0.092163855    | tritanopia   | layers.layer5 / accent        | 0            |
| 5      | light | #753646      | 0.094079596    | tritanopia   | layers.layer2 / accent        | 0            |
| 5      | dark  | none         | 0.103491040    | deuteranopia | layers.layer1 / accent        | 0            |
| 5      | dark  | #daa4b2      | 0.094597420    | deuteranopia | layers.layer4 / layers.layer5 | 0            |
| 6      | light | none         | 0.097306530    | tritanopia   | layers.layer6 / accent        | 0            |
| 6      | light | #753646      | 0.087708292    | tritanopia   | layers.layer5 / accent        | 0            |
| 6      | dark  | none         | 0.087231180    | protanopia   | layers.layer3 / layers.layer5 | 0            |
| 6      | dark  | #daa4b2      | 0.075726567    | deuteranopia | layers.layer4 / layers.layer6 | 0            |
| 7      | light | none         | 0.079455692    | deuteranopia | layers.layer2 / layers.layer7 | 0            |
| 7      | light | #753646      | 0.085920508    | protanopia   | layers.layer2 / layers.layer5 | 0            |
| 7      | dark  | none         | 0.077058335    | tritanopia   | layers.layer4 / layers.layer6 | 0            |
| 7      | dark  | #daa4b2      | 0.068914507    | tritanopia   | layers.layer5 / layers.layer6 | 0            |
| 8      | light | none         | 0.066233277    | deuteranopia | layers.layer1 / layers.layer8 | 0            |
| 8      | light | #753646      | 0.064687044    | deuteranopia | layers.layer1 / layers.layer8 | 0            |
| 8      | dark  | none         | 0.069343370    | deuteranopia | layers.layer1 / layers.layer4 | 0            |
| 8      | dark  | #daa4b2      | 0.067501296    | protanopia   | layers.layer5 / layers.layer6 | 0            |

## Fixed-accent fallback candidates

The one-layer search also accepts an exact host accent, without gamut mapping
or changing its hex spelling. Its measured OKLCH hue sets the exclusion window;
`accentHue` controls only generated accents. The light case uses today's library
CSS accent; the dark case fixes the generated dark accent. These are candidates
for a later CSS change, not new CSS defaults. Both pass all hard checker rules.

| Theme | Fixed accent | Generated fallback | Worst distance | Vision       | Hard defects |
| ----- | ------------ | ------------------ | -------------- | ------------ | ------------ |
| light | #285bb5      | #511902            | 0.276083531    | deuteranopia | 0            |
| dark  | #65a7fa      | #d88015            | 0.278158602    | deuteranopia | 0            |

## Decisions taken

The opaque catalogue counts at most four used layers in 18 out of 23 book maps
and 10 out of 10 examples. Four-layer separation therefore has priority.
Layer–accent hard failures affect 18 out of 82 book light pairs under
deuteranopia alone and 8 out of 82 dark pairs under tritanopia alone. The
search scores all four vision models; hue spacing alone cannot protect them.

The prescribed light grid reached only 0.097589603 for four layers in the
previous experiment, below the 0.102 target. Reducing accent chroma alone
reaches 0.097632280. Add L=0.30 to the light grid, retaining every original
candidate and the dark grid. This reaches all six prototype targets without
changing the hue exclusion, contrast rules or distance bands. Three coordinate
sweeps start with greedy selection; strict improvements keep tie handling
deterministic. Offsets rotate in four-degree steps along the allowed 280° arc.

The prescribed light accent is outside sRGB (red channel -0.038038226).
For accents only, reduce chroma by 24 bisection steps at the requested hue
and lightness until in gamut, then round to hex. The default accents become
light #0061be and dark #65a7fa. Layer candidates outside gamut are rejected,
not mapped. Each score and contrast test uses the final hex channels.

A fixed host colour can still conflict or have low contrast. The generator
preserves it; the checker remains responsible for reporting such defects.
These generated roles do not change CSS defaults, drawing, lane text or
painted-state findings. Catalogue expansion has stopped by the author's decision.
See [the book comparison](palette-comparison.md) for all four vision models
at 2–6 layers, with generated and exact book accents.
