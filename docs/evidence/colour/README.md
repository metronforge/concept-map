# Colour findings and palette measurements

The raw catalogue and its original research scripts are preserved on
`archive/colour-catalogue-140`, commit `040827a`. They are deliberately excluded
from this branch. The frozen book inputs record stylesheet and map hashes in
`book-input/provenance.json`; the site checkout was read only. These are source
colour measurements, not a deployed-site or browser-cascade audit.

## Reproduce

From the repository root, restore only the archived inputs to the ignored cache:

```sh
mkdir -p .cache/colour/archive
git archive 040827a docs/evidence/colour/catalogue/book-input | tar -x -C .cache/colour/archive
npm run build
node scripts/colour-findings.mjs --check
node scripts/colour-palette.mjs --check
node scripts/colour-palette-comparison.mjs --check
npm run size
```

Omit `--check` to update the corresponding summary, never the raw catalogue.
`scripts/colour-findings.mjs` reproduces every number in the two tables below
and the default defect. It reads the archived book inputs and current local
examples and CSS. To inspect historical raw rows, use `git show
040827a:docs/evidence/colour/catalogue/patterns/opaque.md` and
`git show 040827a:docs/evidence/colour/catalogue/patterns/layers.md`.
The archive also holds the painted-state reports and their reproduction scripts;
those broader research inventories are not required by these summaries.

## Counted findings

Counts are role-pair cases repeated across map, host and theme contexts, not
independent colours, readers or visible-object counts. Local includes defaults,
standalone examples and comparison hosts; light and dark reuse the same colours
because these hosts have no dark override. Book themes have separate colours.
Lane text is checked against its 6% layer / 94% background fill in encoded sRGB.

| Context                          | Finding                                     | Affected cases |
| -------------------------------- | ------------------------------------------- | -------------- |
| book light                       | layer–accent hard                           | 18 out of 82   |
| book light                       | layer–accent advice only                    | 16 out of 82   |
| book light                       | layer–accent hard only under simulation     | 18 out of 82   |
| book light                       | layer–accent hard under protanopia alone    | 0 out of 82    |
| book light                       | layer–accent hard under deuteranopia alone  | 18 out of 82   |
| book light                       | layer–accent hard under tritanopia alone    | 0 out of 82    |
| book light                       | layer–layer hard                            | 41 out of 123  |
| book light                       | layer–layer advice only                     | 25 out of 123  |
| book light                       | layer–layer hard only under simulation      | 39 out of 123  |
| book light                       | layer–layer hard under protanopia alone     | 0 out of 123   |
| book light                       | layer–layer hard under deuteranopia alone   | 10 out of 123  |
| book light                       | layer–layer hard under tritanopia alone     | 25 out of 123  |
| book light                       | lane text below 4.5:1                       | 0 out of 67    |
| book light                       | opaque role contrast below its minimum      | 0 out of 348   |
| book light                       | contexts with more than six declared layers | 0 out of 23    |
| local (including defaults) light | layer–accent hard                           | 21 out of 21   |
| local (including defaults) light | layer–accent advice only                    | 0 out of 21    |
| local (including defaults) light | layer–accent hard only under simulation     | 21 out of 21   |
| local (including defaults) light | layer–accent hard under protanopia alone    | 0 out of 21    |
| local (including defaults) light | layer–accent hard under deuteranopia alone  | 0 out of 21    |
| local (including defaults) light | layer–accent hard under tritanopia alone    | 21 out of 21   |
| local (including defaults) light | layer–layer hard                            | 3 out of 3     |
| local (including defaults) light | layer–layer advice only                     | 0 out of 3     |
| local (including defaults) light | layer–layer hard only under simulation      | 0 out of 3     |
| local (including defaults) light | layer–layer hard under protanopia alone     | 0 out of 3     |
| local (including defaults) light | layer–layer hard under deuteranopia alone   | 0 out of 3     |
| local (including defaults) light | layer–layer hard under tritanopia alone     | 0 out of 3     |
| local (including defaults) light | lane text below 4.5:1                       | 0 out of 3     |
| local (including defaults) light | opaque role contrast below its minimum      | 0 out of 186   |
| local (including defaults) light | contexts with more than six declared layers | 0 out of 18    |
| book dark                        | layer–accent hard                           | 8 out of 82    |
| book dark                        | layer–accent advice only                    | 10 out of 82   |
| book dark                        | layer–accent hard only under simulation     | 8 out of 82    |
| book dark                        | layer–accent hard under protanopia alone    | 0 out of 82    |
| book dark                        | layer–accent hard under deuteranopia alone  | 0 out of 82    |
| book dark                        | layer–accent hard under tritanopia alone    | 8 out of 82    |
| book dark                        | layer–layer hard                            | 21 out of 123  |
| book dark                        | layer–layer advice only                     | 49 out of 123  |
| book dark                        | layer–layer hard only under simulation      | 19 out of 123  |
| book dark                        | layer–layer hard under protanopia alone     | 3 out of 123   |
| book dark                        | layer–layer hard under deuteranopia alone   | 6 out of 123   |
| book dark                        | layer–layer hard under tritanopia alone     | 10 out of 123  |
| book dark                        | lane text below 4.5:1                       | 0 out of 67    |
| book dark                        | opaque role contrast below its minimum      | 0 out of 348   |
| book dark                        | contexts with more than six declared layers | 0 out of 23    |
| local (including defaults) dark  | layer–accent hard                           | 21 out of 21   |
| local (including defaults) dark  | layer–accent advice only                    | 0 out of 21    |
| local (including defaults) dark  | layer–accent hard only under simulation     | 21 out of 21   |
| local (including defaults) dark  | layer–accent hard under protanopia alone    | 0 out of 21    |
| local (including defaults) dark  | layer–accent hard under deuteranopia alone  | 0 out of 21    |
| local (including defaults) dark  | layer–accent hard under tritanopia alone    | 21 out of 21   |
| local (including defaults) dark  | layer–layer hard                            | 3 out of 3     |
| local (including defaults) dark  | layer–layer advice only                     | 0 out of 3     |
| local (including defaults) dark  | layer–layer hard only under simulation      | 0 out of 3     |
| local (including defaults) dark  | layer–layer hard under protanopia alone     | 0 out of 3     |
| local (including defaults) dark  | layer–layer hard under deuteranopia alone   | 0 out of 3     |
| local (including defaults) dark  | layer–layer hard under tritanopia alone     | 0 out of 3     |
| local (including defaults) dark  | lane text below 4.5:1                       | 0 out of 3     |
| local (including defaults) dark  | opaque role contrast below its minimum      | 0 out of 186   |
| local (including defaults) dark  | contexts with more than six declared layers | 0 out of 18    |

Hard means worst OKLab distance below 0.04; advice only is 0.04 to below 0.06.
Simulation-only hard pairs pass the normal-vision hard band, but may fail under
several simulations. A failure under one simulation alone passes the hard band
under normal vision and both other simulations. No checker bands were changed.

Book lane text contrast fails in 0 out of 67 cases per theme. The main problem
is colour confusion: book layer–accent failures occur under deuteranopia alone
in light and tritanopia alone in dark. Many layer–layer hard failures also pass
normal vision. Normal text contrast therefore cannot stand in for these checks.

## Layer counts

Each source map is counted once. Used means referenced by nodes, lanes or
concept groups. Book fixtures are not counted again alongside source maps.

| Inventory   | Layers   | Range         | Affected maps |
| ----------- | -------- | ------------- | ------------- |
| examples    | declared | exactly 1     | 7 out of 10   |
| examples    | declared | exactly 2     | 3 out of 10   |
| examples    | declared | at most four  | 10 out of 10  |
| examples    | declared | more than six | 0 out of 10   |
| examples    | used     | exactly 1     | 7 out of 10   |
| examples    | used     | exactly 2     | 3 out of 10   |
| examples    | used     | at most four  | 10 out of 10  |
| examples    | used     | more than six | 0 out of 10   |
| book source | declared | exactly 1     | 2 out of 23   |
| book source | declared | exactly 2     | 2 out of 23   |
| book source | declared | exactly 3     | 6 out of 23   |
| book source | declared | exactly 4     | 8 out of 23   |
| book source | declared | exactly 5     | 4 out of 23   |
| book source | declared | exactly 6     | 1 out of 23   |
| book source | declared | at most four  | 18 out of 23  |
| book source | declared | more than six | 0 out of 23   |
| book source | used     | exactly 1     | 2 out of 23   |
| book source | used     | exactly 2     | 2 out of 23   |
| book source | used     | exactly 3     | 6 out of 23   |
| book source | used     | exactly 4     | 8 out of 23   |
| book source | used     | exactly 5     | 4 out of 23   |
| book source | used     | exactly 6     | 1 out of 23   |
| book source | used     | at most four  | 18 out of 23  |
| book source | used     | more than six | 0 out of 23   |

All examples and most book maps use at most four layers, making four-layer
separation the priority. The generator still measures the larger counts.

## Known default defect

The library fallback `#526a8a` and accent `#285bb5` have exactly one hard
checker defect, `indistinct`, and no others. The same defaults apply in both
modes. Their four distances, reproduced by `scripts/colour-findings.mjs`, are:

| Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst model |
| ----------- | ----------- | ------------ | ----------- | ----------- |
| 0.099688426 | 0.096414599 | 0.111558507  | 0.036455690 | tritanopia  |

A unit test pins this defect. Replacing the CSS defaults is separate work.

## Generated results and scope

[Palette measurements](palette.md), produced by `scripts/colour-palette.mjs`,
cover two through eight layers with and without one fixed layer, plus one-layer
fixed-accent fallback candidates. [Book comparison](palette-comparison.md),
produced by `scripts/colour-palette-comparison.mjs`, covers two through six
layers under all four vision models, with generated and exact book accents.
That script reads the same archived theme inputs. Gzip size comes from
`npm run size`; the colour entry has its own limit.

APCA was removed for licence reasons; WCAG contrast is the only contrast
measure. Lane-label rendering, CSS defaults and SVG remain unchanged. Combined
painted states and route-dependent token contrast are outside this task.
