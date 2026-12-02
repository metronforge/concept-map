# book/4-2/light

Source: book `src/content/maps/4-2.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-2.json` (hash `a15cf254a72ba046103a0171a68cfc7bee90f74615e3a4f1194b6cdd57b6b75f`); book CSS roles, light theme.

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
    "runner": "#6d5bb0"
  }
}
```

## Contrast

| Role                  | Background                   | WCAG ratio   | Minimum | Result |
| --------------------- | ---------------------------- | ------------ | ------- | ------ |
| base.fg               | base.bg                      | 16.913258869 | 4.5     | pass   |
| base.fg               | base.node                    | 16.913258869 | 4.5     | pass   |
| base.mutedFg          | base.bg                      | 5.962935816  | 4.5     | pass   |
| base.mutedFg          | base.node                    | 5.962935816  | 4.5     | pass   |
| base.border           | base.bg                      | 1.310209769  | 1       | pass   |
| base.border           | base.node                    | 1.310209769  | 1       | pass   |
| accent                | base.bg                      | 5.383163457  | 3       | pass   |
| accent                | base.node                    | 5.383163457  | 3       | pass   |
| layers.runner         | base.bg                      | 5.564986533  | 3       | pass   |
| layers.runner         | base.node                    | 5.564986533  | 3       | pass   |
| lanes.worker.text     | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.validation.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |

## Distinguishability

| Role          | Other  | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model | Result |
| ------------- | ------ | ----------- | ----------- | ------------ | ----------- | ----------- | ----------- | ------ |
| layers.runner | accent | 0.231515077 | 0.227895842 | 0.234153010  | 0.193988968 | 0.193988968 | tritanopia  | pass   |

## Checker defects

| Kind | Severity | Path | Values |
| ---- | -------- | ---- | ------ |
