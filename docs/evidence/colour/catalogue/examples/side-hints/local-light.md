# examples/side-hints/local-light

Source: `examples/side-hints/map.json`; library defaults (no local colour overrides); no dark override.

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
    "service": "#526a8a"
  }
}
```

## Contrast

| Role           | Background | WCAG ratio   | Minimum | Result |
| -------------- | ---------- | ------------ | ------- | ------ |
| base.fg        | base.bg    | 16.098951262 | 4.5     | pass   |
| base.fg        | base.node  | 16.098951262 | 4.5     | pass   |
| base.mutedFg   | base.bg    | 5.741836481  | 4.5     | pass   |
| base.mutedFg   | base.node  | 5.741836481  | 4.5     | pass   |
| base.border    | base.bg    | 1.992334885  | 1       | pass   |
| base.border    | base.node  | 1.992334885  | 1       | pass   |
| accent         | base.bg    | 6.453800636  | 3       | pass   |
| accent         | base.node  | 6.453800636  | 3       | pass   |
| layers.service | base.bg    | 5.544734635  | 3       | pass   |
| layers.service | base.node  | 5.544734635  | 3       | pass   |

## Distinguishability

| Role           | Other  | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model | Result |
| -------------- | ------ | ----------- | ----------- | ------------ | ----------- | ----------- | ----------- | ------ |
| layers.service | accent | 0.099688426 | 0.096414599 | 0.111558507  | 0.036455690 | 0.036455690 | tritanopia  | hard   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                     |
| ---------- | -------- | -------------- | -------------------------------------------------------------------------- |
| indistinct | hard     | layers.service | `{"other":"accent","distance":0.036455690156507334,"vision":"tritanopia"}` |
