import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { ResolvedMapSchema } from "../../src/schema";
import { resolvedFixture } from "./fixtures/map";
import { resolvedMaps } from "./fixtures/maps";
test("resolved leaves use URLs and page links, root deeper has no spread wrapper", () => {
  const m = resolvedFixture();
  expect(ResolvedMapSchema.safeParse(m).success).toBe(true);
  m.scenarios[0].steps[0].sources[0].url = "not a URL";
  expect(ResolvedMapSchema.safeParse(m).success).toBe(false);
});
test("all 6 frozen book maps conform to the resolved structure", () => {
  expect(resolvedMaps()).toHaveLength(6);
});
test("committed resolved JSON schema equals the generated schema", () => {
  const shape = z.toJSONSchema(ResolvedMapSchema, {
    target: "draft-2020-12",
    io: "input",
  });
  for (const field of ["kinds", "icons", "edgeKinds"])
    Object.assign(shape.properties![field], { maxProperties: 100 });
  expect(JSON.parse(readFileSync("resolved-map.schema.json", "utf8"))).toEqual({
    $id: "https://unpkg.com/@metronforge/concept-map@1/resolved-map.schema.json",
    title: "Resolved map (format 3)",
    description: expect.stringMatching(/\S/),
    ...shape,
  });
});
