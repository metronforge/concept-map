# book/4-6/light

Source: book `src/content/maps/4-6.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-6.json` (hash `513a9b165c30f2bd25cba90009df6dff2314785bebf704583fa07aad8220fefa`); book CSS roles, light theme.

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
| layers.runner     | base.bg                      | 5.564986533  | 3       | pass   |
| layers.runner     | base.node                    | 5.564986533  | 3       | pass   |
| layers.server     | base.bg                      | 4.992990506  | 3       | pass   |
| layers.server     | base.node                    | 4.992990506  | 3       | pass   |
| lanes.worker.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 4.625224402  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app    | layers.runner | 0.112472445 | 0.105456205 | 0.099241843  | 0.032104987 | 0.032104987 | tritanopia   | hard   |
| layers.app    | layers.server | 0.134613863 | 0.116336177 | 0.097075787  | 0.058719134 | 0.058719134 | tritanopia   | advice |
| layers.app    | accent        | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia   | pass   |
| layers.runner | layers.server | 0.239580308 | 0.210354214 | 0.188234173  | 0.067142636 | 0.067142636 | tritanopia   | pass   |
| layers.runner | accent        | 0.231515077 | 0.227895842 | 0.234153010  | 0.193988968 | 0.193988968 | tritanopia   | pass   |
| layers.server | accent        | 0.190764540 | 0.077863808 | 0.048919980  | 0.237002442 | 0.048919980 | deuteranopia | advice |

## Checker defects

| Kind       | Severity | Path          | Values                                                                           |
| ---------- | -------- | ------------- | -------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app    | `{"other":"layers.runner","distance":0.03210498715946039,"vision":"tritanopia"}` |
| indistinct | advice   | layers.app    | `{"other":"layers.server","distance":0.05871913414831376,"vision":"tritanopia"}` |
| indistinct | advice   | layers.server | `{"other":"accent","distance":0.04891997982932155,"vision":"deuteranopia"}`      |
