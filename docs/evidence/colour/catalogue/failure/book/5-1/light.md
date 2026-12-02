# Persistent failure paint: book/5-1/light

Opaque input: `book/5-1/light.md` (SHA-256 `5500f4d52d952565361bc622fbc280a1b53a9bc18a554bc21eb7c7f28696c671`).

Book status SHA-256: `e43c1600fbfd209f3365b436085ae8069b170f1b229077548cf203f2c6c1264c`; ghost SHA-256: `511bf2b86252bfa18f32170a9210ad026c7807fc0b1e9d5927d393ed0eb8172d`; failure input SHA-256: `b24ec1d202463a1eade4baeafe49ee676e771dd8f93a568494a789a72e55cb3c`; stylesheet SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

Failure input: `#c0362c`. Normal failure text and strokes use the failure colour. Ghosts restore foreground text and border strokes; text and tag retain their ghost opacities. RGB compositing uses encoded sRGB without hex rounding. See README for exclusions. APCA is informational; classifications use unrounded WCAG values.

| Mark                  | Painted RGB                           | Background RGB                        | WCAG ratio  | Minimum | Result | APCA Lc (information only) | Normal ratio (ghost rows) | Ghost < normal |
| --------------------- | ------------------------------------- | ------------------------------------- | ----------- | ------- | ------ | -------------------------- | ------------------------- | -------------- |
| normal text           | 0.752941176, 0.211764706, 0.172549020 | 1.000000000, 1.000000000, 1.000000000 | 5.518575206 | 4.5     | pass   | 76.306933                  | —                         | —              |
| ghost text            | 0.658745098, 0.663215686, 0.669176471 | 1.000000000, 1.000000000, 1.000000000 | 2.350581141 | 2       | pass   | 46.366579                  | 5.518575206               | pass           |
| normal tag            | 0.372549020, 0.392156863, 0.419607843 | 1.000000000, 1.000000000, 1.000000000 | 5.962935816 | 4.5     | pass   | 79.837574                  | —                         | —              |
| ghost tag             | 0.811764706, 0.817647059, 0.825882353 | 1.000000000, 1.000000000, 1.000000000 | 1.537234864 | 2       | hard   | 24.838051                  | 5.962935816               | pass           |
| normal stroke inside  | 0.752941176, 0.211764706, 0.172549020 | 1.000000000, 1.000000000, 1.000000000 | 5.518575206 | 3       | pass   | 76.306933                  | —                         | —              |
| ghost stroke inside   | 0.874509804, 0.882352941, 0.894117647 | 1.000000000, 1.000000000, 1.000000000 | 1.310209769 | 1.3     | pass   | 15.359073                  | 5.518575206               | pass           |
| normal stroke outside | 0.752941176, 0.211764706, 0.172549020 | 1.000000000, 1.000000000, 1.000000000 | 5.518575206 | 3       | pass   | 76.306933                  | —                         | —              |
| ghost stroke outside  | 0.874509804, 0.882352941, 0.894117647 | 1.000000000, 1.000000000, 1.000000000 | 1.310209769 | 1.3     | pass   | 15.359073                  | 5.518575206               | pass           |
