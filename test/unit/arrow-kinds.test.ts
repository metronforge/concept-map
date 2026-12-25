import { expect, test } from "vitest";
import { ResolvedMapSchema, SourceMapSchema } from "../../src/schema.js";
import { checkResolvedMap } from "../../src/schema/light.js";
import { renderSvg } from "../../src/render/svg.js";
import {
  validateReferences,
  layout,
  layoutNarrow,
  check,
} from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { parseHex } from "../../src/color/hex.js";
import { contrast } from "../../src/color/contrast.js";
import { resolvedFixture } from "./fixtures/map.js";
import { sourceFixture } from "./layout/fixture.js";
import agent from "../../examples/agent/map.json" with { type: "json" };

const kind = {
  label: 'Pass <"check">',
  color: "#2e7d4f",
  line: "solid",
} as const;

test.each([
  [SourceMapSchema, sourceFixture],
  [ResolvedMapSchema, resolvedFixture],
] as const)(
  "validates arrow kinds and names the failing field",
  (schema, fixture) => {
    const map = fixture();
    map.edges.ab.kind = "pass";
    map.edgeKinds = { pass: kind };
    expect(schema.parse(map).edgeKinds).toEqual(map.edgeKinds);
    for (const [field, value] of [
      ["color", "red"],
      ["line", "wavy"],
    ]) {
      const input = {
        ...map,
        edgeKinds: { pass: { ...kind, [field]: value } },
      };
      expect(schema.safeParse(input).error?.issues).toContainEqual(
        expect.objectContaining({ path: ["edgeKinds", "pass", field] }),
      );
    }
    map.edgeKinds = Object.fromEntries(
      Array.from({ length: 99 }, (_, i) => [`k${i}`, kind]),
    );
    map.edgeKinds.pass = kind;
    expect(schema.safeParse(map).success).toBe(true);
    map.edgeKinds.extra = kind;
    expect(schema.safeParse(map).error?.issues[0].path).toEqual(["edgeKinds"]);
    delete map.edgeKinds.extra;
    map.edges.ab.kind = "constructor";
    expect(schema.safeParse(map).error?.issues).toContainEqual(
      expect.objectContaining({
        path: ["edges", "ab", "kind"],
        message: "Unknown kind: constructor",
      }),
    );
  },
);

test("typed entry points reject unknown arrow kinds with the edge path", () => {
  const map = resolvedFixture();
  map.edges.ab.kind = "missing";
  for (const entry of [validateReferences, checkResolvedMap, renderSvg])
    expect(() => entry(map)).toThrow("edges.ab.kind: Unknown kind: missing");
});

test.each([
  ["solid", ""],
  ["dashed", " dash"],
  ["dotted", " dotted"],
  [undefined, " dash"],
] as const)("arrow pattern %s, with a legacy dashed flag", (line, pattern) => {
  const map = resolvedFixture();
  map.edges.ab.kind = "pass";
  map.edges.ab.dashed = true;
  map.edgeKinds = { pass: { ...kind, line } };
  const html = renderSvg(map, { markerId: "first" });
  expect(html).toMatch(
    new RegExp(`class="edge${pattern}(?: ghost| cur)*" data-edge="ab"`),
  );
  expect(html).toContain(
    'data-kind="pass" role="img" aria-label="Pass &lt;&quot;check&quot;&gt;"',
  );
  expect(html).toContain('marker-end="url(#first-kind-pass)"');
});

test("one marker per used colour kind and unique marker IDs for two server maps", async () => {
  const map = await layout(agent, dagreEngine);
  map.edgeKinds!.unused = kind;
  const a = renderSvg(map, { markerId: "first" });
  const b = renderSvg(map, { markerId: "second" });
  expect(a.match(/<marker /g)).toHaveLength(4);
  expect(a.match(/marker-end="url\(#first-kind-approved\)"/g)).toHaveLength(2);
  const ids = [...(a + b).matchAll(/<marker id="([^"]+)"/g)].map((m) => m[1]);
  expect(new Set(ids).size).toBe(8);
});

test("styled natural and narrow drawings preserve geometry and check results", async () => {
  const styled = SourceMapSchema.parse(agent);
  const plain = structuredClone(styled);
  delete plain.edgeKinds;
  for (const edge of Object.values(plain.edges)) delete edge.kind;
  for (const draw of [
    (map: typeof styled) => layout(map, dagreEngine),
    (map: typeof styled) => layoutNarrow(map, dagreEngine, 22.5),
  ]) {
    const before = (await draw(plain))!;
    const after = (await draw(styled))!;
    expect(after.edgeKinds).toEqual(styled.edgeKinds);
    expect(after.edges.allowed.kind).toBe("approved");
    expect(check(styled, after)).toEqual(check(plain, before));
    delete after.edgeKinds;
    for (const edge of Object.values(after.edges)) delete edge.kind;
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  }
});

test("agent arrow colours contrast with the map background", () => {
  const bg = parseHex("#ffffff", "map background");
  for (const { label, color } of Object.values(agent.edgeKinds))
    expect(contrast(parseHex(color, label), bg), label).toBeGreaterThanOrEqual(
      3,
    );
});
