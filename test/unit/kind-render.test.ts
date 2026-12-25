import { expect, test } from "vitest";
import * as z from "zod/mini";
import { mapSchema, renderSvg } from "../../src/index.js";
import { ResolvedSource, ResolvedDeeper } from "../../src/schema.js";
import { validateReferences } from "../../src/layout/index.js";
import { nodeText } from "../../src/schema/node-positions.js";
import { resolvedFixture } from "./fixtures/map.js";

const host = mapSchema({
  text: z.string(),
  source: ResolvedSource,
  deeper: ResolvedDeeper,
});
for (const name of ["missing", "constructor"]) {
  test("host drawing rejects unknown icon " + name, () => {
    const input = resolvedFixture();
    input.nodes.a.kind = "db";
    input.kinds = { db: { label: "Storage", icon: name } };
    const map = { ...host.parse({ ...input, deeper: [] }), deeper: [] };
    const error = new Error("kinds.db.icon: Unknown icon: " + name);
    expect(() => validateReferences(map)).toThrow(error);
    expect(() => renderSvg(map)).toThrow(error);
  });
  test("host drawing rejects unknown kind " + name, () => {
    const input = resolvedFixture();
    input.nodes.a.kind = name;
    const map = { ...host.parse({ ...input, deeper: [] }), deeper: [] };
    const error = new Error("nodes.a.kind: Unknown kind: " + name);
    expect(() => validateReferences(map)).toThrow(error);
    expect(() => renderSvg(map)).toThrow(error);
  });
}
test("only an icon centres the pair of lines in tall boxes", () => {
  const map = resolvedFixture();
  const n = map.nodes.a;
  n.box = [10, 20, 160, 62];
  n.tag = "Tag";
  n.kind = "storage";
  map.kinds = { storage: { label: "Storage" } };
  expect(nodeText(map, n)).toMatchObject({ main: [20, 37], tag: [20, 52] });
  map.kinds.storage.icon = "database";
  expect(nodeText(map, n)).toMatchObject({ main: [46, 47], tag: [46, 62] });
  const svg = renderSvg(map);
  expect(svg.match(/<svg\b/g)).toHaveLength(1);
  expect(svg).toContain('<g class="kind-icon" role="img" aria-label="Storage"');
  expect(svg).toContain('<text x="46" y="47"');
  expect(svg).toContain('<text x="46" y="62"');
  n.box[3] = 40;
  expect(nodeText(map, n)).toMatchObject({ main: [46, 37], tag: [46, 52] });
});
