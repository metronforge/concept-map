# book/0-1/dark

Source: book `src/content/maps/0-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/0-1.json` (hash `8d40e80e010f86be21670fb0ebee306821fd56e5275043326b2c250aa5197a35`); book CSS roles, dark theme.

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
    "page": "#d895cc",
    "runner": "#a99ae0",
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
| layers.page        | base.bg                      | 8.062711540  | 3       | pass   |
| layers.page        | base.node                    | 8.062711540  | 3       | pass   |
| layers.runner      | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner      | base.node                    | 7.437359048  | 3       | pass   |
| layers.server      | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server      | base.node                    | 9.150811959  | 3       | pass   |
| lanes.runner.text  | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.worker.text  | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.browser.text | lane fill (6% layer, 94% bg) | 8.520224765  | 4.5     | pass   |
| lanes.app.text     | lane fill (6% layer, 94% bg) | 7.510376158  | 4.5     | pass   |

## Distinguishability

| Role           | Other          | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | -------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app     | layers.browser | 0.142485385 | 0.139560676 | 0.146794357  | 0.105155027 | 0.105155027 | tritanopia   | pass   |
| layers.app     | layers.client  | 0.074164580 | 0.063809098 | 0.070784606  | 0.084701099 | 0.063809098 | protanopia   | pass   |
| layers.app     | layers.page    | 0.105646403 | 0.050665223 | 0.022330380  | 0.106099510 | 0.022330380 | deuteranopia | hard   |
| layers.app     | layers.runner  | 0.087175420 | 0.081126385 | 0.073932774  | 0.029264446 | 0.029264446 | tritanopia   | hard   |
| layers.app     | layers.server  | 0.124540813 | 0.109018041 | 0.091994066  | 0.047847685 | 0.047847685 | tritanopia   | advice |
| layers.app     | accent         | 0.174311115 | 0.159716080 | 0.153691706  | 0.190592336 | 0.153691706 | deuteranopia | pass   |
| layers.browser | layers.client  | 0.210493925 | 0.198179514 | 0.214868762  | 0.185722548 | 0.185722548 | tritanopia   | pass   |
| layers.browser | layers.page    | 0.191523137 | 0.185921557 | 0.162584736  | 0.046659562 | 0.046659562 | tritanopia   | advice |
| layers.browser | layers.runner  | 0.219570823 | 0.218024380 | 0.219764942  | 0.110438955 | 0.110438955 | tritanopia   | pass   |
| layers.browser | layers.server  | 0.099655808 | 0.042278013 | 0.055429248  | 0.133507639 | 0.042278013 | protanopia   | advice |
| layers.browser | accent         | 0.101219828 | 0.091499334 | 0.049296862  | 0.112183174 | 0.049296862 | deuteranopia | advice |
| layers.client  | layers.page    | 0.140361544 | 0.051202967 | 0.053182867  | 0.189780110 | 0.051202967 | protanopia   | advice |
| layers.client  | layers.runner  | 0.082196403 | 0.051321953 | 0.019416883  | 0.098409662 | 0.019416883 | deuteranopia | hard   |
| layers.client  | layers.server  | 0.167333959 | 0.162990777 | 0.161360971  | 0.058312299 | 0.058312299 | tritanopia   | advice |
| layers.client  | accent         | 0.248100491 | 0.222166801 | 0.223207434  | 0.274931210 | 0.222166801 | protanopia   | pass   |
| layers.page    | layers.runner  | 0.076106851 | 0.033547710 | 0.060995728  | 0.098546137 | 0.033547710 | protanopia   | hard   |
| layers.page    | layers.server  | 0.218300659 | 0.158551237 | 0.109119508  | 0.146644635 | 0.109119508 | deuteranopia | pass   |
| layers.page    | accent         | 0.174804748 | 0.189171279 | 0.173394633  | 0.093873249 | 0.093873249 | tritanopia   | pass   |
| layers.runner  | layers.server  | 0.211200200 | 0.189348749 | 0.165316915  | 0.074780121 | 0.074780121 | tritanopia   | pass   |
| layers.runner  | accent         | 0.222767210 | 0.220800237 | 0.223848435  | 0.181138471 | 0.181138471 | tritanopia   | pass   |
| layers.server  | accent         | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path           | Values                                                                             |
| ---------- | -------- | -------------- | ---------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app     | `{"other":"layers.page","distance":0.022330379532227742,"vision":"deuteranopia"}`  |
| indistinct | hard     | layers.app     | `{"other":"layers.runner","distance":0.029264446205256704,"vision":"tritanopia"}`  |
| indistinct | advice   | layers.app     | `{"other":"layers.server","distance":0.04784768539493062,"vision":"tritanopia"}`   |
| indistinct | advice   | layers.browser | `{"other":"layers.page","distance":0.04665956194986798,"vision":"tritanopia"}`     |
| indistinct | advice   | layers.browser | `{"other":"layers.server","distance":0.04227801290489081,"vision":"protanopia"}`   |
| indistinct | advice   | layers.browser | `{"other":"accent","distance":0.04929686168965474,"vision":"deuteranopia"}`        |
| indistinct | advice   | layers.client  | `{"other":"layers.page","distance":0.0512029674386259,"vision":"protanopia"}`      |
| indistinct | hard     | layers.client  | `{"other":"layers.runner","distance":0.01941688348539813,"vision":"deuteranopia"}` |
| indistinct | advice   | layers.client  | `{"other":"layers.server","distance":0.05831229864139887,"vision":"tritanopia"}`   |
| indistinct | hard     | layers.page    | `{"other":"layers.runner","distance":0.03354771031343061,"vision":"protanopia"}`   |
