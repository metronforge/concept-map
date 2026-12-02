# Ghost paint: examples/frameworks/svelte/local-light

Opaque input: `examples/frameworks/svelte/local-light.md` (SHA-256 `1f9c95d7d1ebf0014973afb95365640159f9828bab3824c57924ea891b19bffd`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`.

RGB channels are encoded sRGB in [0, 1]. Paint = opacity × foreground + (1 − opacity) × background, without hex rounding. Normal node text/stroke uses node fill inside and map background outside; a ghost node fills with map background. Lane normal text uses the 6% layer fill; ghost lane fill is absent. Each row checks its ghost floor and ghost < normal. See the README for scope.

| Mark                          | Source RGB                            | Ghost background RGB                  | Opacity | Painted RGB                           | Ghost ratio | Floor | Floor result | Normal ratio | Order result |
| ----------------------------- | ------------------------------------- | ------------------------------------- | ------- | ------------------------------------- | ----------- | ----- | ------------ | ------------ | ------------ |
| node text                     | 0.125490196, 0.129411765, 0.141176471 | 1.000000000, 1.000000000, 1.000000000 | 0.38    | 0.667686275, 0.669176471, 0.673647059 | 2.305910260 | 2     | pass         | 16.098951262 | pass         |
| node tag                      | 0.400000000, 0.400000000, 0.400000000 | 1.000000000, 1.000000000, 1.000000000 | 0.3     | 0.820000000, 0.820000000, 0.820000000 | 1.525534804 | 2     | hard         | 5.741836481  | pass         |
| edge stroke                   | 0.400000000, 0.400000000, 0.400000000 | 1.000000000, 1.000000000, 1.000000000 | 0.2     | 0.880000000, 0.880000000, 0.880000000 | 1.315107030 | 1.3   | pass         | 5.741836481  | pass         |
| node stroke (client), outside | 0.705882353, 0.721568627, 0.745098039 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.705882353, 0.721568627, 0.745098039 | 1.992334885 | 1.3   | pass         | 5.544734635  | pass         |
| node stroke (client), inside  | 0.705882353, 0.721568627, 0.745098039 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.705882353, 0.721568627, 0.745098039 | 1.992334885 | 1.3   | pass         | 5.544734635  | pass         |
| node stroke (server), outside | 0.705882353, 0.721568627, 0.745098039 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.705882353, 0.721568627, 0.745098039 | 1.992334885 | 1.3   | pass         | 5.544734635  | pass         |
| node stroke (server), inside  | 0.705882353, 0.721568627, 0.745098039 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.705882353, 0.721568627, 0.745098039 | 1.992334885 | 1.3   | pass         | 5.544734635  | pass         |
| lane text (client)            | 0.400000000, 0.400000000, 0.400000000 | 1.000000000, 1.000000000, 1.000000000 | 0.6     | 0.640000000, 0.640000000, 0.640000000 | 2.516498233 | 2     | pass         | 5.125885872  | pass         |
