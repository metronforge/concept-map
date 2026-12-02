# Ghost paint: examples/coffee/local-light

Opaque input: `examples/coffee/local-light.md` (SHA-256 `ba0df22944f114647fca272dfc012d5a59d4cc55aab30e5a0ab60f12982b5a3d`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`.

RGB channels are encoded sRGB in [0, 1]. Paint = opacity × foreground + (1 − opacity) × background, without hex rounding. Normal node text/stroke uses node fill inside and map background outside; a ghost node fills with map background. Lane normal text uses the 6% layer fill; ghost lane fill is absent. Each row checks its ghost floor and ghost < normal. See the README for scope.

| Mark                           | Source RGB                            | Ghost background RGB                  | Opacity | Painted RGB                           | Ghost ratio | Floor | Floor result | Normal ratio | Order result |
| ------------------------------ | ------------------------------------- | ------------------------------------- | ------- | ------------------------------------- | ----------- | ----- | ------------ | ------------ | ------------ |
| node text                      | 0.094117647, 0.145098039, 0.211764706 | 1.000000000, 1.000000000, 1.000000000 | 0.38    | 0.655764706, 0.675137255, 0.700470588 | 2.280388824 | 2     | pass         | 15.478352598 | pass         |
| node tag                       | 0.321568627, 0.380392157, 0.454901961 | 1.000000000, 1.000000000, 1.000000000 | 0.3     | 0.796470588, 0.814117647, 0.836470588 | 1.556781562 | 2     | hard         | 6.323708513  | pass         |
| edge stroke                    | 0.321568627, 0.380392157, 0.454901961 | 1.000000000, 1.000000000, 1.000000000 | 0.2     | 0.864313725, 0.876078431, 0.890980392 | 1.332071567 | 1.3   | pass         | 6.323708513  | pass         |
| node stroke (process), outside | 0.768627451, 0.796078431, 0.823529412 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.768627451, 0.796078431, 0.823529412 | 1.638045651 | 1.3   | pass         | 5.279496362  | pass         |
| node stroke (process), inside  | 0.768627451, 0.796078431, 0.823529412 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.768627451, 0.796078431, 0.823529412 | 1.638045651 | 1.3   | pass         | 5.279496362  | pass         |
