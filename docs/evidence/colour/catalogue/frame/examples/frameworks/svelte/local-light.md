# Frame paint: examples/frameworks/svelte/local-light

Opaque input: `examples/frameworks/svelte/local-light.md` (SHA-256 `1f9c95d7d1ebf0014973afb95365640159f9828bab3824c57924ea891b19bffd`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/frameworks/svelte/index.html` SHA-256: `b28bed95a163dc6c593f376260fa06f1cd3db9199197521cf944f3014522d3e4`.

Frame colour: `#526a8a`. Border mixes 40% frame with 60% background; ghost group composites at 25% opacity onto background, in encoded sRGB. No fill is painted. APCA is informational; classifications use unrounded WCAG values. See README for scope.

| Mark                | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Ghost < normal |
| ------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | -------------- |
| normal frame text   | 0.400000000, 0.400000000, 0.400000000 | 1.000000000, 1.000000000, 1.000000000 | 5.741836481 | 4.5     | pass   | 78.752109                  | n/a            |
| ghost frame text    | 0.850000000, 0.850000000, 0.850000000 | 1.000000000, 1.000000000, 1.000000000 | 1.414958838 | 2       | hard   | 20.025400                  | pass           |
| normal frame stroke | 0.728627451, 0.766274510, 0.816470588 | 1.000000000, 1.000000000, 1.000000000 | 1.774017294 | 3       | hard   | 32.655763                  | n/a            |
| ghost frame stroke  | 0.932156863, 0.941568627, 0.954117647 | 1.000000000, 1.000000000, 1.000000000 | 1.141384550 | 1.3     | hard   | 0.000000                   | pass           |
