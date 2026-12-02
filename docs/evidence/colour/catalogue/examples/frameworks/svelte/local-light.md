# examples/frameworks/svelte/local-light

Source: `examples/frameworks/svelte/map.json`; literal overrides in `examples/frameworks/svelte/index.html`; no dark override.

## Opaque roles

```json
{
  "base": {
    "bg": "#ffffff",
    "node": "#ffffff",
    "fg": "#202124",
    "mutedFg": "#666666",
    "border": "#b4b8be"
  },
  "accent": "#285bb5",
  "layers": {
    "client": "#526a8a",
    "server": "#526a8a"
  }
}
```

## Contrast

| Role              | Background                   | WCAG ratio   | Minimum | Result |
| ----------------- | ---------------------------- | ------------ | ------- | ------ |
| base.fg           | base.bg                      | 16.098951262 | 4.5     | pass   |
| base.fg           | base.node                    | 16.098951262 | 4.5     | pass   |
| base.mutedFg      | base.bg                      | 5.741836481  | 4.5     | pass   |
| base.mutedFg      | base.node                    | 5.741836481  | 4.5     | pass   |
| base.border       | base.bg                      | 1.992334885  | 1       | pass   |
| base.border       | base.node                    | 1.992334885  | 1       | pass   |
| accent            | base.bg                      | 6.453800636  | 3       | pass   |
| accent            | base.node                    | 6.453800636  | 3       | pass   |
| layers.client     | base.bg                      | 5.544734635  | 3       | pass   |
| layers.client     | base.node                    | 5.544734635  | 3       | pass   |
| layers.server     | base.bg                      | 5.544734635  | 3       | pass   |
| layers.server     | base.node                    | 5.544734635  | 3       | pass   |
| lanes.client.text | lane fill (6% layer, 94% bg) | 5.125885872  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ----------- | ------ |
| layers.client | layers.server | 0.000000000 | 0.000000000 | 0.000000000  | 0.000000000 | 0.000000000 | normal      | hard   |
| layers.client | accent        | 0.099688426 | 0.096414599 | 0.111558507  | 0.036455690 | 0.036455690 | tritanopia  | hard   |
| layers.server | accent        | 0.099688426 | 0.096414599 | 0.111558507  | 0.036455690 | 0.036455690 | tritanopia  | hard   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                     |
| ---------- | -------- | ------------- | -------------------------------------------------------------------------- |
| indistinct | hard     | layers.client | `{"other":"layers.server","distance":0,"vision":"normal"}`                 |
| indistinct | hard     | layers.client | `{"other":"accent","distance":0.036455690156507334,"vision":"tritanopia"}` |
| indistinct | hard     | layers.server | `{"other":"accent","distance":0.036455690156507334,"vision":"tritanopia"}` |
