# Generated palettes compared with book colours

Reproduce: `npm run build && node scripts/colour-palette-comparison.mjs`.
Check without writing: `node scripts/colour-palette-comparison.mjs --check`.
Inputs: frozen book theme colours from `archive/colour-catalogue-140` at
`040827a`. Restore them using [the findings reproduction command](README.md#reproduce);
source hashes remain in the archived `book-input/provenance.json`.
The public `./color` API supplies generated palettes. No CSS changes.

Each model column is the minimum distance over every layer–layer and
layer–accent pair under that model; the limiting pair can differ by column.
Worst ΔE is the minimum of all four columns. Values use final hex colours;
assertions use unrounded values. Larger distances mean greater separation.

For each count, enumerate every subset of the nine book layer ids, retaining
its existing accent. Select the subset with the largest worst ΔE (ties keep
source order). This is a stronger reference than selecting a failing map:
no subset of the current book palette at that count has a better worst pair.
The ids in the table identify the selected subset. These are synthetic subsets,
not counts of maps that use those exact colours. Equal colours on distinct ids
remain eligible. Generated ids follow the same ordered list in each run.

Generated rows either use the default blue accent or keep the book's exact
light/dark accent. Both generated variants beat the strongest book subset at
every count from two through six, and all 20 generated themes have no hard
checker defects. This compares separation, not painted states or lane-text
contrast; fixed accents are checked against the generator's default bases.

| Layers | Theme | Palette                | Accent  | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Layer ids                                      |
| ------ | ----- | ---------------------- | ------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ---------------------------------------------- |
| 2      | light | best book subset       | #ad4f0d | 0.168728452 | 0.136731141 | 0.110936681  | 0.087885662 | 0.087885662 | tritanopia   | runner, protocol                               |
| 2      | light | generated              | #0061be | 0.229498498 | 0.243308495 | 0.212485677  | 0.212477678 | 0.212477678 | tritanopia   | layer1, layer2                                 |
| 2      | light | generated, book accent | #ad4f0d | 0.238748222 | 0.215037983 | 0.184556958  | 0.250506197 | 0.184556958 | deuteranopia | layer1, layer2                                 |
| 2      | dark  | best book subset       | #f08a3c | 0.150948835 | 0.115744675 | 0.081334169  | 0.111238779 | 0.081334169 | deuteranopia | runner, protocol                               |
| 2      | dark  | generated              | #65a7fa | 0.186396642 | 0.176146839 | 0.144390788  | 0.149483201 | 0.144390788 | deuteranopia | layer1, layer2                                 |
| 2      | dark  | generated, book accent | #f08a3c | 0.206208229 | 0.192342589 | 0.163029955  | 0.155332454 | 0.155332454 | tritanopia   | layer1, layer2                                 |
| 3      | light | best book subset       | #ad4f0d | 0.096760386 | 0.056436309 | 0.048919980  | 0.067142636 | 0.048919980 | deuteranopia | runner, server, page                           |
| 3      | light | generated              | #0061be | 0.169216253 | 0.152723037 | 0.135025740  | 0.155661842 | 0.135025740 | deuteranopia | layer1, layer2, layer3                         |
| 3      | light | generated, book accent | #ad4f0d | 0.210961007 | 0.167592625 | 0.166742409  | 0.161292281 | 0.161292281 | tritanopia   | layer1, layer2, layer3                         |
| 3      | dark  | best book subset       | #f08a3c | 0.085359615 | 0.084987744 | 0.069503884  | 0.055116411 | 0.055116411 | tritanopia   | runner, server, protocol                       |
| 3      | dark  | generated              | #65a7fa | 0.151872061 | 0.148861498 | 0.117923199  | 0.119868973 | 0.117923199 | deuteranopia | layer1, layer2, layer3                         |
| 3      | dark  | generated, book accent | #f08a3c | 0.175545892 | 0.129651436 | 0.129891295  | 0.128887839 | 0.128887839 | tritanopia   | layer1, layer2, layer3                         |
| 4      | light | best book subset       | #ad4f0d | 0.102110528 | 0.061751368 | 0.041312806  | 0.039601898 | 0.039601898 | tritanopia   | client, server, page, app                      |
| 4      | light | generated              | #0061be | 0.156919975 | 0.139087794 | 0.114808904  | 0.113704161 | 0.113704161 | tritanopia   | layer1, layer2, layer3, layer4                 |
| 4      | light | generated, book accent | #ad4f0d | 0.182604389 | 0.126611553 | 0.140159746  | 0.124394269 | 0.124394269 | tritanopia   | layer1, layer2, layer3, layer4                 |
| 4      | dark  | best book subset       | #f08a3c | 0.085359615 | 0.042278013 | 0.049296862  | 0.055116411 | 0.042278013 | protanopia   | runner, server, browser, protocol              |
| 4      | dark  | generated              | #65a7fa | 0.145797891 | 0.137326337 | 0.130083194  | 0.103253862 | 0.103253862 | tritanopia   | layer1, layer2, layer3, layer4                 |
| 4      | dark  | generated, book accent | #f08a3c | 0.152804770 | 0.115422484 | 0.118499477  | 0.118835923 | 0.115422484 | protanopia   | layer1, layer2, layer3, layer4                 |
| 5      | light | best book subset       | #ad4f0d | 0.085679884 | 0.056436309 | 0.038866970  | 0.032104987 | 0.032104987 | tritanopia   | runner, server, page, app, protocol            |
| 5      | light | generated              | #0061be | 0.129044142 | 0.110917375 | 0.097533816  | 0.092163855 | 0.092163855 | tritanopia   | layer1, layer2, layer3, layer4, layer5         |
| 5      | light | generated, book accent | #ad4f0d | 0.154300884 | 0.098991492 | 0.128368329  | 0.103118954 | 0.098991492 | protanopia   | layer1, layer2, layer3, layer4, layer5         |
| 5      | dark  | best book subset       | #f08a3c | 0.073996191 | 0.033547710 | 0.042343935  | 0.025724854 | 0.025724854 | tritanopia   | runner, server, page, browser, fail            |
| 5      | dark  | generated              | #65a7fa | 0.146900495 | 0.112168550 | 0.103491040  | 0.106169197 | 0.103491040 | deuteranopia | layer1, layer2, layer3, layer4, layer5         |
| 5      | dark  | generated, book accent | #f08a3c | 0.102975091 | 0.088654585 | 0.087977833  | 0.101571389 | 0.087977833 | deuteranopia | layer1, layer2, layer3, layer4, layer5         |
| 6      | light | best book subset       | #ad4f0d | 0.064345627 | 0.044593131 | 0.015610655  | 0.032104987 | 0.015610655 | deuteranopia | runner, server, page, app, protocol, fail      |
| 6      | light | generated              | #0061be | 0.154827853 | 0.106615761 | 0.102335472  | 0.097306530 | 0.097306530 | tritanopia   | layer1, layer2, layer3, layer4, layer5, layer6 |
| 6      | light | generated, book accent | #ad4f0d | 0.130524311 | 0.085375224 | 0.070091223  | 0.080962165 | 0.070091223 | deuteranopia | layer1, layer2, layer3, layer4, layer5, layer6 |
| 6      | dark  | best book subset       | #f08a3c | 0.073996191 | 0.033547710 | 0.022466342  | 0.025724854 | 0.022466342 | deuteranopia | runner, server, page, browser, protocol, fail  |
| 6      | dark  | generated              | #65a7fa | 0.138644124 | 0.087231180 | 0.091771443  | 0.090254202 | 0.087231180 | protanopia   | layer1, layer2, layer3, layer4, layer5, layer6 |
| 6      | dark  | generated, book accent | #f08a3c | 0.094142041 | 0.083894982 | 0.076821526  | 0.077290646 | 0.076821526 | deuteranopia | layer1, layer2, layer3, layer4, layer5, layer6 |

## Four layers first

All 10 examples and 18 of 23 book maps use at most four layers. At four layers,
the strongest book subset reaches 0.039601898 light and 0.042278013 dark.
Generated defaults reach 0.113704161 and 0.103253862; keeping the book accent
reaches 0.124394269 and 0.115422484. All exceed the 0.06 advice boundary under
every vision model. The original 4/6/8-layer prototype targets and fixed-layer
cases remain in [the palette measurements](palette.md).

The [counted opaque findings](README.md#counted-findings) show layer–accent
hard confusion in 18 of 82 light cases (deuteranopia alone) and 8 of 82 dark
cases (tritanopia alone). Layer–layer hard confusion affects 41 of 123 light
and 21 of 123 dark cases; 39 and 19 respectively pass the normal-vision hard
band. Lane-text contrast fails in 0 of 67 book cases per theme. Counts describe
role pairs repeated across maps, not independent colours or people.

The existing search already scores all four models and spreads lightness as
well as hue. These results require no further grid, hue-window or threshold
change. Catalogue expansion stops here by the author's decision; combined
paint states and route-dependent token contrast remain outside this report.
