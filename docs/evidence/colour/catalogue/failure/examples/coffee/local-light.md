# Persistent failure paint: examples/coffee/local-light

Opaque input: `examples/coffee/local-light.md` (SHA-256 `ba0df22944f114647fca272dfc012d5a59d4cc55aab30e5a0ab60f12982b5a3d`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/coffee/index.html` SHA-256: `4bc0d254d7bca6a07c1c49c84d9d8425f73b1ba13aef2f543faba2481b4623be`.

Failure input: `#526a8a`. Normal failure text and strokes use the failure colour. Ghosts restore foreground text and border strokes; text and tag retain their ghost opacities. RGB compositing uses encoded sRGB without hex rounding. See README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                  | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Normal ratio (ghost rows) | Ghost < normal |
| --------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | ------------------------- | -------------- |
| normal text           | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 4.5     | pass   | 77.664366                  | —                         | —              |
| ghost text            | 0.655764706, 0.675137255, 0.700470588 | 1.000000000, 1.000000000, 1.000000000 | 2.280388824 | 2       | pass   | 44.986142                  | 5.544734635               | pass           |
| normal tag            | 0.321568627, 0.380392157, 0.454901961 | 1.000000000, 1.000000000, 1.000000000 | 6.323708513 | 4.5     | pass   | 81.470593                  | —                         | —              |
| ghost tag             | 0.796470588, 0.814117647, 0.836470588 | 1.000000000, 1.000000000, 1.000000000 | 1.556781562 | 2       | hard   | 25.552199                  | 6.323708513               | pass           |
| normal stroke inside  | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 3       | pass   | 77.664366                  | —                         | —              |
| ghost stroke inside   | 0.768627451, 0.796078431, 0.823529412 | 1.000000000, 1.000000000, 1.000000000 | 1.638045651 | 1.3     | pass   | 28.379980                  | 5.544734635               | pass           |
| normal stroke outside | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 3       | pass   | 77.664366                  | —                         | —              |
| ghost stroke outside  | 0.768627451, 0.796078431, 0.823529412 | 1.000000000, 1.000000000, 1.000000000 | 1.638045651 | 1.3     | pass   | 28.379980                  | 5.544734635               | pass           |
