# book/4-6/dark

Source: book `src/content/maps/4-6.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/4-6.json` (hash `513a9b165c30f2bd25cba90009df6dff2314785bebf704583fa07aad8220fefa`); book CSS roles, dark theme.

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
    "server": "#8cc47f"
  }
}
```

## Contrast

| Role              | Background                   | WCAG ratio   | Minimum | Result |
| ----------------- | ---------------------------- | ------------ | ------- | ------ |
| base.fg           | base.bg                      | 15.145082859 | 4.5     | pass   |
| base.fg           | base.node                    | 15.145082859 | 4.5     | pass   |
| base.mutedFg      | base.bg                      | 6.142486045  | 4.5     | pass   |
| base.mutedFg      | base.node                    | 6.142486045  | 4.5     | pass   |
| base.border       | base.bg                      | 1.288017721  | 1       | pass   |
| base.border       | base.node                    | 1.288017721  | 1       | pass   |
| accent            | base.bg                      | 7.455173753  | 3       | pass   |
| accent            | base.node                    | 7.455173753  | 3       | pass   |
| layers.app        | base.bg                      | 8.198478643  | 3       | pass   |
| layers.app        | base.node                    | 8.198478643  | 3       | pass   |
| layers.runner     | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner     | base.node                    | 7.437359048  | 3       | pass   |
| layers.server     | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server     | base.node                    | 9.150811959  | 3       | pass   |
| lanes.worker.text | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app    | layers.runner | 0.087175420 | 0.081126385 | 0.073932774  | 0.029264446 | 0.029264446 | tritanopia   | hard   |
| layers.app    | layers.server | 0.124540813 | 0.109018041 | 0.091994066  | 0.047847685 | 0.047847685 | tritanopia   | advice |
| layers.app    | accent        | 0.174311115 | 0.159716080 | 0.153691706  | 0.190592336 | 0.153691706 | deuteranopia | pass   |
| layers.runner | layers.server | 0.211200200 | 0.189348749 | 0.165316915  | 0.074780121 | 0.074780121 | tritanopia   | pass   |
| layers.runner | accent        | 0.222767210 | 0.220800237 | 0.223848435  | 0.181138471 | 0.181138471 | tritanopia   | pass   |
| layers.server | accent        | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path       | Values                                                                            |
| ---------- | -------- | ---------- | --------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app | `{"other":"layers.runner","distance":0.029264446205256704,"vision":"tritanopia"}` |
| indistinct | advice   | layers.app | `{"other":"layers.server","distance":0.04784768539493062,"vision":"tritanopia"}`  |
