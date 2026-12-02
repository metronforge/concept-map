# book/3-2/dark

Source: book `src/content/maps/3-2.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/3-2.json` (hash `13f61580a84c61fe7de262215e122882beea1b1c765693dff181329150d2f341`); book CSS roles, dark theme.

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
    "client": "#79b3e6",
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
| layers.client     | base.bg                      | 8.340293017  | 3       | pass   |
| layers.client     | base.node                    | 8.340293017  | 3       | pass   |
| layers.server     | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server     | base.node                    | 9.150811959  | 3       | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |
| lanes.client.text | lane fill (6% layer, 94% bg) | 7.635192589  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.client | layers.server | 0.167333959 | 0.162990777 | 0.161360971  | 0.058312299 | 0.058312299 | tritanopia   | advice |
| layers.client | accent        | 0.248100491 | 0.222166801 | 0.223207434  | 0.274931210 | 0.222166801 | protanopia   | pass   |
| layers.server | accent        | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                           |
| ---------- | -------- | ------------- | -------------------------------------------------------------------------------- |
| indistinct | advice   | layers.client | `{"other":"layers.server","distance":0.05831229864139887,"vision":"tritanopia"}` |
