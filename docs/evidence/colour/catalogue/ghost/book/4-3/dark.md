# Ghost paint: book/4-3/dark

Opaque input: `book/4-3/dark.md` (SHA-256 `d13cc45e6e71c850db01b52c1ba2d31753318fdbca38e825fe1c38694fdf02d0`).

Book CSS SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

RGB channels are encoded sRGB in [0, 1]. Paint = opacity × foreground + (1 − opacity) × background, without hex rounding. Normal node text/stroke uses node fill inside and map background outside; a ghost node fills with map background. Lane normal text uses the 6% layer fill; ghost lane fill is absent. Each row checks its ghost floor and ghost < normal. See the README for scope.

| Mark                          | Source RGB                            | Ghost background RGB                  | Opacity | Painted RGB                           | Ghost ratio | Floor | Floor result | Normal ratio | Order result |
| ----------------------------- | ------------------------------------- | ------------------------------------- | ------- | ------------------------------------- | ----------- | ----- | ------------ | ------------ | ------------ |
| node text                     | 0.894117647, 0.909803922, 0.933333333 | 0.058823529, 0.074509804, 0.098039216 | 0.38    | 0.376235294, 0.391921569, 0.415450980 | 3.126522517 | 2     | pass         | 15.145082859 | pass         |
| node tag                      | 0.545098039, 0.584313725, 0.639215686 | 0.058823529, 0.074509804, 0.098039216 | 0.3     | 0.204705882, 0.227450980, 0.260392157 | 1.624761743 | 2     | hard         | 6.142486045  | pass         |
| edge stroke                   | 0.545098039, 0.584313725, 0.639215686 | 0.058823529, 0.074509804, 0.098039216 | 0.2     | 0.156078431, 0.176470588, 0.206274510 | 1.344085042 | 1.3   | pass         | 6.142486045  | pass         |
| node stroke (runner), outside | 0.137254902, 0.164705882, 0.203921569 | 0.058823529, 0.074509804, 0.098039216 | 1       | 0.137254902, 0.164705882, 0.203921569 | 1.288017721 | 1.3   | hard         | 7.437359048  | pass         |
| node stroke (runner), inside  | 0.137254902, 0.164705882, 0.203921569 | 0.058823529, 0.074509804, 0.098039216 | 1       | 0.137254902, 0.164705882, 0.203921569 | 1.288017721 | 1.3   | hard         | 7.437359048  | pass         |
| lane text (runner)            | 0.545098039, 0.584313725, 0.639215686 | 0.058823529, 0.074509804, 0.098039216 | 0.6     | 0.350588235, 0.380392157, 0.422745098 | 2.975000427 | 2     | pass         | 6.852331080  | pass         |
| lane text (worker)            | 0.545098039, 0.584313725, 0.639215686 | 0.058823529, 0.074509804, 0.098039216 | 0.6     | 0.350588235, 0.380392157, 0.422745098 | 2.975000427 | 2     | pass         | 6.852331080  | pass         |
