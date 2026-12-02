import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { format } from "prettier";
import { contrast } from "../dist/color/contrast.js";
import { parseHex } from "../dist/color/hex.js";

const root = "docs/evidence/colour/catalogue";
const output = `${root}/ghost`;
const read = (path) => readFileSync(path, "utf8");
const css = read("css/concept-map.css");
const hash = (value) => createHash("sha256").update(value).digest("hex");
// Refuse stale opaque inputs rather than propagating old measurements.
execFileSync(process.execPath, ["scripts/colour-catalogue.mjs", "--check"]);

function declaration(selector, property) {
  const block = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
    ([, selectors]) => selectors.trim() === selector,
  )?.[2];
  const value = block?.match(new RegExp(`${property}:\\s*([^;]+);`))?.[1];
  if (value === undefined) throw new Error(`Missing ${selector}: ${property}`);
  return value;
}

function opacity(selector) {
  const value = Number(declaration(selector, "opacity"));
  if (!(value > 0 && value < 1))
    throw new Error(`Invalid opacity: ${selector}`);
  return value;
}

// Guard the paint assumptions; changed CSS requires reviewing this inventory.
for (const [selector, property, expected] of [
  [".map-ui .node.ghost rect", "fill", "var(--cmap-bg)"],
  [".map-ui .node.ghost rect", "stroke", "var(--cmap-border)"],
  [".map-ui .node text", "fill", "var(--cmap-fg)"],
  [".map-ui .node text.tag", "fill", "var(--cmap-muted-fg)"],
  [".map-ui .edge path", "stroke", "var(--cmap-muted-fg)"],
  [".map-ui .lane.ghost text", "fill", "var(--cmap-muted-fg)"],
  [".map-ui .lane.ghost rect", "fill", "none"],
  [".map-ui .lane text", "fill", "var(--c)"],
  [
    ".map-ui .lane rect",
    "fill",
    "color-mix(in srgb, var(--c) 6%, var(--cmap-bg))",
  ],
]) {
  if (declaration(selector, property) !== expected)
    throw new Error(`Review paint assumption: ${selector}: ${property}`);
}
const alpha = {
  text: opacity(".map-ui .node.ghost text"),
  tag: opacity(".map-ui .node.ghost text.tag"),
  edge: opacity(".map-ui .edge.ghost"),
  lane: opacity(".map-ui .lane.ghost text"),
};
const mix = (fg, bg, amount) =>
  fg.map((channel, i) => amount * channel + (1 - amount) * bg[i]);
const number = (value) => value.toFixed(9);
const rgb = (value) => value.map(number).join(", ");
const table = (heads, rows) =>
  [heads, heads.map(() => "---"), ...rows]
    .map((row) => `| ${row.join(" | ")} |`)
    .join("\n");
const summary = [];
const paths = [
  ...globSync(`${root}/defaults/*.md`),
  ...globSync(`${root}/examples/**/*.md`),
].sort();
for (const path of paths) {
  const input = read(path);
  const theme = JSON.parse(/```json\n([\s\S]*?)\n```/.exec(input)[1]);
  const { bg, node, fg, mutedFg, border } = Object.fromEntries(
    Object.entries(theme.base).map(([key, hex]) => [key, parseHex(hex, key)]),
  );
  const rows = [];
  const measure = (role, foreground, background, amount, normal, minimum) => {
    const painted = mix(foreground, background, amount);
    const ghost = contrast(painted, background);
    rows.push([
      role,
      rgb(foreground),
      rgb(background),
      amount,
      rgb(painted),
      number(ghost),
      minimum,
      ghost < minimum ? "hard" : "pass",
      number(normal),
      ghost < normal ? "pass" : "hard",
    ]);
  };
  measure("node text", fg, bg, alpha.text, contrast(fg, node), 2);
  measure("node tag", mutedFg, bg, alpha.tag, contrast(mutedFg, node), 2);
  measure("edge stroke", mutedFg, bg, alpha.edge, contrast(mutedFg, bg), 1.3);
  for (const [id, hex] of Object.entries(theme.layers)) {
    const layer = parseHex(hex, id);
    measure(
      `node stroke (${id}), outside`,
      border,
      bg,
      1,
      contrast(layer, bg),
      1.3,
    );
    measure(
      `node stroke (${id}), inside`,
      border,
      bg,
      1,
      contrast(layer, node),
      1.3,
    );
  }
  if (path.includes("/examples/")) {
    const directory = dirname(relative(root, path));
    const map = JSON.parse(read(`${directory}/map.json`));
    for (const [id, lane] of Object.entries(map.lanes ?? {})) {
      const layer = parseHex(theme.layers[lane.layer], lane.layer);
      const normalFill = mix(layer, bg, 0.06);
      measure(
        `lane text (${id})`,
        mutedFg,
        bg,
        alpha.lane,
        contrast(layer, normalFill),
        2,
      );
    }
  }
  const floor = rows.filter((row) => row[7] === "hard").length;
  const order = rows.filter((row) => row[9] === "hard").length;
  const name = relative(root, path);
  const body = `# Ghost paint: ${name.replace(/\.md$/, "")}\n\nOpaque input: \`${name}\` (SHA-256 \`${hash(input)}\`).\n\nLibrary CSS SHA-256: \`${hash(css)}\`.\n\nRGB channels are encoded sRGB in [0, 1]. Paint = opacity × foreground + (1 − opacity) × background, without hex rounding. Normal node text/stroke uses node fill inside and map background outside; a ghost node fills with map background. Lane normal text uses the 6% layer fill; ghost lane fill is absent. Each row checks its ghost floor and ghost < normal. See the README for scope.\n\n${table(["Mark", "Source RGB", "Ghost background RGB", "Opacity", "Painted RGB", "Ghost ratio", "Floor", "Floor result", "Normal ratio", "Order result"], rows)}\n`;
  const formatted = await format(body, { parser: "markdown" });
  if (formatted.split("\n").length > 500) throw new Error(`Oversize: ${name}`);
  const destination = `${output}/${name}`;
  if (process.argv.includes("--check")) {
    if (read(destination) !== formatted)
      throw new Error(`Stale: ${destination}`);
  } else {
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, formatted);
  }
  summary.push([name, rows.length, floor, order]);
}
const total = summary.reduce((sum, row) => sum + row[1], 0);
const body = await format(
  `# Local ghost inventory\n\n${summary.length} reports, ${total} measured marks. Counts are role cases, not distinct colours or visited scenario states. Each mark has one floor check and one ghost < normal check.\n\n${table(["Report", "Marks", "Floor defects", "Order defects"], summary)}\n`,
  { parser: "markdown" },
);
if (process.argv.includes("--check")) {
  if (read(`${output}/summary.md`) !== body)
    throw new Error("Stale ghost summary");
} else writeFileSync(`${output}/summary.md`, body);
console.log(
  `${summary.length} local ghost reports; ${total} measured marks (${2 * total} floor/order checks).`,
);
