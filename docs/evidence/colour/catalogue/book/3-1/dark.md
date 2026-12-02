# book/3-1/dark

Source: book `src/content/maps/3-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/3-1.json` (hash `c754e0cc611ffda04a94b7ebf9f075dfda1fb6472d998923e596219703e4f1db`); book CSS roles, dark theme.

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
    "browser": "#d6b45a",
    "client": "#79b3e6",
    "fail": "#f27a6f"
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
| layers.browser     | base.bg                      | 9.344024316  | 3       | pass   |
| layers.browser     | base.node                    | 9.344024316  | 3       | pass   |
| layers.client      | base.bg                      | 8.340293017  | 3       | pass   |
| layers.client      | base.node                    | 8.340293017  | 3       | pass   |
| layers.fail        | base.bg                      | 6.908040683  | 3       | pass   |
| layers.fail        | base.node                    | 6.908040683  | 3       | pass   |
| lanes.client.text  | lane fill (6% layer, 94% bg) | 7.635192589  | 4.5     | pass   |
| lanes.browser.text | lane fill (6% layer, 94% bg) | 8.520224765  | 4.5     | pass   |

## Distinguishability

| Role           | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.browser | layers.client | 0.210493925 | 0.198179514 | 0.214868762  | 0.185722548 | 0.185722548 | tritanopia   | pass   |
| layers.browser | layers.fail   | 0.155027568 | 0.136619923 | 0.074345089  | 0.135821860 | 0.074345089 | deuteranopia | pass   |
| layers.browser | accent        | 0.101219828 | 0.091499334 | 0.049296862  | 0.112183174 | 0.049296862 | deuteranopia | advice |
| layers.client  | layers.fail   | 0.233777998 | 0.178325104 | 0.171131095  | 0.291958786 | 0.171131095 | deuteranopia | pass   |
| layers.client  | accent        | 0.248100491 | 0.222166801 | 0.223207434  | 0.274931210 | 0.222166801 | protanopia   | pass   |
| layers.fail    | accent        | 0.073996191 | 0.076228721 | 0.055795769  | 0.025724854 | 0.025724854 | tritanopia   | hard   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                      |
| ---------- | -------- | -------------- | --------------------------------------------------------------------------- |
| indistinct | advice   | layers.browser | `{"other":"accent","distance":0.04929686168965474,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.fail    | `{"other":"accent","distance":0.025724854012818002,"vision":"tritanopia"}`  |
