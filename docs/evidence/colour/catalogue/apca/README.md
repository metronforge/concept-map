# Informational APCA contrast

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-apca-catalogue.mjs
node scripts/colour-apca-catalogue.mjs --check
```

The script first checks the opaque catalogue without writing it. Each report
uses its exact hex theme and the source map's lane assignments. Input hashes
identify the opaque reports; lane fill uses the same encoded-sRGB 6% layer /
94% background mix as the opaque inventory, without intermediate hex rounding.
No existing recorded evidence is replaced by this script.

- `defaults/`, `examples/`, `book/`: one report per opaque theme/context,
  including the additional lane text roles.
- `summary.md`: row counts per report.

The metric implements APCA SA98G, as used by
[apca-w3 0.1.9](https://github.com/Myndex/apca-w3/blob/master/src/apca-w3.js).
Positive Lc means dark foreground on light background; negative Lc means
light foreground on dark background. Values are signed, never absolute.
The algorithm uses its own display exponent, black soft clamp and low-contrast
clip, rather than WCAG relative luminance. The implementation retains the
upstream notice in `src/color/APCA-LICENSE.md`; reference tests pin both
polarities and the clipping behavior.

APCA is informational only. It adds no pass/fail threshold, changes no WCAG
classification, and never makes strict checking throw. It is reported for all
opaque foreground/background roles for completeness, including lines and the
decorative border; these numbers are not line-visibility requirements.
Each repeated role/background context counts as one case, not one visible
object, scenario visit or independent colour sample. Local light and dark
reports repeat the same colours.

Basic ghost and current APCA are recorded separately in
[apca-painted](../apca-painted/README.md). Special current overrides, status/frame
colours and other surface mixes remain outside these reports. This is a source inventory,
not a browser cascade measurement. It makes no generator choices.
