# book/6-1/dark

Source: book `src/content/maps/6-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/6-1.json` (hash `722738073cc28cef7a22a8e8efeb7e508c7c977e48303dacb8ae3fca9299cf3b`); book CSS roles, dark theme.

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
| layers.client     | base.bg                      | 8.340293017  | 3       | pass   |
| layers.client     | base.node                    | 8.340293017  | 3       | pass   |
| layers.page       | base.bg                      | 8.062711540  | 3       | pass   |
| layers.page       | base.node                    | 8.062711540  | 3       | pass   |
| layers.runner     | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner     | base.node                    | 7.437359048  | 3       | pass   |
| layers.server     | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server     | base.node                    | 9.150811959  | 3       | pass   |
| lanes.client.text | lane fill (6% layer, 94% bg) | 7.635192589  | 4.5     | pass   |
| lanes.server.text | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |
| lanes.page.text   | lane fill (6% layer, 94% bg) | 7.409663649  | 4.5     | pass   |
| lanes.runner.text | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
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
| indistinct | advice   | layers.client | `{"other":"layers.page","distance":0.0512029674386259,"vision":"protanopia"}`      |
| indistinct | hard     | layers.client | `{"other":"layers.runner","distance":0.01941688348539813,"vision":"deuteranopia"}` |
| indistinct | advice   | layers.client | `{"other":"layers.server","distance":0.05831229864139887,"vision":"tritanopia"}`   |
| indistinct | hard     | layers.page   | `{"other":"layers.runner","distance":0.03354771031343061,"vision":"protanopia"}`   |
