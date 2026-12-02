# Special paint: examples/coffee/local-light

Opaque input: `examples/coffee/local-light.md` (SHA-256 `ba0df22944f114647fca272dfc012d5a59d4cc55aab30e5a0ab60f12982b5a3d`).

Library CSS SHA-256: `da6340ba5d9a439d2beed4079d76bbe3b8d11641c675e8de89d093945341c264`. Host `examples/coffee/index.html` SHA-256: `4bc0d254d7bca6a07c1c49c84d9d8425f73b1ba13aef2f543faba2481b4623be`.

Status inputs: success `#526a8a`, fail `#526a8a`. Special node fill mixes 12% stroke with 88% node in encoded sRGB. Highlight, oknow and active callout share the accent fill and are one style case, not three samples. Isolated non-ghost nodes only; see README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                                               | Painted RGB                           | Background RGB                        | WCAG ratio   | Minimum | Result | APCA Lc (information only) |
| -------------------------------------------------- | ------------------------------------- | ------------------------------------- | ------------ | ------- | ------ | -------------------------- |
| code success text                                  | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635  | 4.5     | pass   | 77.664366                  |
| code fail text                                     | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635  | 4.5     | pass   | 77.664366                  |
| highlight / oknow / active callout: text           | 0.094117647, 0.145098039, 0.211764706 | 0.898823529, 0.922823529, 0.965176471 | 12.965286661 | 4.5     | pass   | 90.422810                  |
| highlight / oknow / active callout: tag            | 0.321568627, 0.380392157, 0.454901961 | 0.898823529, 0.922823529, 0.965176471 | 5.296990951  | 4.5     | pass   | 69.528721                  |
| highlight / oknow / active callout: stroke inside  | 0.156862745, 0.356862745, 0.709803922 | 0.898823529, 0.922823529, 0.965176471 | 5.405961311  | 3       | pass   | 69.646386                  |
| highlight / oknow / active callout: stroke outside | 0.156862745, 0.356862745, 0.709803922 | 1.000000000, 1.000000000, 1.000000000 | 6.453800636  | 3       | pass   | 81.588258                  |
| failnow: text                                      | 0.094117647, 0.145098039, 0.211764706 | 0.918588235, 0.929882353, 0.944941176 | 13.196319526 | 4.5     | pass   | 91.561384                  |
| failnow: tag                                       | 0.321568627, 0.380392157, 0.454901961 | 0.918588235, 0.929882353, 0.944941176 | 5.391379839  | 4.5     | pass   | 70.667295                  |
| failnow: stroke inside                             | 0.321568627, 0.415686275, 0.541176471 | 0.918588235, 0.929882353, 0.944941176 | 4.727253076  | 3       | pass   | 66.861068                  |
| failnow: stroke outside                            | 0.321568627, 0.415686275, 0.541176471 | 1.000000000, 1.000000000, 1.000000000 | 5.544734635  | 3       | pass   | 77.664366                  |
