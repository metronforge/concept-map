import { execFileSync } from "node:child_process";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { checkColors } from "../dist/color/check.js";
import { parseHex } from "../dist/color/hex.js";
import { toOklab, toOklch } from "../dist/color/space.js";

const root = "docs/evidence/colour/catalogue";
const read = (path) => readFileSync(path, "utf8");
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const groups = new Map();
const pairs = new Map();
const count = (rows, predicate) =>
  `${rows.filter(predicate).length} out of ${rows.length}`;
const hue = (hex) => toOklch(toOklab(parseHex(hex, "colour")))[2].toFixed(1);
for (const path of [
  ...globSync(`${root}/defaults/*.md`),
  ...globSync(`${root}/examples/**/*.md`),
  ...globSync(`${root}/book/*/{light,dark}.md`),
].sort()) {
  const text = read(path);
  const theme = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(text)[1]);
  const mode = path.endsWith("dark.md") ? "dark" : "light";
  const group = `${path.includes("/book/") ? "book" : "local (including defaults)"} ${mode}`;
  if (!groups.has(group)) groups.set(group, []);
  const report = checkColors(theme);
  const lanes = text
    .split("## Contrast\n")[1]
    .split("## Distinguishability")[0]
    .split("\n")
    .filter((line) => /^\| lanes\./.test(line))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
  groups.get(group).push({ theme, report, lanes });
  for (const pair of report.metrics.pairs) {
    const colors = [pair.path, pair.other].map((role) =>
      role === "accent" ? theme.accent : theme.layers[role.slice(7)],
    );
    const kind = pair.other === "accent" ? "layer–accent" : "layer–layer";
    if (kind === "layer–layer") colors.sort();
    const key = JSON.stringify([group, kind, ...colors]);
    if (!pairs.has(key))
      pairs.set(key, { group, kind, colors, pair, occurrences: 0 });
    pairs.get(key).occurrences++;
  }
}
const rows = [];
for (const [group, contexts] of groups) {
  const metrics = contexts.flatMap(({ report }) => report.metrics.pairs);
  const contrasts = contexts.flatMap(({ report }) => report.metrics.contrasts);
  const lanes = contexts.flatMap((context) => context.lanes);
  for (const [kind, predicate] of [
    ["layer–accent", (m) => m.other === "accent"],
    ["layer–layer", (m) => m.other !== "accent"],
  ]) {
    const selected = metrics.filter(predicate);
    rows.push([
      group,
      `${kind} hard`,
      count(selected, (m) => m.distance < 0.04),
    ]);
    rows.push([
      group,
      `${kind} advice only`,
      count(selected, (m) => m.distance >= 0.04 && m.distance < 0.06),
    ]);
    rows.push([
      group,
      `${kind} hard only under simulation`,
      count(selected, (m) => m.distances.normal >= 0.04 && m.distance < 0.04),
    ]);
    for (const vision of ["protanopia", "deuteranopia", "tritanopia"])
      rows.push([
        group,
        `${kind} hard under ${vision} alone`,
        count(
          selected,
          (m) =>
            m.distances[vision] < 0.04 &&
            Object.entries(m.distances).every(
              ([model, d]) => model === vision || d >= 0.04,
            ),
        ),
      ]);
  }
  rows.push([
    group,
    "lane text below 4.5:1",
    count(lanes, (lane) => lane[4] === "hard"),
  ]);
  rows.push([
    group,
    "opaque role contrast below its minimum",
    count(contrasts, (m) => m.ratio < m.minimum),
  ]);
  rows.push([
    group,
    "contexts with more than six declared layers",
    count(contexts, (c) => Object.keys(c.theme.layers).length > 6),
  ]);
}
const reports = new Map();
reports.set(
  "opaque.md",
  `# Counted opaque findings\n\nRegenerated from the checked opaque inventory. Counts are role/pair cases repeated across map, host and theme contexts, not independent colours or visible-object counts. Local light/dark reuse the same inputs. Each pair is counted once per role pair and context, including identical colours assigned to different layers.\n\n${table(["Context", "Finding", "Affected cases"], rows)}\n\nA simulation-only hard pair passes the normal-vision hard band; it may fail under several simulations. A hard pair under one simulation alone passes the hard band under normal vision and both other simulations. Advice only means 0.04 ≤ worst distance < 0.06. No APCA threshold is used. Painted-state findings are deliberately not combined here.\n`,
);
const pairRows = [...pairs.values()]
  .sort((a, b) =>
    JSON.stringify([a.group, a.kind, ...a.colors]).localeCompare(
      JSON.stringify([b.group, b.kind, ...b.colors]),
      "en",
    ),
  )
  .map(({ group, kind, colors, pair, occurrences }) => [
    group,
    kind,
    ...colors,
    ...colors.map(hue),
    pair.distances.normal.toFixed(9),
    pair.distance.toFixed(9),
    pair.vision,
    pair.distance < 0.04 ? "hard" : pair.distance < 0.06 ? "advice" : "pass",
    occurrences,
  ]);
reports.set(
  "pairs.md",
  `# Unique opaque colour pairs and hues\n\nOne row per context family, theme, pair kind and unordered layer colour pair (accent remains second). Occurrences count role pairs across all reports in that family/theme. Distinct layer IDs with equal colours remain one colour-pair row. Hues are normal-vision OKLCH degrees, informational only; hue alone cannot explain separation because lightness and chroma also differ. Classification uses unrounded distances.\n\n${table(["Context", "Kind", "First", "Second", "First hue", "Second hue", "Normal ΔE", "Worst ΔE", "Worst model", "Result", "Occurrences"], pairRows)}\n`,
);
const layerRows = [];
for (const [label, path] of [
  ["examples", `${root}/layer-counts.md`],
  ["book source", `${root}/book/layer-counts.md`],
]) {
  const entries = read(path)
    .split("\n")
    .filter((line) =>
      label === "examples"
        ? /^\| examples\//.test(line)
        : /^\| src\/content\/maps\//.test(line),
    )
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );
  for (const column of [1, 2]) {
    const values = entries.map((entry) => Number(entry[column]));
    for (const size of [...new Set(values)].sort((a, b) => a - b))
      layerRows.push([
        label,
        column === 1 ? "declared" : "used",
        `exactly ${size}`,
        count(values, (n) => n === size),
      ]);
    layerRows.push([
      label,
      column === 1 ? "declared" : "used",
      "at most four",
      count(values, (n) => n <= 4),
    ]);
    layerRows.push([
      label,
      column === 1 ? "declared" : "used",
      "more than six",
      count(values, (n) => n > 6),
    ]);
  }
}
reports.set(
  "layers.md",
  `# Layer usage distribution\n\nEach source map is counted once, without multiplying by theme or host context. Book fixtures are not counted again alongside the 23 frozen book source maps. Used means referenced by nodes, lanes or concept groups.\n\n${table(["Inventory", "Layers", "Range", "Affected maps"], layerRows)}\n\n## Decisions taken\n\nNo generator grid, accent exclusion, target or checker band changes in this increment. The at-most-four counts show why the four-layer target deserves attention, while the planned six- and eight-layer targets still apply. Pair hues and simulation-specific counts describe these opaque inputs only; combined states, tokens and other surfaces remain unmeasured. Finish those before making cross-catalogue claims or choosing generator adjustments.\n`,
);
for (const [name, body] of reports) {
  const path = `${root}/patterns/${name}`;
  const text = await format(body, { parser: "markdown" });
  if (text.split("\n").length > 500) throw new Error(`Oversize: ${path}`);
  if (process.argv.includes("--check")) {
    if (read(path) !== text) throw new Error(`Stale patterns: ${path}`);
  } else {
    mkdirSync(`${root}/patterns`, { recursive: true });
    writeFileSync(path, text);
  }
}
console.log(
  `${reports.size} opaque pattern reports; ${rows.length} finding counts, ${pairRows.length} unique pair rows, ${layerRows.length} layer distribution rows.`,
);
