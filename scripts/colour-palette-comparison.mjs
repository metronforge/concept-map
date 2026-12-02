import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { palette, checkColors } from "../dist/color/index.js";

const book = JSON.parse(
  readFileSync(
    ".cache/colour/archive/docs/evidence/colour/catalogue/book-input/themes.json",
    "utf8",
  ),
);
const visions = ["normal", "protanopia", "deuteranopia", "tritanopia"];
const rows = [];
function subsets(entries, n) {
  if (n === 0) return [[]];
  return entries.flatMap((entry, i) =>
    subsets(entries.slice(i + 1), n - 1).map((rest) => [entry, ...rest]),
  );
}
function measure(theme) {
  const report = checkColors(theme);
  const minima = visions.map((vision) =>
    Math.min(...report.metrics.pairs.map((pair) => pair.distances[vision])),
  );
  return {
    minima,
    worst: Math.min(...minima),
    hard: report.defects.filter((d) => d.severity === "hard").length,
  };
}
function row(n, mode, kind, theme, measured) {
  rows.push([
    n,
    mode,
    kind,
    theme.accent,
    ...measured.minima.map((d) => d.toFixed(9)),
    measured.worst.toFixed(9),
    visions[measured.minima.indexOf(measured.worst)],
    Object.keys(theme.layers).join(", "),
  ]);
}
for (let n = 2; n <= 6; n++) {
  const ids = Array.from({ length: n }, (_, i) => `layer${i + 1}`);
  for (const mode of ["light", "dark"]) {
    // Pick the strongest book subset, not a convenient failing map or prefix.
    const candidates = subsets(Object.entries(book[mode].layers), n).map(
      (entries) => {
        const theme = { ...book[mode], layers: Object.fromEntries(entries) };
        return { theme, measured: measure(theme) };
      },
    );
    const best = candidates.reduce((a, b) =>
      a.measured.worst >= b.measured.worst ? a : b,
    );
    row(n, mode, "best book subset", best.theme, best.measured);
    for (const fixed of [false, true]) {
      const theme = palette(
        ids,
        fixed ? { accent: { [mode]: book[mode].accent } } : {},
      )[mode];
      const measured = measure(theme);
      assert.equal(measured.hard, 0, `${n} ${mode} fixed accent=${fixed}`);
      assert.ok(
        measured.worst > best.measured.worst,
        `${n} ${mode} fixed accent=${fixed} must beat the best book subset`,
      );
      if (fixed) assert.equal(theme.accent, book[mode].accent);
      row(
        n,
        mode,
        fixed ? "generated, book accent" : "generated",
        theme,
        measured,
      );
    }
  }
}
const table = [
  [
    "Layers",
    "Theme",
    "Palette",
    "Accent",
    "Normal",
    "Protanopia",
    "Deuteranopia",
    "Tritanopia",
    "Worst ΔE",
    "Worst model",
    "Layer ids",
  ],
  Array(11).fill("---"),
  ...rows,
]
  .map((r) => `| ${r.join(" | ")} |`)
  .join("\n");
const four = (kind, mode) =>
  rows.find((r) => r[0] === 4 && r[1] === mode && r[2] === kind)[8];
const report = await format(
  `# Generated palettes compared with book colours

Reproduce: \`npm run build && node scripts/colour-palette-comparison.mjs\`.
Check without writing: \`node scripts/colour-palette-comparison.mjs --check\`.
Inputs: frozen book theme colours from \`archive/colour-catalogue-140\` at
\`040827a\`. Restore them using [the findings reproduction command](README.md#reproduce);
source hashes remain in the archived \`book-input/provenance.json\`.
The public \`./color\` API supplies generated palettes. No CSS changes.

Each model column is the minimum distance over every layer–layer and
layer–accent pair under that model; the limiting pair can differ by column.
Worst ΔE is the minimum of all four columns. Values use final hex colours;
assertions use unrounded values. Larger distances mean greater separation.

For each count, enumerate every subset of the nine book layer ids, retaining
its existing accent. Select the subset with the largest worst ΔE (ties keep
source order). This is a stronger reference than selecting a failing map:
no subset of the current book palette at that count has a better worst pair.
The ids in the table identify the selected subset. These are synthetic subsets,
not counts of maps that use those exact colours. Equal colours on distinct ids
remain eligible. Generated ids follow the same ordered list in each run.

Generated rows either use the default blue accent or keep the book's exact
light/dark accent. Both generated variants beat the strongest book subset at
every count from two through six, and all 20 generated themes have no hard
checker defects. This compares separation, not painted states or lane-text
contrast; fixed accents are checked against the generator's default bases.

${table}

## Four layers first

All 10 examples and 18 of 23 book maps use at most four layers. At four layers,
the strongest book subset reaches ${four("best book subset", "light")} light and ${four("best book subset", "dark")} dark.
Generated defaults reach ${four("generated", "light")} and ${four("generated", "dark")}; keeping the book accent
reaches ${four("generated, book accent", "light")} and ${four("generated, book accent", "dark")}. All exceed the 0.06 advice boundary under
every vision model. The original 4/6/8-layer prototype targets and fixed-layer
cases remain in [the palette measurements](palette.md).

The [counted opaque findings](README.md#counted-findings) show layer–accent
hard confusion in 18 of 82 light cases (deuteranopia alone) and 8 of 82 dark
cases (tritanopia alone). Layer–layer hard confusion affects 41 of 123 light
and 21 of 123 dark cases; 39 and 19 respectively pass the normal-vision hard
band. Lane-text contrast fails in 0 of 67 book cases per theme. Counts describe
role pairs repeated across maps, not independent colours or people.

The existing search already scores all four models and spreads lightness as
well as hue. These results require no further grid, hue-window or threshold
change. Catalogue expansion stops here by the author's decision; combined
paint states and route-dependent token contrast remain outside this report.
`,
  { parser: "markdown" },
);
const path = "docs/evidence/colour/palette-comparison.md";
assert.ok(report.split("\n").length <= 500);
if (process.argv.includes("--check"))
  assert.equal(readFileSync(path, "utf8"), report, `${path} is stale`);
else writeFileSync(path, report);
console.log(
  "Palette comparison: 10 best book subsets, 20 generated themes; all beat the reference with no hard defects",
);
