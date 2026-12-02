# book/2-6/light

Source: book `src/content/maps/2-6.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/2-6.json` (hash `b6cd3c9b940414c68943d83289d50efd763cf30134eda926c4e1cda36f28c88d`); book CSS roles, light theme.

## Opaque roles

```json
{
  "base": {
    "bg": "#ffffff",
    "node": "#ffffff",
    "fg": "#1a1d21",
    "mutedFg": "#5f646b",
    "border": "#dfe1e4"
  },
  "accent": "#ad4f0d",
  "layers": {
    "app": "#5c6573",
    "browser": "#8a6a12",
    "client": "#2d6db0",
    "server": "#3f7d3a"
  }
}
```

## Contrast

| Role               | Background                   | WCAG ratio   | Minimum | Result |
| ------------------ | ---------------------------- | ------------ | ------- | ------ |
| base.fg            | base.bg                      | 16.913258869 | 4.5     | pass   |
| base.fg            | base.node                    | 16.913258869 | 4.5     | pass   |
| base.mutedFg       | base.bg                      | 5.962935816  | 4.5     | pass   |
| base.mutedFg       | base.node                    | 5.962935816  | 4.5     | pass   |
| base.border        | base.bg                      | 1.310209769  | 1       | pass   |
| base.border        | base.node                    | 1.310209769  | 1       | pass   |
| accent             | base.bg                      | 5.383163457  | 3       | pass   |
| accent             | base.node                    | 5.383163457  | 3       | pass   |
| layers.app         | base.bg                      | 5.892098264  | 3       | pass   |
| layers.app         | base.node                    | 5.892098264  | 3       | pass   |
| layers.browser     | base.bg                      | 5.059018428  | 3       | pass   |
| layers.browser     | base.node                    | 5.059018428  | 3       | pass   |
| layers.client      | base.bg                      | 5.349022162  | 3       | pass   |
| layers.client      | base.node                    | 5.349022162  | 3       | pass   |
| layers.server      | base.bg                      | 4.992990506  | 3       | pass   |
| layers.server      | base.node                    | 4.992990506  | 3       | pass   |
| lanes.test.text    | lane fill (6% layer, 94% bg) | 4.937615682  | 4.5     | pass   |
| lanes.server.text  | lane fill (6% layer, 94% bg) | 4.625224402  | 4.5     | pass   |
| lanes.browser.text | lane fill (6% layer, 94% bg) | 4.685064337  | 4.5     | pass   |
| lanes.app.text     | lane fill (6% layer, 94% bg) | 5.438037671  | 4.5     | pass   |

## Distinguishability

| Role           | Other          | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | -------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app     | layers.browser | 0.135149471 | 0.131717764 | 0.138905984  | 0.103663840 | 0.103663840 | tritanopia   | pass   |
| layers.app     | layers.client  | 0.102110528 | 0.097668925 | 0.102235821  | 0.077979234 | 0.077979234 | tritanopia   | pass   |
| layers.app     | layers.server  | 0.134613863 | 0.116336177 | 0.097075787  | 0.058719134 | 0.058719134 | tritanopia   | advice |
| layers.app     | accent         | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia   | pass   |
| layers.browser | layers.client  | 0.227953359 | 0.218090649 | 0.231281805  | 0.164857777 | 0.164857777 | tritanopia   | pass   |
| layers.browser | layers.server  | 0.106104849 | 0.040199693 | 0.042097614  | 0.140537333 | 0.040199693 | protanopia   | advice |
| layers.browser | accent         | 0.087349831 | 0.044997705 | 0.006912839  | 0.096953930 | 0.006912839 | deuteranopia | hard   |
| layers.client  | layers.server  | 0.198903297 | 0.192762792 | 0.191915504  | 0.039601898 | 0.039601898 | tritanopia   | hard   |
| layers.client  | accent         | 0.259560788 | 0.220349149 | 0.237916636  | 0.261106658 | 0.220349149 | protanopia   | pass   |
| layers.server  | accent         | 0.190764540 | 0.077863808 | 0.048919980  | 0.237002442 | 0.048919980 | deuteranopia | advice |

## Checker defects

| Kind       | Severity | Path           | Values                                                                            |
| ---------- | -------- | -------------- | --------------------------------------------------------------------------------- |
| indistinct | advice   | layers.app     | `{"other":"layers.server","distance":0.05871913414831376,"vision":"tritanopia"}`  |
| indistinct | advice   | layers.browser | `{"other":"layers.server","distance":0.040199692862501205,"vision":"protanopia"}` |
| indistinct | hard     | layers.browser | `{"other":"accent","distance":0.006912838669011147,"vision":"deuteranopia"}`      |
| indistinct | hard     | layers.client  | `{"other":"layers.server","distance":0.0396018984448693,"vision":"tritanopia"}`   |
| indistinct | advice   | layers.server  | `{"other":"accent","distance":0.04891997982932155,"vision":"deuteranopia"}`       |
