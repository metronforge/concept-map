# Token paint: book/6-1/light

Opaque input: `book/6-1/light.md` (SHA-256 `ba5eef4d82912d737394edfa659d5dc15e386d37ce75b2179e0a4ab4b932d085`).

Status SHA-256: `e43c1600fbfd209f3365b436085ae8069b170f1b229077548cf203f2c6c1264c`; book token input SHA-256: `7409536139d6da08b032e9349365b74ea73c6a7cd7261d561b2207434e6f339b`; stylesheet SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

Failure input: `#c0362c`. Token disks use accent or failure colour, with an opaque background-coloured outline. Glow uses 25% of the same colour over the map background in encoded sRGB. Disk/outline contrast requires 3:1; outline/glow and decorative glow/map contrast are informational, with no ghost exemption or floor applied. Isolated map-background case only; see README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                    | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result      | APCA Lc (information only) |
| ----------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ----------- | -------------------------- |
| normal: disk / outline  | 0.678431373, 0.309803922, 0.050980392 | 1.000000000, 1.000000000, 1.000000000 | 5.383163457 | 3       | pass        | 76.165322                  |
| normal: outline / glow  | 1.000000000, 1.000000000, 1.000000000 | 0.919607843, 0.827450980, 0.762745098 | 1.436717589 | —       | information | -23.809510                 |
| normal: glow / map      | 0.919607843, 0.827450980, 0.762745098 | 1.000000000, 1.000000000, 1.000000000 | 1.436717589 | —       | information | 20.912619                  |
| failure: disk / outline | 0.752941176, 0.211764706, 0.172549020 | 1.000000000, 1.000000000, 1.000000000 | 5.518575206 | 3       | pass        | 76.306933                  |
| failure: outline / glow | 1.000000000, 1.000000000, 1.000000000 | 0.938235294, 0.802941176, 0.793137255 | 1.474439168 | —       | information | -25.469175                 |
| failure: glow / map     | 0.938235294, 0.802941176, 0.793137255 | 1.000000000, 1.000000000, 1.000000000 | 1.474439168 | —       | information | 22.417975                  |
