# Ghost paint: book/4-2/light

Opaque input: `book/4-2/light.md` (SHA-256 `ba90b5c5750e508a6f1c5bdf9a8c817001a752c87a35cd089a43bb40e0aefba1`).

Book CSS SHA-256: `3f9799219ba6e7633979d28a88ab75b60b8be643d6a85ef0f4eabe174b4695ab`.

RGB channels are encoded sRGB in [0, 1]. Paint = opacity × foreground + (1 − opacity) × background, without hex rounding. Normal node text/stroke uses node fill inside and map background outside; a ghost node fills with map background. Lane normal text uses the 6% layer fill; ghost lane fill is absent. Each row checks its ghost floor and ghost < normal. See the README for scope.

| Mark                          | Source RGB                            | Ghost background RGB                  | Opacity | Painted RGB                           | Ghost ratio | Floor | Floor result | Normal ratio | Order result |
| ----------------------------- | ------------------------------------- | ------------------------------------- | ------- | ------------------------------------- | ----------- | ----- | ------------ | ------------ | ------------ |
| node text                     | 0.101960784, 0.113725490, 0.129411765 | 1.000000000, 1.000000000, 1.000000000 | 0.38    | 0.658745098, 0.663215686, 0.669176471 | 2.350581141 | 2     | pass         | 16.913258869 | pass         |
| node tag                      | 0.372549020, 0.392156863, 0.419607843 | 1.000000000, 1.000000000, 1.000000000 | 0.3     | 0.811764706, 0.817647059, 0.825882353 | 1.537234864 | 2     | hard         | 5.962935816  | pass         |
| edge stroke                   | 0.372549020, 0.392156863, 0.419607843 | 1.000000000, 1.000000000, 1.000000000 | 0.2     | 0.874509804, 0.878431373, 0.883921569 | 1.321463048 | 1.3   | pass         | 5.962935816  | pass         |
| node stroke (runner), outside | 0.874509804, 0.882352941, 0.894117647 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.874509804, 0.882352941, 0.894117647 | 1.310209769 | 1.3   | pass         | 5.564986533  | pass         |
| node stroke (runner), inside  | 0.874509804, 0.882352941, 0.894117647 | 1.000000000, 1.000000000, 1.000000000 | 1       | 0.874509804, 0.882352941, 0.894117647 | 1.310209769 | 1.3   | pass         | 5.564986533  | pass         |
| lane text (worker)            | 0.372549020, 0.392156863, 0.419607843 | 1.000000000, 1.000000000, 1.000000000 | 0.6     | 0.623529412, 0.635294118, 0.651764706 | 2.562718920 | 2     | pass         | 5.138675806  | pass         |
| lane text (validation)        | 0.372549020, 0.392156863, 0.419607843 | 1.000000000, 1.000000000, 1.000000000 | 0.6     | 0.623529412, 0.635294118, 0.651764706 | 2.562718920 | 2     | pass         | 5.138675806  | pass         |
