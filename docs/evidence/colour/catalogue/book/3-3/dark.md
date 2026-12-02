# book/3-3/dark

Source: book `src/content/maps/3-3.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/3-3.json` (hash `0e990fd375e81fc6915e6a0484f8846d06263ae040d662460afa596ed0de5aac`); book CSS roles, dark theme.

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
    "fail": "#f27a6f",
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
| layers.client      | base.bg                      | 8.340293017  | 3       | pass   |
| layers.client      | base.node                    | 8.340293017  | 3       | pass   |
| layers.fail        | base.bg                      | 6.908040683  | 3       | pass   |
| layers.fail        | base.node                    | 6.908040683  | 3       | pass   |
| layers.runner      | base.bg                      | 7.437359048  | 3       | pass   |
| layers.runner      | base.node                    | 7.437359048  | 3       | pass   |
| layers.server      | base.bg                      | 9.150811959  | 3       | pass   |
| layers.server      | base.node                    | 9.150811959  | 3       | pass   |
| lanes.api.text     | lane fill (6% layer, 94% bg) | 7.635192589  | 4.5     | pass   |
| lanes.fixture.text | lane fill (6% layer, 94% bg) | 6.852331080  | 4.5     | pass   |
| lanes.server.text  | lane fill (6% layer, 94% bg) | 8.340356410  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.client | layers.fail   | 0.233777998 | 0.178325104 | 0.171131095  | 0.291958786 | 0.171131095 | deuteranopia | pass   |
| layers.client | layers.runner | 0.082196403 | 0.051321953 | 0.019416883  | 0.098409662 | 0.019416883 | deuteranopia | hard   |
| layers.client | layers.server | 0.167333959 | 0.162990777 | 0.161360971  | 0.058312299 | 0.058312299 | tritanopia   | advice |
| layers.client | accent        | 0.248100491 | 0.222166801 | 0.223207434  | 0.274931210 | 0.222166801 | protanopia   | pass   |
| layers.fail   | layers.runner | 0.185533371 | 0.162910081 | 0.170258400  | 0.196103453 | 0.162910081 | protanopia   | pass   |
| layers.fail   | layers.server | 0.224448376 | 0.142983993 | 0.042343935  | 0.249599391 | 0.042343935 | deuteranopia | advice |
| layers.fail   | accent        | 0.073996191 | 0.076228721 | 0.055795769  | 0.025724854 | 0.025724854 | tritanopia   | hard   |
| layers.runner | layers.server | 0.211200200 | 0.189348749 | 0.165316915  | 0.074780121 | 0.074780121 | tritanopia   | pass   |
| layers.runner | accent        | 0.222767210 | 0.220800237 | 0.223848435  | 0.181138471 | 0.181138471 | tritanopia   | pass   |
| layers.server | accent        | 0.185299957 | 0.119343869 | 0.069503884  | 0.229926890 | 0.069503884 | deuteranopia | pass   |

## Checker defects

| Kind       | Severity | Path          | Values                                                                             |
| ---------- | -------- | ------------- | ---------------------------------------------------------------------------------- |
| indistinct | hard     | layers.client | `{"other":"layers.runner","distance":0.01941688348539813,"vision":"deuteranopia"}` |
| indistinct | advice   | layers.client | `{"other":"layers.server","distance":0.05831229864139887,"vision":"tritanopia"}`   |
| indistinct | advice   | layers.fail   | `{"other":"layers.server","distance":0.04234393474637335,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.fail   | `{"other":"accent","distance":0.025724854012818002,"vision":"tritanopia"}`         |
