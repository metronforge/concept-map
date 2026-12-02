# Token paint: book/6-2/dark

Opaque input: `book/6-2/dark.md` (SHA-256 `d7db9f80b4d5f74ce27a9d5ea452843a43a81d63db0006eb4e417362793c0940`).

Status SHA-256: `e43c1600fbfd209f3365b436085ae8069b170f1b229077548cf203f2c6c1264c`; book token input SHA-256: `7409536139d6da08b032e9349365b74ea73c6a7cd7261d561b2207434e6f339b`; stylesheet SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

Failure input: `#f27a6f`. Token disks use accent or failure colour, with an opaque background-coloured outline. Glow uses 25% of the same colour over the map background in encoded sRGB. Disk/outline contrast requires 3:1; outline/glow and decorative glow/map contrast are informational, with no ghost exemption or floor applied. Isolated map-background case only; see README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                    | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result      | APCA Lc (information only) |
| ----------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ----------- | -------------------------- |
| normal: disk / outline  | 0.941176471, 0.541176471, 0.235294118 | 0.058823529, 0.074509804, 0.098039216 | 7.455173753 | 3       | pass        | -52.700885                 |
| normal: outline / glow  | 0.058823529, 0.074509804, 0.098039216 | 0.279411765, 0.191176471, 0.132352941 | 1.532400562 | —       | information | 0.000000                   |
| normal: glow / map      | 0.279411765, 0.191176471, 0.132352941 | 0.058823529, 0.074509804, 0.098039216 | 1.532400562 | —       | information | 0.000000                   |
| failure: disk / outline | 0.949019608, 0.478431373, 0.435294118 | 0.058823529, 0.074509804, 0.098039216 | 6.908040683 | 3       | pass        | -49.412723                 |
| failure: outline / glow | 0.058823529, 0.074509804, 0.098039216 | 0.281372549, 0.175490196, 0.182352941 | 1.494832311 | —       | information | 0.000000                   |
| failure: glow / map     | 0.281372549, 0.175490196, 0.182352941 | 0.058823529, 0.074509804, 0.098039216 | 1.494832311 | —       | information | 0.000000                   |
