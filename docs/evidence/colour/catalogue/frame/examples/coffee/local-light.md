# Frame paint: examples/coffee/local-light

Opaque input: `examples/coffee/local-light.md` (SHA-256 `ba0df22944f114647fca272dfc012d5a59d4cc55aab30e5a0ab60f12982b5a3d`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/coffee/index.html` SHA-256: `4bc0d254d7bca6a07c1c49c84d9d8425f73b1ba13aef2f543faba2481b4623be`.

Frame colour: `#526a8a`. Border mixes 40% frame with 60% background; ghost group composites at 25% opacity onto background, in encoded sRGB. No fill is painted. APCA is informational; classifications use unrounded WCAG values. See README for scope.

| Mark                | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Ghost < normal |
| ------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | -------------- |
| normal frame text   | 0.321568627, 0.380392157, 0.454901961 | 1.000000000, 1.000000000, 1.000000000 | 6.323708513 | 4.5     | pass   | 81.470593                  | n/a            |
| ghost frame text    | 0.830392157, 0.845098039, 0.863725490 | 1.000000000, 1.000000000, 1.000000000 | 1.438427056 | 2       | hard   | 20.997750                  | pass           |
| normal frame stroke | 0.728627451, 0.766274510, 0.816470588 | 1.000000000, 1.000000000, 1.000000000 | 1.774017294 | 3       | hard   | 32.655763                  | n/a            |
| ghost frame stroke  | 0.932156863, 0.941568627, 0.954117647 | 1.000000000, 1.000000000, 1.000000000 | 1.141384550 | 1.3     | hard   | 0.000000                   | pass           |
