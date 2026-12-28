import { createHash } from "node:crypto";
import { globSync, readFileSync } from "node:fs";
import { test, expect } from "vitest";
import { layout } from "../../src/layout/index";
import { dagreEngine } from "../../src/layout/dagre";
import { renderFigure } from "../../src/render/figure";

// SHA-256 of each complete figure rendered on main at 4cdc5e5.
const figures = {
  // Agent example with repeat step numbers.
  "examples/agent/map.json":
    "4a75d14a8b80ea60ed181ca7980e6202dc5ae40c522d7ea1834f524cd8a98ef8",
  "examples/sketch/map.json":
    "188d8c7cff642536999730e6e537d902a8f4612172f08be4b80f8a040a03c01e",
  "examples/side-hints/map.json":
    "8a6762c0deec3cc0f5a710c05307a83005bd34e3a0544093617c387148838008",
  "examples/same-rank/map.json":
    "d86d7a1b2e33a504570831c3f481b0b9ed269924402e1190b13ef240b3d1c5cf",
  "examples/relations/map.json":
    "a33379ec3995077463f3cefede7afb08055b8c9f774e9fba1a0292d963b3f4ce",
  "examples/gcd/map.json":
    "4b3089af611f9f6dd36728989da54eee400c6f318236552bf5c79b7fcc576e98",
  "examples/free/map.json":
    "a9c1560bfbe75002ef2bcecc68768c8796c1e068d682a07891010f6a8da8b7ea",
  "examples/door/map.json":
    "1fad8bc558042904701d29004642001caabeb6ab83488d8b3e68102021b24840",
  "examples/coffee/map.json":
    "2b77eca3c48c532a743a4f6def10d74dbc763633b0eb6151a5b07f4c3431ede3",
};
test("server markup keeps natural coordinates for every example", async () => {
  const actual: Record<string, string> = {};
  for (const file of globSync("examples/*/map.json")) {
    const source = JSON.parse(readFileSync(file, "utf8"));
    if (file === "examples/agent/map.json") {
      // Recreate the original unstyled input for the existing digest.
      delete source.legend;
      delete source.edgeKinds;
      for (const edge of Object.values<{ kind?: string }>(source.edges))
        delete edge.kind;
    }
    const map = await layout(source, dagreEngine);
    actual[file] = createHash("sha256").update(renderFigure(map)).digest("hex");
  }
  expect(actual).toEqual(figures);
});
