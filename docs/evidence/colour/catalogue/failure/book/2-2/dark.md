# Persistent failure paint: book/2-2/dark

Opaque input: `book/2-2/dark.md` (SHA-256 `a9148e3dbfcac6ffa88ab25890d2383827200078f593185a7b90152f2a2816c8`).

Book status SHA-256: `e43c1600fbfd209f3365b436085ae8069b170f1b229077548cf203f2c6c1264c`; ghost SHA-256: `511bf2b86252bfa18f32170a9210ad026c7807fc0b1e9d5927d393ed0eb8172d`; failure input SHA-256: `b24ec1d202463a1eade4baeafe49ee676e771dd8f93a568494a789a72e55cb3c`; stylesheet SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

Failure input: `#f27a6f`. Normal failure text and strokes use the failure colour. Ghosts restore foreground text and border strokes; text and tag retain their ghost opacities. RGB compositing uses encoded sRGB without hex rounding. See README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                  | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Normal ratio (ghost rows) | Ghost < normal |
| --------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | ------------------------- | -------------- |
| normal text           | 0.949019608, 0.478431373, 0.435294118 | 0.058823529, 0.074509804, 0.098039216 | 6.908040683 | 4.5     | pass   | -49.412723                 | —                         | —              |
| ghost text            | 0.376235294, 0.391921569, 0.415450980 | 0.058823529, 0.074509804, 0.098039216 | 3.126522517 | 2       | pass   | -21.374086                 | 6.908040683               | pass           |
| normal tag            | 0.545098039, 0.584313725, 0.639215686 | 0.058823529, 0.074509804, 0.098039216 | 6.142486045 | 4.5     | pass   | -44.005719                 | —                         | —              |
| ghost tag             | 0.204705882, 0.227450980, 0.260392157 | 0.058823529, 0.074509804, 0.098039216 | 1.624761743 | 2       | hard   | 0.000000                   | 6.142486045               | pass           |
| normal stroke inside  | 0.949019608, 0.478431373, 0.435294118 | 0.058823529, 0.074509804, 0.098039216 | 6.908040683 | 3       | pass   | -49.412723                 | —                         | —              |
| ghost stroke inside   | 0.137254902, 0.164705882, 0.203921569 | 0.058823529, 0.074509804, 0.098039216 | 1.288017721 | 1.3     | hard   | 0.000000                   | 6.908040683               | pass           |
| normal stroke outside | 0.949019608, 0.478431373, 0.435294118 | 0.058823529, 0.074509804, 0.098039216 | 6.908040683 | 3       | pass   | -49.412723                 | —                         | —              |
| ghost stroke outside  | 0.137254902, 0.164705882, 0.203921569 | 0.058823529, 0.074509804, 0.098039216 | 1.288017721 | 1.3     | hard   | 0.000000                   | 6.908040683               | pass           |
