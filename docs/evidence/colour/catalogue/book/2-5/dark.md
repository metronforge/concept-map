# book/2-5/dark

Source: book `src/content/maps/2-5.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/2-5.json` (hash `4b4676cd348aaef1380ff366aef43fdb44862984a9fc9421cd700f3c0b5ed4bb`); book CSS roles, dark theme.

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
    "browser": "#d6b45a",
    "client": "#79b3e6",
    "fail": "#f27a6f",
    "server": "#8cc47f"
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
| layers.browser     | base.bg                      | 9.344024316  | 3       | pass   |
| layers.browser     | base.node                    | 9.344024316  | 3       | pass   |
| layers.client      | base.bg                      | 8.340293017  | 3       | pass   |
| layers.client      | base.node                    | 8.340293017  | 3       | pass   |
| layers.fail        | base.bg                      | 6.908040683  | 3       | pass   |
| layers.fail        | base.node                    | 6.908040683  | 3       | pass   |
| layers.server      | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server      | base.node                    | 9.150811959  | 3       | pass   |
| lanes.test.text    | lane fill (6% layer, 94% bg) | 7.635192589  | 4.5     | pass   |
| lanes.server.text  | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |
| lanes.browser.text | lane fill (6% layer, 94% bg) | 8.520224765  | 4.5     | pass   |
| lanes.app.text     | lane fill (6% layer, 94% bg) | 7.510376158  | 4.5     | pass   |

## Distinguishability

| Role           | Other          | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | -------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app     | layers.browser | 0.142485385 | 0.139560676 | 0.146794357  | 0.105155027 | 0.105155027 | tritanopia   | pass   |
| layers.app     | layers.client  | 0.074164580 | 0.063809098 | 0.070784606  | 0.084701099 | 0.063809098 | protanopia   | pass   |
| layers.app     | layers.fail    | 0.167436115 | 0.123169599 | 0.102021076  | 0.208309963 | 0.102021076 | deuteranopia | pass   |
| layers.app     | layers.server  | 0.124540813 | 0.109018041 | 0.091994066  | 0.047847685 | 0.047847685 | tritanopia   | advice |
| layers.app     | accent         | 0.174311115 | 0.159716080 | 0.153691706  | 0.190592336 | 0.153691706 | deuteranopia | pass   |
| layers.browser | layers.client  | 0.210493925 | 0.198179514 | 0.214868762  | 0.185722548 | 0.185722548 | tritanopia   | pass   |
| layers.browser | layers.fail    | 0.155027568 | 0.136619923 | 0.074345089  | 0.135821860 | 0.074345089 | deuteranopia | pass   |
| layers.browser | layers.server  | 0.099655808 | 0.042278013 | 0.055429248  | 0.133507639 | 0.042278013 | protanopia   | advice |
| layers.browser | accent         | 0.101219828 | 0.091499334 | 0.049296862  | 0.112183174 | 0.049296862 | deuteranopia | advice |
| layers.client  | layers.fail    | 0.233777998 | 0.178325104 | 0.171131095  | 0.291958786 | 0.171131095 | deuteranopia | pass   |
| layers.client  | layers.server  | 0.167333959 | 0.162990777 | 0.161360971  | 0.058312299 | 0.058312299 | tritanopia   | advice |
| layers.client  | accent         | 0.248100491 | 0.222166801 | 0.223207434  | 0.274931210 | 0.222166801 | protanopia   | pass   |
| layers.fail    | layers.server  | 0.224448376 | 0.142983993 | 0.042343935  | 0.249599391 | 0.042343935 | deuteranopia | advice |
| layers.fail    | accent         | 0.073996191 | 0.076228721 | 0.055795769  | 0.025724854 | 0.025724854 | tritanopia   | hard   |
| layers.server  | accent         | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                             |
| ---------- | -------- | -------------- | ---------------------------------------------------------------------------------- |
| indistinct | advice   | layers.app     | `{"other":"layers.server","distance":0.04784768539493062,"vision":"tritanopia"}`   |
| indistinct | advice   | layers.browser | `{"other":"layers.server","distance":0.04227801290489081,"vision":"protanopia"}`   |
| indistinct | advice   | layers.browser | `{"other":"accent","distance":0.04929686168965474,"vision":"deuteranopia"}`        |
| indistinct | advice   | layers.client  | `{"other":"layers.server","distance":0.05831229864139887,"vision":"tritanopia"}`   |
| indistinct | advice   | layers.fail    | `{"other":"layers.server","distance":0.04234393474637335,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.fail    | `{"other":"accent","distance":0.025724854012818002,"vision":"tritanopia"}`         |
