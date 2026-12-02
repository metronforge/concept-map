# book/4-2/dark

Source: book `src/content/maps/4-2.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-2.json` (hash `a15cf254a72ba046103a0171a68cfc7bee90f74615e3a4f1194b6cdd57b6b75f`); book CSS roles, dark theme.

## Opaque roles

```json
{
  "base": {
    "bg": "#0f1319",
    "node": "#0f1319",
    "fg": "#e4e8ee",
    "mutedFg": "#8b95a3",
    "border": "#232a34"
  },
  "accent": "#f08a3c",
  "layers": {
    "runner": "#a99ae0"
  }
}
```

## Contrast

| Role                  | Background                   | WCAG ratio   | Minimum | Result |
| --------------------- | ---------------------------- | ------------ | ------- | ------ |
| base.fg               | base.bg                      | 15.145082859 | 4.5     | pass   |
| base.fg               | base.node                    | 15.145082859 | 4.5     | pass   |
| base.mutedFg          | base.bg                      | 6.142486045  | 4.5     | pass   |
| base.mutedFg          | base.node                    | 6.142486045  | 4.5     | pass   |
| base.border           | base.bg                      | 1.288017721  | 1       | pass   |
| base.border           | base.node                    | 1.288017721  | 1       | pass   |
| accent                | base.bg                      | 7.455173753  | 3       | pass   |
| accent                | base.node                    | 7.455173753  | 3       | pass   |
| layers.runner         | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner         | base.node                    | 7.437359048  | 3       | pass   |
| lanes.worker.text     | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.validation.text | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |

## Distinguishability

| Role          | Other  | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model | Result |
| ------------- | ------ | ----------- | ----------- | ------------ | ----------- | ----------- | ----------- | ------ |
| layers.runner | accent | 0.222767210 | 0.220800237 | 0.223848435  | 0.181138471 | 0.181138471 | tritanopia  | pass   |

## Checker defects

| Kind | Severity | Path | Values |
| ---- | -------- | ---- | ------ |
