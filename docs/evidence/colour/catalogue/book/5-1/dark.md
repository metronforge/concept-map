# book/5-1/dark

Source: book `src/content/maps/5-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/5-1.json` (hash `200bd28d2a6fff80834cb890571d4c844588c758f20e2c4466668adb8db198e8`); book CSS roles, dark theme.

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
    "client": "#79b3e6",
    "page": "#d895cc",
    "runner": "#a99ae0",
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
| layers.app        | base.bg                      | 8.198478643  | 3       | pass   |
| layers.app        | base.node                    | 8.198478643  | 3       | pass   |
| layers.client     | base.bg                      | 8.340293017  | 3       | pass   |
| layers.client     | base.node                    | 8.340293017  | 3       | pass   |
| layers.page       | base.bg                      | 8.062711540  | 3       | pass   |
| layers.page       | base.node                    | 8.062711540  | 3       | pass   |
| layers.runner     | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner     | base.node                    | 7.437359048  | 3       | pass   |
| layers.server     | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server     | base.node                    | 9.150811959  | 3       | pass   |
| lanes.worker.text | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |
| lanes.page.text   | lane fill (6% layer, 94% bg) | 7.409663649  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.app    | layers.client | 0.074164580 | 0.063809098 | 0.070784606  | 0.084701099 | 0.063809098 | protanopia   | pass   |
| layers.app    | layers.page   | 0.105646403 | 0.050665223 | 0.022330380  | 0.106099510 | 0.022330380 | deuteranopia | hard   |
| layers.app    | layers.runner | 0.087175420 | 0.081126385 | 0.073932774  | 0.029264446 | 0.029264446 | tritanopia   | hard   |
| layers.app    | layers.server | 0.124540813 | 0.109018041 | 0.091994066  | 0.047847685 | 0.047847685 | tritanopia   | advice |
| layers.app    | accent        | 0.174311115 | 0.159716080 | 0.153691706  | 0.190592336 | 0.153691706 | deuteranopia | pass   |
| layers.client | layers.page   | 0.140361544 | 0.051202967 | 0.053182867  | 0.189780110 | 0.051202967 | protanopia   | advice |
| layers.client | layers.runner | 0.082196403 | 0.051321953 | 0.019416883  | 0.098409662 | 0.019416883 | deuteranopia | hard   |
| layers.client | layers.server | 0.167333959 | 0.162990777 | 0.161360971  | 0.058312299 | 0.058312299 | tritanopia   | advice |
| layers.client | accent        | 0.248100491 | 0.222166801 | 0.223207434  | 0.274931210 | 0.222166801 | protanopia   | pass   |
| layers.page   | layers.runner | 0.076106851 | 0.033547710 | 0.060995728  | 0.098546137 | 0.033547710 | protanopia   | hard   |
| layers.page   | layers.server | 0.218300659 | 0.158551237 | 0.109119508  | 0.146644635 | 0.109119508 | deuteranopia | pass   |
| layers.page   | accent        | 0.174804748 | 0.189171279 | 0.173394633  | 0.093873249 | 0.093873249 | tritanopia   | pass   |
| layers.runner | layers.server | 0.211200200 | 0.189348749 | 0.165316915  | 0.074780121 | 0.074780121 | tritanopia   | pass   |
| layers.runner | accent        | 0.222767210 | 0.220800237 | 0.223848435  | 0.181138471 | 0.181138471 | tritanopia   | pass   |
| layers.server | accent        | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                             |
| ---------- | -------- | ------------- | ---------------------------------------------------------------------------------- |
| indistinct | hard     | layers.app    | `{"other":"layers.page","distance":0.022330379532227742,"vision":"deuteranopia"}`  |
| indistinct | hard     | layers.app    | `{"other":"layers.runner","distance":0.029264446205256704,"vision":"tritanopia"}`  |
| indistinct | advice   | layers.app    | `{"other":"layers.server","distance":0.04784768539493062,"vision":"tritanopia"}`   |
| indistinct | advice   | layers.client | `{"other":"layers.page","distance":0.0512029674386259,"vision":"protanopia"}`      |
| indistinct | hard     | layers.client | `{"other":"layers.runner","distance":0.01941688348539813,"vision":"deuteranopia"}` |
| indistinct | advice   | layers.client | `{"other":"layers.server","distance":0.05831229864139887,"vision":"tritanopia"}`   |
| indistinct | hard     | layers.page   | `{"other":"layers.runner","distance":0.03354771031343061,"vision":"protanopia"}`   |
