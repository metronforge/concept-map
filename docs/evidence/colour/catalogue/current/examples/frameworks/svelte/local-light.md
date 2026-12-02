# Current paint: examples/frameworks/svelte/local-light

Opaque input: `examples/frameworks/svelte/local-light.md` (SHA-256 `1f9c95d7d1ebf0014973afb95365640159f9828bab3824c57924ea891b19bffd`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`.

Current node fill RGB: 0.915686275, 0.935686275, 0.970980392 (10% accent, 90% node, encoded sRGB). Each row checks current WCAG contrast and normal ≤ current. Ghost < normal is repeated for comparable marks; badges have no ghost style. Classification uses unrounded values. See the README for scope.

| Mark                          | Current foreground RGB                | Current background RGB                | Current ratio | Minimum | Contrast result | Normal ratio | Normal ≤ current | Ghost ratio | Ghost < normal |
| ----------------------------- | ------------------------------------- | ------------------------------------- | ------------- | ------- | --------------- | ------------ | ---------------- | ----------- | -------------- |
| node text                     | 0.125490196, 0.129411765, 0.141176471 | 0.915686275, 0.935686275, 0.970980392 | 13.900211946  | 4.5     | pass            | 16.098951262 | hard             | 2.305910260 | pass           |
| node tag                      | 0.400000000, 0.400000000, 0.400000000 | 0.915686275, 0.935686275, 0.970980392 | 4.957636231   | 4.5     | pass            | 5.741836481  | hard             | 1.525534804 | pass           |
| edge stroke                   | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 5.741836481  | pass             | 1.315107030 | pass           |
| node stroke (client), inside  | 0.156862745, 0.356862745, 0.709803922 | 0.915686275, 0.935686275, 0.970980392 | 5.572362774   | 3       | pass            | 5.544734635  | pass             | 1.992334885 | pass           |
| node stroke (client), outside | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 5.544734635  | pass             | 1.992334885 | pass           |
| node stroke (server), inside  | 0.156862745, 0.356862745, 0.709803922 | 0.915686275, 0.935686275, 0.970980392 | 5.572362774   | 3       | pass            | 5.544734635  | pass             | 1.992334885 | pass           |
| node stroke (server), outside | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 5.544734635  | pass             | 1.992334885 | pass           |
| badge text                    | 1.000000000, 1.000000000, 1.000000000 | 0.156862745, 0.356862745, 0.709803922 | 6.453800636   | 4.5     | pass            | 16.098951262 | hard             | n/a         | n/a            |
| badge stroke, outside         | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636   | 3       | pass            | 5.741836481  | pass             | n/a         | n/a            |
