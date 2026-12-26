import { expect, test } from "vitest";
import { SourceMapSchema, ResolvedMapSchema } from "../../src/schema.js";
import { checkResolvedMap } from "../../src/schema/light.js";
import { resolvedFixture } from "./fixtures/map.js";

const source = {
  format: 3,
  id: "routing-example",
  title: "Routing example",
  layers: { main: { label: "Main" } },
  nodes: { a: { label: "A", layer: "main" } },
  scenarios: [
    {
      id: "run",
      label: "Run",
      steps: [{ id: "a", title: "A", text: "", show: ["a"] }],
    },
  ],
};

test("source routing is optional and can be declared without any hints", () => {
  expect(SourceMapSchema.parse(source)).not.toHaveProperty("layout");
  expect(
    SourceMapSchema.parse({
      ...source,
      layout: { routing: "right-angled" },
    }).layout,
  ).toEqual({ routing: "right-angled", hints: [] });
});

test("source and resolved schemas name an unknown routing value", () => {
  const layout = { routing: "diagonal" };
  for (const result of [
    SourceMapSchema.safeParse({ ...source, layout }),
    ResolvedMapSchema.safeParse({ ...resolvedFixture(), layout }),
  ]) {
    expect(result.success).toBe(false);
    if (!result.success)
      expect(result.error.issues[0].path).toEqual(["layout", "routing"]);
  }
});

test("light validation accepts routed resolved maps and rejects other values", () => {
  const drawing = ResolvedMapSchema.parse({
    ...resolvedFixture(),
    layout: { routing: "right-angled" },
  });
  expect(drawing.layout?.routing).toBe("right-angled");
  Reflect.deleteProperty(drawing.layout!, "hints");
  expect(() => checkResolvedMap(drawing)).not.toThrow();
  Object.assign(drawing.layout!, { routing: "diagonal" });
  expect(() => checkResolvedMap(drawing)).toThrow("layout.routing");
});
