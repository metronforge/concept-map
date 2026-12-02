# Persistent failure paint: examples/frameworks/svelte/local-light

Opaque input: `examples/frameworks/svelte/local-light.md` (SHA-256 `1f9c95d7d1ebf0014973afb95365640159f9828bab3824c57924ea891b19bffd`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/frameworks/svelte/index.html` SHA-256: `b28bed95a163dc6c593f376260fa06f1cd3db9199197521cf944f3014522d3e4`.

Failure input: `#526a8a`. Normal failure text and strokes use the failure colour. Ghosts restore foreground text and border strokes; text and tag retain their ghost opacities. RGB compositing uses encoded sRGB without hex rounding. See README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                  | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Normal ratio (ghost rows) | Ghost < normal |
| --------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | ------------------------- | -------------- |
| normal text           | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 4.5     | pass   | 77.664366                  | —                         | —              |
| ghost text            | 0.667686275, 0.669176471, 0.673647059 | 1.000000000, 1.000000000, 1.000000000 | 2.305910260 | 2       | pass   | 45.496145                  | 5.544734635               | pass           |
| normal tag            | 0.400000000, 0.400000000, 0.400000000 | 1.000000000, 1.000000000, 1.000000000 | 5.741836481 | 4.5     | pass   | 78.752109                  | —                         | —              |
| ghost tag             | 0.820000000, 0.820000000, 0.820000000 | 1.000000000, 1.000000000, 1.000000000 | 1.525534804 | 2       | hard   | 24.403518                  | 5.741836481               | pass           |
| normal stroke inside  | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 3       | pass   | 77.664366                  | —                         | —              |
| ghost stroke inside   | 0.705882353, 0.721568627, 0.745098039 | 1.000000000, 1.000000000, 1.000000000 | 1.992334885 | 1.3     | pass   | 38.563806                  | 5.544734635               | pass           |
| normal stroke outside | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 3       | pass   | 77.664366                  | —                         | —              |
| ghost stroke outside  | 0.705882353, 0.721568627, 0.745098039 | 1.000000000, 1.000000000, 1.000000000 | 1.992334885 | 1.3     | pass   | 38.563806                  | 5.544734635               | pass           |
