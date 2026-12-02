import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { palette, checkColors } from "../dist/color/index.js";

const rows = [];
for (let n = 2; n <= 8; n++) {
  const ids = Array.from({ length: n }, (_, i) => `layer${i + 1}`);
  for (const mode of ["light", "dark"]) {
    for (const fixed of [false, true]) {
      const color = mode === "light" ? "#753646" : "#daa4b2";
      const theme = palette(ids, {
        fixed: { [mode]: fixed ? { layer1: color } : {} },
      })[mode];
      const report = checkColors(theme);
      const pair = report.metrics.pairs.reduce((a, b) =>
        a.distance <= b.distance ? a : b,
      );
      const hard = report.defects.filter((d) => d.severity === "hard").length;
      assert.equal(hard, 0, `${n} ${mode} fixed=${fixed} has hard defects`);
      if (fixed) assert.equal(theme.layers.layer1, color);
      rows.push(
        `| ${n} | ${mode} | ${fixed ? color : "none"} | ${pair.distance.toFixed(9)} | ${pair.vision} | ${pair.path} / ${pair.other} | ${hard} |`,
      );
    }
  }
}
const fallbacks = [];
for (const mode of ["light", "dark"]) {
  const accent = mode === "light" ? "#285bb5" : "#65a7fa";
  const theme = palette(["fallback"], { accent: { [mode]: accent } })[mode];
  const checked = checkColors(theme);
  const pair = checked.metrics.pairs[0];
  assert.equal(theme.accent, accent);
  assert.equal(checked.defects.filter((d) => d.severity === "hard").length, 0);
  fallbacks.push(
    `| ${mode} | ${accent} | ${theme.layers.fallback} | ${pair.distance.toFixed(9)} | ${pair.vision} | 0 |`,
  );
}
const report = await format(
  `# Generated palette distances

Reproduce: \`npm run build && node scripts/colour-palette.mjs\`.
Check without writing: \`node scripts/colour-palette.mjs --check\`.
This measures the public \`./color\` palette API. Measure its combined generator,
checker and CSS serializer gzip with \`npm run size\` (the colour entry).

Each distance is the minimum across all layer–layer and layer–accent pairs,
under normal vision and the three Machado simulations, after hex rounding.
Fixed colours are retained, including their spelling. Both themes keep all
text and line contrast requirements. These 28 cases have no hard defects;
seven and eight layers still receive the layer-count advice.

| Layers | Theme | Fixed layer1 | Worst distance | Vision | Limiting pair | Hard defects |
| --- | --- | --- | --- | --- | --- | --- |
${rows.join("\n")}

## Fixed-accent fallback candidates

The one-layer search also accepts an exact host accent, without gamut mapping
or changing its hex spelling. Its measured OKLCH hue sets the exclusion window;
\`accentHue\` controls only generated accents. The light case uses today's library
CSS accent; the dark case fixes the generated dark accent. These are candidates
for a later CSS change, not new CSS defaults. Both pass all hard checker rules.

| Theme | Fixed accent | Generated fallback | Worst distance | Vision | Hard defects |
| --- | --- | --- | --- | --- | --- |
${fallbacks.join("\n")}

## Decisions taken

The opaque catalogue counts at most four used layers in 18 out of 23 book maps
and 10 out of 10 examples. Four-layer separation therefore has priority.
Layer–accent hard failures affect 18 out of 82 book light pairs under
deuteranopia alone and 8 out of 82 dark pairs under tritanopia alone. The
search scores all four vision models; hue spacing alone cannot protect them.

The prescribed light grid reached only 0.097589603 for four layers in the
previous experiment, below the 0.102 target. Reducing accent chroma alone
reaches 0.097632280. Add L=0.30 to the light grid, retaining every original
candidate and the dark grid. This reaches all six prototype targets without
changing the hue exclusion, contrast rules or distance bands. Three coordinate
sweeps start with greedy selection; strict improvements keep tie handling
deterministic. Offsets rotate in four-degree steps along the allowed 280° arc.

The prescribed light accent is outside sRGB (red channel -0.038038226).
For accents only, reduce chroma by 24 bisection steps at the requested hue
and lightness until in gamut, then round to hex. The default accents become
light #0061be and dark #65a7fa. Layer candidates outside gamut are rejected,
not mapped. Each score and contrast test uses the final hex channels.

A fixed host colour can still conflict or have low contrast. The generator
preserves it; the checker remains responsible for reporting such defects.
These generated roles do not change CSS defaults, drawing, lane text or
painted-state findings. Catalogue expansion has stopped by the author's decision.
See [the book comparison](palette-comparison.md) for all four vision models
at 2–6 layers, with generated and exact book accents.
`,
  { parser: "markdown" },
);
const path = "docs/evidence/colour/palette.md";
if (process.argv.includes("--check"))
  assert.equal(readFileSync(path, "utf8"), report, `${path} is stale`);
else writeFileSync(path, report);
console.log(
  `Palette: ${rows.length} theme/fixed cases and ${fallbacks.length} fixed-accent fallbacks, no hard defects`,
);
