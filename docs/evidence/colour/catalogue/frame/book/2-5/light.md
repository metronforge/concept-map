# Frame paint: book/2-5/light

Opaque input: `book/2-5/light.md` (SHA-256 `6f068dcec4cf2684ffe0c5d5eb1b7ad4eb31b65963a1f00d6a4b400b474e0432`).

Book frame input SHA-256: `7d65dbd8b490b0791e9b38bb0c1618161d2b353ff37c66bc267c80b7897ff2bc`; stylesheet SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

Frame colour: `#6d5bb0`. Border mixes 40% frame with 60% background; ghost group composites at 25% opacity onto background, in encoded sRGB. No fill is painted. APCA is informational; classifications use unrounded WCAG values. See README for scope.

| Mark                | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Ghost < normal |
| ------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | -------------- |
| normal frame text   | 0.372549020, 0.392156863, 0.419607843 | 1.000000000, 1.000000000, 1.000000000 | 5.962935816 | 4.5     | pass   | 79.837574                  | n/a            |
| ghost frame text    | 0.843137255, 0.848039216, 0.854901961 | 1.000000000, 1.000000000, 1.000000000 | 1.423748829 | 2       | hard   | 20.392623                  | pass           |
| normal frame stroke | 0.770980392, 0.742745098, 0.876078431 | 1.000000000, 1.000000000, 1.000000000 | 1.787744408 | 3       | hard   | 33.052332                  | n/a            |
| ghost frame stroke  | 0.942745098, 0.935686275, 0.969019608 | 1.000000000, 1.000000000, 1.000000000 | 1.143591893 | 1.3     | hard   | 0.000000                   | pass           |
