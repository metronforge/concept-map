# book/1-3/dark

Source: book `src/content/maps/1-3.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/1-3.json` (hash `86408266ebb9300b0bf5a038e6140a39cc7cd92e36f4bccf4e89519e0eaa9456`); book CSS roles, dark theme.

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
    "fail": "#f27a6f",
    "page": "#d895cc",
    "server": "#8cc47f"
  }
}
```

## Contrast

| Role            | Background                   | WCAG ratio   | Minimum | Result |
| --------------- | ---------------------------- | ------------ | ------- | ------ |
| base.fg         | base.bg                      | 15.145082859 | 4.5     | pass   |
| base.fg         | base.node                    | 15.145082859 | 4.5     | pass   |
| base.mutedFg    | base.bg                      | 6.142486045  | 4.5     | pass   |
| base.mutedFg    | base.node                    | 6.142486045  | 4.5     | pass   |
| base.border     | base.bg                      | 1.288017721  | 1       | pass   |
| base.border     | base.node                    | 1.288017721  | 1       | pass   |
| accent          | base.bg                      | 7.455173753  | 3       | pass   |
| accent          | base.node                    | 7.455173753  | 3       | pass   |
| layers.browser  | base.bg                      | 9.344024316  | 3       | pass   |
| layers.browser  | base.node                    | 9.344024316  | 3       | pass   |
| layers.fail     | base.bg                      | 6.908040683  | 3       | pass   |
| layers.fail     | base.node                    | 6.908040683  | 3       | pass   |
| layers.page     | base.bg                      | 8.062711540  | 3       | pass   |
| layers.page     | base.node                    | 8.062711540  | 3       | pass   |
| layers.server   | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server   | base.node                    | 9.150811959  | 3       | pass   |
| lanes.page.text | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |

## Distinguishability

| Role           | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.browser | layers.fail   | 0.155027568 | 0.136619923 | 0.074345089  | 0.135821860 | 0.074345089 | deuteranopia | pass   |
| layers.browser | layers.page   | 0.191523137 | 0.185921557 | 0.162584736  | 0.046659562 | 0.046659562 | tritanopia   | advice |
| layers.browser | layers.server | 0.099655808 | 0.042278013 | 0.055429248  | 0.133507639 | 0.042278013 | protanopia   | advice |
| layers.browser | accent        | 0.101219828 | 0.091499334 | 0.049296862  | 0.112183174 | 0.049296862 | deuteranopia | advice |
| layers.fail    | layers.page   | 0.127800931 | 0.134558177 | 0.123203900  | 0.112200192 | 0.112200192 | tritanopia   | pass   |
| layers.fail    | layers.server | 0.224448376 | 0.142983993 | 0.042343935  | 0.249599391 | 0.042343935 | deuteranopia | advice |
| layers.fail    | accent        | 0.073996191 | 0.076228721 | 0.055795769  | 0.025724854 | 0.025724854 | tritanopia   | hard   |
| layers.page    | layers.server | 0.218300659 | 0.158551237 | 0.109119508  | 0.146644635 | 0.109119508 | deuteranopia | pass   |
| layers.page    | accent        | 0.174804748 | 0.189171279 | 0.173394633  | 0.093873249 | 0.093873249 | tritanopia   | pass   |
| layers.server  | accent        | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                             |
| ---------- | -------- | -------------- | ---------------------------------------------------------------------------------- |
| indistinct | advice   | layers.browser | `{"other":"layers.page","distance":0.04665956194986798,"vision":"tritanopia"}`     |
| indistinct | advice   | layers.browser | `{"other":"layers.server","distance":0.04227801290489081,"vision":"protanopia"}`   |
| indistinct | advice   | layers.browser | `{"other":"accent","distance":0.04929686168965474,"vision":"deuteranopia"}`        |
| indistinct | advice   | layers.fail    | `{"other":"layers.server","distance":0.04234393474637335,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.fail    | `{"other":"accent","distance":0.025724854012818002,"vision":"tritanopia"}`         |
