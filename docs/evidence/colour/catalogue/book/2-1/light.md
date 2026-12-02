# book/2-1/light

Source: book `src/content/maps/2-1.yaml`; frozen export `docs/evidence/colour/catalogue/book-input/2-1.json` (hash `f3bc755f46b0010fd5fb5d21ccad41554ed250654052e9b6ee62c5b8e01baa34`); book CSS roles, light theme.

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
    "fail": "#c0362c",
    "page": "#9a4a8e",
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
| layers.browser     | base.bg                      | 5.059018428  | 3       | pass   |
| layers.browser     | base.node                    | 5.059018428  | 3       | pass   |
| layers.client      | base.bg                      | 5.349022162  | 3       | pass   |
| layers.client      | base.node                    | 5.349022162  | 3       | pass   |
| layers.fail        | base.bg                      | 5.518575206  | 3       | pass   |
| layers.fail        | base.node                    | 5.518575206  | 3       | pass   |
| layers.page        | base.bg                      | 5.608801366  | 3       | pass   |
| layers.page        | base.node                    | 5.608801366  | 3       | pass   |
| layers.server      | base.bg                      | 4.992990506  | 3       | pass   |
| layers.server      | base.node                    | 4.992990506  | 3       | pass   |
| lanes.test.text    | lane fill (6% layer, 94% bg) | 4.937615682  | 4.5     | pass   |
| lanes.server.text  | lane fill (6% layer, 94% bg) | 4.625224402  | 4.5     | pass   |
| lanes.browser.text | lane fill (6% layer, 94% bg) | 4.685064337  | 4.5     | pass   |

## Distinguishability

| Role           | Other         | Normal      | Protanopia  | Deuteranopia | Tritanopia  | Worst ΔE    | Worst model  | Result |
| -------------- | ------------- | ----------- | ----------- | ------------ | ----------- | ----------- | ------------ | ------ |
| layers.browser | layers.client | 0.227953359 | 0.218090649 | 0.231281805  | 0.164857777 | 0.164857777 | tritanopia   | pass   |
| layers.browser | layers.fail   | 0.149638448 | 0.083954559 | 0.010065846  | 0.147943830 | 0.010065846 | deuteranopia | hard   |
| layers.browser | layers.page   | 0.203049581 | 0.191022891 | 0.158260107  | 0.050755542 | 0.050755542 | tritanopia   | advice |
| layers.browser | layers.server | 0.106104849 | 0.040199693 | 0.042097614  | 0.140537333 | 0.040199693 | protanopia   | advice |
| layers.browser | accent        | 0.087349831 | 0.044997705 | 0.006912839  | 0.096953930 | 0.006912839 | deuteranopia | hard   |
| layers.client  | layers.fail   | 0.280103888 | 0.201097612 | 0.224535532  | 0.312252197 | 0.201097612 | protanopia   | pass   |
| layers.client  | layers.page   | 0.170370281 | 0.066838119 | 0.077051818  | 0.198266792 | 0.066838119 | protanopia   | pass   |
| layers.client  | layers.server | 0.198903297 | 0.192762792 | 0.191915504  | 0.039601898 | 0.039601898 | tritanopia   | hard   |
| layers.client  | accent        | 0.259560788 | 0.220349149 | 0.237916636  | 0.261106658 | 0.220349149 | protanopia   | pass   |
| layers.fail    | layers.page   | 0.149797233 | 0.151414702 | 0.150977246  | 0.120391477 | 0.120391477 | tritanopia   | pass   |
| layers.fail    | layers.server | 0.249246305 | 0.105636324 | 0.037579756  | 0.288013179 | 0.037579756 | deuteranopia | hard   |
| layers.fail    | accent        | 0.064345627 | 0.044593131 | 0.015610655  | 0.051258090 | 0.015610655 | deuteranopia | hard   |
| layers.page    | layers.server | 0.254759484 | 0.176571308 | 0.118719162  | 0.179775636 | 0.118719162 | deuteranopia | pass   |
| layers.page    | accent        | 0.169184667 | 0.180517938 | 0.165045922  | 0.072159802 | 0.072159802 | tritanopia   | pass   |
| layers.server  | accent        | 0.190764540 | 0.077863808 | 0.048919980  | 0.237002442 | 0.048919980 | deuteranopia | advice |

## Checker defects

| Kind       | Severity | Path           | Values                                                                            |
| ---------- | -------- | -------------- | --------------------------------------------------------------------------------- |
| indistinct | hard     | layers.browser | `{"other":"layers.fail","distance":0.010065845698077254,"vision":"deuteranopia"}` |
| indistinct | advice   | layers.browser | `{"other":"layers.page","distance":0.05075554190579442,"vision":"tritanopia"}`    |
| indistinct | advice   | layers.browser | `{"other":"layers.server","distance":0.040199692862501205,"vision":"protanopia"}` |
| indistinct | hard     | layers.browser | `{"other":"accent","distance":0.006912838669011147,"vision":"deuteranopia"}`      |
| indistinct | hard     | layers.client  | `{"other":"layers.server","distance":0.0396018984448693,"vision":"tritanopia"}`   |
| indistinct | hard     | layers.fail    | `{"other":"layers.server","distance":0.0375797563554204,"vision":"deuteranopia"}` |
| indistinct | hard     | layers.fail    | `{"other":"accent","distance":0.015610655164736779,"vision":"deuteranopia"}`      |
| indistinct | advice   | layers.server  | `{"other":"accent","distance":0.04891997982932155,"vision":"deuteranopia"}`       |
