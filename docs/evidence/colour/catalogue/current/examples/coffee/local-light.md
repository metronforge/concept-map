# Current paint: examples/coffee/local-light

Opaque input: `examples/coffee/local-light.md` (SHA-256 `ba0df22944f114647fca272dfc012d5a59d4cc55aab30e5a0ab60f12982b5a3d`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`.

Current node fill RGB: 0.915686275, 0.935686275, 0.970980392 (10% accent, 90% node, encoded sRGB). Each row checks current WCAG contrast and normal ≤ current. Ghost < normal is repeated for comparable marks; badges have no ghost style. Classification uses unrounded values. See the README for scope.

| Mark                           | Current foreground RGB                | Current background RGB                | Current ratio | Minimum | Contrast result | Normal ratio | Normal ≤ current | Ghost ratio | Ghost < normal |
| ------------------------------ | ------------------------------------- | ------------------------------------- | ------------- | ------- | --------------- | ------------ | ---------------- | ----------- | -------------- |
| node text                      | 0.094117647, 0.145098039, 0.211764706 | 0.915686275, 0.935686275, 0.970980392 | 13.364372510  | 4.5     | pass            | 15.478352598 | hard             | 2.280388824 | pass           |
| node tag                       | 0.321568627, 0.380392157, 0.454901961 | 0.915686275, 0.935686275, 0.970980392 | 5.460038185   | 4.5     | pass            | 6.323708513  | hard             | 1.556781562 | pass           |
| edge stroke                    | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 6.323708513  | pass             | 1.332071567 | pass           |
| node stroke (process), inside  | 0.156862745, 0.356862745, 0.709803922 | 0.915686275, 0.935686275, 0.970980392 | 5.572362774   | 3       | pass            | 5.279496362  | pass             | 1.638045651 | pass           |
| node stroke (process), outside | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 5.279496362  | pass             | 1.638045651 | pass           |
| badge text                     | 1.000000000, 1.000000000, 1.000000000 | 0.156862745, 0.356862745, 0.709803922 | 6.453800636   | 4.5     | pass            | 15.478352598 | hard             | n/a         | n/a            |
| badge stroke, outside          | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 6.323708513  | pass             | n/a         | n/a            |
