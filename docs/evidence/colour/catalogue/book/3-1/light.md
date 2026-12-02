# book/3-1/light

Source: book `src/content/maps/3-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/3-1.json` (hash `c754e0cc611ffda04a94b7ebf9f075dfda1fb6472d998923e596219703e4f1db`); book CSS roles, light theme.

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
    "browser": "#8a6a12",
    "client": "#2d6db0",
    "fail": "#c0362c"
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
| layers.browser     | base.bg                      | 5.059018428  | 3       | pass   |
| layers.browser     | base.node                    | 5.059018428  | 3       | pass   |
| layers.client      | base.bg                      | 5.349022162  | 3       | pass   |
| layers.client      | base.node                    | 5.349022162  | 3       | pass   |
| layers.fail        | base.bg                      | 5.518575206  | 3       | pass   |
| layers.fail        | base.node                    | 5.518575206  | 3       | pass   |
| lanes.client.text  | lane fill (6% layer, 94% bg) | 4.937615682  | 4.5     | pass   |
| lanes.browser.text | lane fill (6% layer, 94% bg) | 4.685064337  | 4.5     | pass   |

## Distinguishability

| Role           | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.browser | layers.client | 0.227953359 | 0.218090649 | 0.231281805  | 0.164857777 | 0.164857777 | tritanopia   | pass   |
| layers.browser | layers.fail   | 0.149638448 | 0.083954559 | 0.010065846  | 0.147943830 | 0.010065846 | deuteranopia | hard   |
| layers.browser | accent        | 0.087349831 | 0.044997705 | 0.006912839  | 0.096953930 | 0.006912839 | deuteranopia | hard   |
| layers.client  | layers.fail   | 0.280103888 | 0.201097612 | 0.224535532  | 0.312252197 | 0.201097612 | protanopia   | pass   |
| layers.client  | accent        | 0.259560788 | 0.220349149 | 0.237916636  | 0.261106658 | 0.220349149 | protanopia   | pass   |
| layers.fail    | accent        | 0.064345627 | 0.044593131 | 0.015610655  | 0.051258090 | 0.015610655 | deuteranopia | hard   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                            |
| ---------- | -------- | -------------- | --------------------------------------------------------------------------------- |
| indistinct | hard     | layers.browser | `{"other":"layers.fail","distance":0.010065845698077254,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.browser | `{"other":"accent","distance":0.006912838669011147,"vision":"deuteranopia"}`      |
| indistinct | hard     | layers.fail    | `{"other":"accent","distance":0.015610655164736779,"vision":"deuteranopia"}`      |
