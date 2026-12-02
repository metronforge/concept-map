# book/3-2/light

Source: book `src/content/maps/3-2.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/3-2.json` (hash `13f61580a84c61fe7de262215e122882beea1b1c765693dff181329150d2f341`); book CSS roles, light theme.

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
    "client": "#2d6db0",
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
| layers.client     | base.bg                      | 5.349022162  | 3       | pass   |
| layers.client     | base.node                    | 5.349022162  | 3       | pass   |
| layers.server     | base.bg                      | 4.992990506  | 3       | pass   |
| layers.server     | base.node                    | 4.992990506  | 3       | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 4.625224402  | 4.5     | pass   |
| lanes.client.text | lane fill (6% layer, 94% bg) | 4.937615682  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.client | layers.server | 0.198903297 | 0.192762792 | 0.191915504  | 0.039601898 | 0.039601898 | tritanopia   | hard   |
| layers.client | accent        | 0.259560788 | 0.220349149 | 0.237916636  | 0.261106658 | 0.220349149 | protanopia   | pass   |
| layers.server | accent        | 0.190764540 | 0.077863808 | 0.048919980  | 0.237002442 | 0.048919980 | deuteranopia | advice |

## Checker defects

| Kind       | Severity | Path          | Values                                                                          |
| ---------- | -------- | ------------- | ------------------------------------------------------------------------------- |
| indistinct | hard     | layers.client | `{"other":"layers.server","distance":0.0396018984448693,"vision":"tritanopia"}` |
| indistinct | advice   | layers.server | `{"other":"accent","distance":0.04891997982932155,"vision":"deuteranopia"}`     |
