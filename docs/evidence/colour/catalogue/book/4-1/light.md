# book/4-1/light

Source: book `src/content/maps/4-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-1.json` (hash `f5a423b26341d3b92e3742886449d9d0740d4c2c4c590053ad7b9bf2fe12aeee`); book CSS roles, light theme.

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
    "test": "#5c6573"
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
| layers.runner      | base.bg                      | 5.564986533  | 3       | pass   |
| layers.runner      | base.node                    | 5.564986533  | 3       | pass   |
| layers.test        | base.bg                      | 5.892098264  | 3       | pass   |
| layers.test        | base.node                    | 5.892098264  | 3       | pass   |
| lanes.run.text     | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.phases.text  | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.cleanup.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ----------- | ------ |
| layers.app    | layers.runner | 0.112472445 | 0.105456205 | 0.099241843  | 0.032104987 | 0.032104987 | tritanopia  | hard   |
| layers.app    | layers.test   | 0.000000000 | 0.000000000 | 0.000000000  | 0.000000000 | 0.000000000 | normal      | hard   |
| layers.app    | accent        | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia  | pass   |
| layers.runner | layers.test   | 0.112472445 | 0.105456205 | 0.099241843  | 0.032104987 | 0.032104987 | tritanopia  | hard   |
| layers.runner | accent        | 0.231515077 | 0.227895842 | 0.234153010  | 0.193988968 | 0.193988968 | tritanopia  | pass   |
| layers.test   | accent        | 0.166407445 | 0.126277335 | 0.145698212  | 0.195342241 | 0.126277335 | protanopia  | pass   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                           |
| ---------- | -------- | ------------- | -------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app    | `{"other":"layers.runner","distance":0.03210498715946039,"vision":"tritanopia"}` |
| indistinct | hard     | layers.app    | `{"other":"layers.test","distance":0,"vision":"normal"}`                         |
| indistinct | hard     | layers.runner | `{"other":"layers.test","distance":0.03210498715946039,"vision":"tritanopia"}`   |
