# Special paint: examples/frameworks/svelte/local-light

Opaque input: `examples/frameworks/svelte/local-light.md` (SHA-256 `1f9c95d7d1ebf0014973afb95365640159f9828bab3824c57924ea891b19bffd`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/frameworks/svelte/index.html` SHA-256: `b28bed95a163dc6c593f376260fa06f1cd3db9199197521cf944f3014522d3e4`.

Status inputs: success `#526a8a`, fail `#526a8a`. Special node fill mixes 12% stroke with 88% node in encoded sRGB. Highlight, oknow and active callout share the accent fill and are one style case, not three samples. Isolated non-ghost nodes only; see README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                                               | Painted RGB                           | Background RGB                        | WCAG ratio   | Minimum | Result | APCA Lc (information only) |
| -------------------------------------------------- | ------------------------------------- | ------------------------------------- | ------------ | ------- | ------ | -------------------------- |
| code success text                                  | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635  | 4.5     | pass   | 77.664366                  |
| code fail text                                     | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635  | 4.5     | pass   | 77.664366                  |
| highlight / oknow / active callout: text           | 0.125490196, 0.129411765, 0.141176471 | 0.898823529, 0.922823529, 0.965176471 | 13.485124902 | 4.5     | pass   | 91.127789                  |
| highlight / oknow / active callout: tag            | 0.400000000, 0.400000000, 0.400000000 | 0.898823529, 0.922823529, 0.965176471 | 4.809591685  | 4.5     | pass   | 66.810237                  |
| highlight / oknow / active callout: stroke inside  | 0.156862745, 0.356862745, 0.709803922 | 0.898823529, 0.922823529, 0.965176471 | 5.405961311  | 3       | pass   | 69.646386                  |
| highlight / oknow / active callout: stroke outside | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636  | 3       | pass   | 81.588258                  |
| failnow: text                                      | 0.125490196, 0.129411765, 0.141176471 | 0.918588235, 0.929882353, 0.944941176 | 13.725420942 | 4.5     | pass   | 92.266363                  |
| failnow: tag                                       | 0.400000000, 0.400000000, 0.400000000 | 0.918588235, 0.929882353, 0.944941176 | 4.895295439  | 4.5     | pass   | 67.948811                  |
| failnow: stroke inside                             | 0.321568627, 0.415686275, 0.541176471 | 0.918588235, 0.929882353, 0.944941176 | 4.727253076  | 3       | pass   | 66.861068                  |
| failnow: stroke outside                            | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635  | 3       | pass   | 77.664366                  |
