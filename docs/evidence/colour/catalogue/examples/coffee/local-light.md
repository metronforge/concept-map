# examples/coffee/local-light

Source: `examples/coffee/map.json`; literal overrides in `examples/coffee/index.html`; no dark override.

## Opaque roles

```json
{
  "base": {
    "bg": "#fff",
    "node": "#ffffff",
    "fg": "#182536",
    "mutedFg": "#526174",
    "border": "#c4cbd2"
  },
  "accent": "#285bb5",
  "layers": {
    "process": "#39766b"
  }
}
```

## Contrast

| Role           | Background | WCAG ratio   | Minimum | Result |
| -------------- | ---------- | ------------ | ------- | ------ |
| base.fg        | base.bg    | 15.478352598 | 4.5     | pass   |
| base.fg        | base.node  | 15.478352598 | 4.5     | pass   |
| base.mutedFg   | base.bg    | 6.323708513  | 4.5     | pass   |
| base.mutedFg   | base.node  | 6.323708513  | 4.5     | pass   |
| base.border    | base.bg    | 1.638045651  | 1       | pass   |
| base.border    | base.node  | 1.638045651  | 1       | pass   |
| accent         | base.bg    | 6.453800636  | 3       | pass   |
| accent         | base.node  | 6.453800636  | 3       | pass   |
| layers.process | base.bg    | 5.279496362  | 3       | pass   |
| layers.process | base.node  | 5.279496362  | 3       | pass   |

## Distinguishability

| Role           | Other  | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model | Result |
| -------------- | ------ | ----------- | ----------- | ------------ | ----------- | ----------- | ----------- | ------ |
| layers.process | accent | 0.160044199 | 0.157772016 | 0.163327253  | 0.036091595 | 0.036091595 | tritanopia  | hard   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                     |
| ---------- | -------- | -------------- | -------------------------------------------------------------------------- |
| indistinct | hard     | layers.process | `{"other":"accent","distance":0.036091594938721966,"vision":"tritanopia"}` |
