# book/3-3/light

Source: book `src/content/maps/3-3.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/3-3.json` (hash `0e990fd375e81fc6915e6a0484f8846d06263ae040d662460afa596ed0de5aac`); book CSS roles, light theme.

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
    "client": "#2d6db0",
    "fail": "#c0362c",
    "runner": "#6d5bb0",
    "server": "#3f7d3a"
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
| layers.client      | base.bg                      | 5.349022162  | 3       | pass   |
| layers.client      | base.node                    | 5.349022162  | 3       | pass   |
| layers.fail        | base.bg                      | 5.518575206  | 3       | pass   |
| layers.fail        | base.node                    | 5.518575206  | 3       | pass   |
| layers.runner      | base.bg                      | 5.564986533  | 3       | pass   |
| layers.runner      | base.node                    | 5.564986533  | 3       | pass   |
| layers.server      | base.bg                      | 4.992990506  | 3       | pass   |
| layers.server      | base.node                    | 4.992990506  | 3       | pass   |
| lanes.api.text     | lane fill (6% layer, 94% bg) | 4.937615682  | 4.5     | pass   |
| lanes.fixture.text | lane fill (6% layer, 94% bg) | 5.138675806  | 4.5     | pass   |
| lanes.server.text  | lane fill (6% layer, 94% bg) | 4.625224402  | 4.5     | pass   |

## Distinguishability

| Role          | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| ------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.client | layers.fail   | 0.280103888 | 0.201097612 | 0.224535532  | 0.312252197 | 0.201097612 | protanopia   | pass   |
| layers.client | layers.runner | 0.084690862 | 0.031805801 | 0.005152053  | 0.073796093 | 0.005152053 | deuteranopia | hard   |
| layers.client | layers.server | 0.198903297 | 0.192762792 | 0.191915504  | 0.039601898 | 0.039601898 | tritanopia   | hard   |
| layers.client | accent        | 0.259560788 | 0.220349149 | 0.237916636  | 0.261106658 | 0.220349149 | protanopia   | pass   |
| layers.fail   | layers.runner | 0.232883402 | 0.203544480 | 0.220652762  | 0.244873363 | 0.203544480 | protanopia   | pass   |
| layers.fail   | layers.server | 0.249246305 | 0.105636324 | 0.037579756  | 0.288013179 | 0.037579756 | deuteranopia | hard   |
| layers.fail   | accent        | 0.064345627 | 0.044593131 | 0.015610655  | 0.051258090 | 0.015610655 | deuteranopia | hard   |
| layers.runner | layers.server | 0.239580308 | 0.210354214 | 0.188234173  | 0.067142636 | 0.067142636 | tritanopia   | pass   |
| layers.runner | accent        | 0.231515077 | 0.227895842 | 0.234153010  | 0.193988968 | 0.193988968 | tritanopia   | pass   |
| layers.server | accent        | 0.190764540 | 0.077863808 | 0.048919980  | 0.237002442 | 0.048919980 | deuteranopia | advice |

## Checker defects

| Kind       | Severity | Path          | Values                                                                              |
| ---------- | -------- | ------------- | ----------------------------------------------------------------------------------- |
| indistinct | hard     | layers.client | `{"other":"layers.runner","distance":0.005152053412925852,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.client | `{"other":"layers.server","distance":0.0396018984448693,"vision":"tritanopia"}`     |
| indistinct | hard     | layers.fail   | `{"other":"layers.server","distance":0.0375797563554204,"vision":"deuteranopia"}`   |
| indistinct | hard     | layers.fail   | `{"other":"accent","distance":0.015610655164736779,"vision":"deuteranopia"}`        |
| indistinct | advice   | layers.server | `{"other":"accent","distance":0.04891997982932155,"vision":"deuteranopia"}`         |
