# book/4-1/dark

Source: book `src/content/maps/4-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-1.json` (hash `f5a423b26341d3b92e3742886449d9d0740d4c2c4c590053ad7b9bf2fe12aeee`); book CSS roles, dark theme.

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
    "app": "#a3adba",
    "runner": "#a99ae0",
    "test": "#a3adba"
  }
}
```

## Contrast

| Role               | Background                   | WCAG ratio   | Minimum | Result |
| ------------------ | ---------------------------- | ------------ | ------- | ------ |
| base.fg            | base.bg                      | 15.145082859 | 4.5     | pass   |
| base.fg            | base.node                    | 15.145082859 | 4.5     | pass   |
| base.mutedFg       | base.bg                      | 6.142486045  | 4.5     | pass   |
| base.mutedFg       | base.node                    | 6.142486045  | 4.5     | pass   |
| base.border        | base.bg                      | 1.288017721  | 1       | pass   |
| base.border        | base.node                    | 1.288017721  | 1       | pass   |
| accent             | base.bg                      | 7.455173753  | 3       | pass   |
| accent             | base.node                    | 7.455173753  | 3       | pass   |
| layers.app         | base.bg                      | 8.198478643  | 3       | pass   |
| layers.app         | base.node                    | 8.198478643  | 3       | pass   |
| layers.runner      | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner      | base.node                    | 7.437359048  | 3       | pass   |
| layers.test        | base.bg                      | 8.198478643  | 3       | pass   |
| layers.test        | base.node                    | 8.198478643  | 3       | pass   |
| lanes.run.text     | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.phases.text  | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.cleanup.text | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app    | layers.runner | 0.087175420 | 0.081126385 | 0.073932774  | 0.029264446 | 0.029264446 | tritanopia   | hard   |
| layers.app    | layers.test   | 0.000000000 | 0.000000000 | 0.000000000  | 0.000000000 | 0.000000000 | normal       | hard   |
| layers.app    | accent        | 0.174311115 | 0.159716080 | 0.153691706  | 0.190592336 | 0.153691706 | deuteranopia | pass   |
| layers.runner | layers.test   | 0.087175420 | 0.081126385 | 0.073932774  | 0.029264446 | 0.029264446 | tritanopia   | hard   |
| layers.runner | accent        | 0.222767210 | 0.220800237 | 0.223848435  | 0.181138471 | 0.181138471 | tritanopia   | pass   |
| layers.test   | accent        | 0.174311115 | 0.159716080 | 0.153691706  | 0.190592336 | 0.153691706 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                            |
| ---------- | -------- | ------------- | --------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app    | `{"other":"layers.runner","distance":0.029264446205256704,"vision":"tritanopia"}` |
| indistinct | hard     | layers.app    | `{"other":"layers.test","distance":0,"vision":"normal"}`                          |
| indistinct | hard     | layers.runner | `{"other":"layers.test","distance":0.029264446205256704,"vision":"tritanopia"}`   |
