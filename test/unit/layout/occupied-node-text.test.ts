import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { occupiedExtents } from "../../../src/layout/occupied-extent.js";
import { nodeTextBounds } from "../../../src/layout/node-text-variants.js";
import { estimateNodeText } from "../../../src/layout/stages/estimate-node-text.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// Missing integration partition in the occupied-text research: real variant
// callbacks must reach the extent union, including longer scenario overrides.
test("reserves estimated ink for every scenario of a tiny hand node", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.callouts = {};
  for (const scenario of map.scenarios) scenario.display.nodeBadges = false;
  map.nodes.a.box = [10, 10, 5, 30];
  map.nodes.a.label = "i";
  map.nodes.a.mono = true;
  delete map.nodes.a.tag;
  map.scenarios[0].nodeLabels = { a: "WWWWW" };
  const before = structuredClone(map);
  const measure = nodeTextBounds(map, (variant) =>
    estimateNodeText(map, variant, 10.5),
  );
  const extent = occupiedExtents(map, 10.5, measure).a;
  // Mono W advances 0.602 em at 12.5, starting 10 units inside the box.
  expect(extent.box).toEqual([10, 10, 47.625, 30]);
  expect(extent.textMeasurement).toBe("estimated");
  expect(map).toEqual(before);
});

// Missing partition: tags can move when an owned empty override removes the
// primary label. Inherited overrides must not replace the base variant.
test("includes scenario-dependent tags and keeps owned empty labels empty", () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.callouts = {};
  map.nodes.a.box = [10, 10, 50, 30];
  map.nodes.a.label = "base";
  map.nodes.a.tag = "tag";
  map.scenarios[0].display.nodeBadges = false;
  map.scenarios[0].nodeLabels = { a: "" };
  const inherited = structuredClone(map.scenarios[0]);
  inherited.id = "inherited" as typeof inherited.id;
  inherited.nodeLabels = Object.create({ a: "wrong" });
  map.scenarios.push(inherited);
  const measure = nodeTextBounds(map, (variant) => {
    if (variant.text === "wrong" || variant.text === "")
      throw new Error("must not measure inherited or empty overrides");
    return {
      box:
        variant.scenario === "normal" && variant.kind === "tag"
          ? [-10, -20, 100, 80]
          : [20, 20, 10, 10],
      fontSize: 10,
      measurement: "measured",
      uncertainty: 0,
    };
  });
  const extent = occupiedExtents(map, 10.5, measure).a;
  expect(extent.box).toEqual([-10, -20, 100, 80]);
  // Base label/tag, empty-override tag, inherited base label/tag.
  expect(
    extent.parts.filter((part) => part.id.startsWith("node-text:")),
  ).toHaveLength(5);
  expect(extent.textMeasurement).toBe("measured");
});
