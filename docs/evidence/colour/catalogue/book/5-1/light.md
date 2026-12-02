# book/5-1/light

Source: book `src/content/maps/5-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/5-1.json` (hash `200bd28d2a6fff80834cb890571d4c844588c758f20e2c4466668adb8db198e8`); book CSS roles, light theme.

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
    "client": "#2d6db0",
    "page": "#9a4a8e",
    "runner": "#6d5bb0",
    "server": "#3f7d3a"
  }
}
```

## Contrast

| Role              | Background                   | WCAG ratio   | Minimum | Result |
| ----------------- | ---------------------------- | ------------ | ------- | ------ |
| base.fg           | base.bg                      | 16.913258869 | 4.5     | pass   |
| base.fg           | base.node                    | 16.913258869 | 4.5     | pass   |
| base.mutedFg      | base.bg                      | 5.962935816  | 4.5     | pass   |
| base.mutedFg      | base.node                    | 5.962935816  | 4.5     | pass   |
| base.border       | base.bg                      | 1.310209769  | 1       | pass   |
| base.border       | base.node                    | 1.310209769  | 1       | pass   |
| accent            | base.bg                      | 5.383163457  | 3       | pass   |
| accent            | base.node                    | 5.383163457  | 3       | pass   |
| layers.app        | base.bg                      | 5.892098264  | 3       | pass   |
| layers.app        | base.node                    | 5.892098264  | 3       | pass   |
| layers.client     | base.bg                      | 5.349022162  | 3       | pass   |
| layers.client     | base.node                    | 5.349022162  | 3       | pass   |
| layers.page       | base.bg                      | 5.608801366  | 3       | pass   |
| layers.page       | base.node                    | 5.608801366  | 3       | pass   |
| layers.runner     | base.bg                      | 5.564986533  | 3       | pass   |
| layers.runner     | base.node                    | 5.564986533  | 3       | pass   |
| layers.server     | base.bg                      | 4.992990506  | 3       | pass   |
| layers.server     | base.node                    | 4.992990506  | 3       | pass   |
| lanes.worker.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 4.625224402  | 4.5     | pass   |
| lanes.page.text   | lane fill (6% layer, 94% bg) | 5.165724313  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app    | layers.client | 0.102110528 | 0.097668925 | 0.102235821  | 0.077979234 | 0.077979234 | tritanopia   | pass   |
| layers.app    | layers.page   | 0.135851043 | 0.061751368 | 0.041312806  | 0.133636907 | 0.041312806 | deuteranopia | advice |
| layers.app    | layers.runner | 0.112472445 | 0.105456205 | 0.099241843  | 0.032104987 | 0.032104987 | tritanopia   | hard   |
| layers.app    | layers.server | 0.134613863 | 0.116336177 | 0.097075787  | 0.058719134 | 0.058719134 | tritanopia   | advice |
| layers.app    | accent        | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia   | pass   |
| layers.client | layers.page   | 0.170370281 | 0.066838119 | 0.077051818  | 0.198266792 | 0.066838119 | protanopia   | pass   |
| layers.client | layers.runner | 0.084690862 | 0.031805801 | 0.005152053  | 0.073796093 | 0.005152053 | deuteranopia | hard   |
| layers.client | layers.server | 0.198903297 | 0.192762792 | 0.191915504  | 0.039601898 | 0.039601898 | tritanopia   | hard   |
| layers.client | accent        | 0.259560788 | 0.220349149 | 0.237916636  | 0.261106658 | 0.220349149 | protanopia   | pass   |
| layers.page   | layers.runner | 0.096760386 | 0.056436309 | 0.072739738  | 0.127355012 | 0.056436309 | protanopia   | advice |
| layers.page   | layers.server | 0.254759484 | 0.176571308 | 0.118719162  | 0.179775636 | 0.118719162 | deuteranopia | pass   |
| layers.page   | accent        | 0.169184667 | 0.180517938 | 0.165045922  | 0.072159802 | 0.072159802 | tritanopia   | pass   |
| layers.runner | layers.server | 0.239580308 | 0.210354214 | 0.188234173  | 0.067142636 | 0.067142636 | tritanopia   | pass   |
| layers.runner | accent        | 0.231515077 | 0.227895842 | 0.234153010  | 0.193988968 | 0.193988968 | tritanopia   | pass   |
| layers.server | accent        | 0.190764540 | 0.077863808 | 0.048919980  | 0.237002442 | 0.048919980 | deuteranopia | advice |

## Checker defects

| Kind       | Severity | Path          | Values                                                                              |
| ---------- | -------- | ------------- | ----------------------------------------------------------------------------------- |
| indistinct | advice   | layers.app    | `{"other":"layers.page","distance":0.041312806045182844,"vision":"deuteranopia"}`   |
| indistinct | hard     | layers.app    | `{"other":"layers.runner","distance":0.03210498715946039,"vision":"tritanopia"}`    |
| indistinct | advice   | layers.app    | `{"other":"layers.server","distance":0.05871913414831376,"vision":"tritanopia"}`    |
| indistinct | hard     | layers.client | `{"other":"layers.runner","distance":0.005152053412925852,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.client | `{"other":"layers.server","distance":0.0396018984448693,"vision":"tritanopia"}`     |
| indistinct | advice   | layers.page   | `{"other":"layers.runner","distance":0.05643630922883529,"vision":"protanopia"}`    |
| indistinct | advice   | layers.server | `{"other":"accent","distance":0.04891997982932155,"vision":"deuteranopia"}`         |
