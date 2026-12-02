# Token paint: examples/frameworks/react/local-light

Opaque input: `examples/frameworks/react/local-light.md` (SHA-256 `88f32df8836609fe12c2d7dca4b73fcf0199973dbe86eca2048269b11e6f8bbd`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/frameworks/react/index.html` SHA-256: `afdac4aea282abb3a52165465a1100abb685d5c1d47bb2885fd082318fbbe0e6`.

Failure input: `#526a8a`. Token disks use accent or failure colour, with an opaque background-coloured outline. Glow uses 25% of the same colour over the map background in encoded sRGB. Disk/outline contrast requires 3:1; outline/glow and decorative glow/map contrast are informational, with no ghost exemption or floor applied. Isolated map-background case only; see README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                    | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result      | APCA Lc (information only) |
| ----------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ----------- | -------------------------- |
| normal: disk / outline  | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636 | 3       | pass        | 81.588258                  |
| normal: outline / glow  | 1.000000000, 1.000000000, 1.000000000 | 0.789215686, 0.839215686, 0.927450980 | 1.465854889 | —       | information | -25.115331                 |
| normal: glow / map      | 0.789215686, 0.839215686, 0.927450980 | 1.000000000, 1.000000000, 1.000000000 | 1.465854889 | —       | information | 22.096731                  |
| failure: disk / outline | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635 | 3       | pass        | 77.664366                  |
| failure: outline / glow | 1.000000000, 1.000000000, 1.000000000 | 0.830392157, 0.853921569, 0.885294118 | 1.410334338 | —       | information | -22.613315                 |
| failure: glow / map     | 0.830392157, 0.853921569, 0.885294118 | 1.000000000, 1.000000000, 1.000000000 | 1.410334338 | —       | information | 19.829823                  |
