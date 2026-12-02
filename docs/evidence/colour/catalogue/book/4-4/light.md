# book/4-4/light

Source: book `src/content/maps/4-4.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-4.json` (hash `46c7e2a4a4f9fc3142e738e9c0d8b46a5f5e767521e37cb1532e4c838a029174`); book CSS roles, light theme.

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
    "fail": "#c0362c",
    "runner": "#6d5bb0",
    "test": "#5c6573"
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
| layers.fail       | base.bg                      | 5.518575206  | 3       | pass   |
| layers.fail       | base.node                    | 5.518575206  | 3       | pass   |
| layers.runner     | base.bg                      | 5.564986533  | 3       | pass   |
| layers.runner     | base.node                    | 5.564986533  | 3       | pass   |
| layers.test       | base.bg                      | 5.892098264  | 3       | pass   |
| layers.test       | base.node                    | 5.892098264  | 3       | pass   |
| lanes.runner.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.worker.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app    | layers.fail   | 0.196634290 | 0.105294757 | 0.133513567  | 0.246321901 | 0.105294757 | protanopia   | pass   |
| layers.app    | layers.runner | 0.112472445 | 0.105456205 | 0.099241843  | 0.032104987 | 0.032104987 | tritanopia   | hard   |
| layers.app    | layers.test   | 0.000000000 | 0.000000000 | 0.000000000  | 0.000000000 | 0.000000000 | normal       | hard   |
| layers.app    | accent        | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia   | pass   |
| layers.fail   | layers.runner | 0.232883402 | 0.203544480 | 0.220652762  | 0.244873363 | 0.203544480 | protanopia   | pass   |
| layers.fail   | layers.test   | 0.196634290 | 0.105294757 | 0.133513567  | 0.246321901 | 0.105294757 | protanopia   | pass   |
| layers.fail   | accent        | 0.064345627 | 0.044593131 | 0.015610655  | 0.051258090 | 0.015610655 | deuteranopia | hard   |
| layers.runner | layers.test   | 0.112472445 | 0.105456205 | 0.099241843  | 0.032104987 | 0.032104987 | tritanopia   | hard   |
| layers.runner | accent        | 0.231515077 | 0.227895842 | 0.234153010  | 0.193988968 | 0.193988968 | tritanopia   | pass   |
| layers.test   | accent        | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia   | pass   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                           |
| ---------- | -------- | ------------- | -------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app    | `{"other":"layers.runner","distance":0.03210498715946039,"vision":"tritanopia"}` |
| indistinct | hard     | layers.app    | `{"other":"layers.test","distance":0,"vision":"normal"}`                         |
| indistinct | hard     | layers.fail   | `{"other":"accent","distance":0.015610655164736779,"vision":"deuteranopia"}`     |
| indistinct | hard     | layers.runner | `{"other":"layers.test","distance":0.03210498715946039,"vision":"tritanopia"}`   |
