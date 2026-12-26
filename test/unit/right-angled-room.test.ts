import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { generatedRoutes } from "../../scripts/routing/generated.mjs";
import { dagreEngine } from "../../src/layout/dagre.js";
import { elkEngine } from "../../src/layout/elk.js";
import { check, layout } from "../../src/layout/index.js";
import { expandedDrawing } from "../../src/layout/route/right-angle-expand.js";
import { routingRoom } from "../../src/layout/route/route-room-gaps.js";
import { SourceMapSchema, type SourceMap } from "../../src/schema.js";
import { viewport } from "../../src/schema/viewport.js";

function request(source: SourceMap): SourceMap {
  return { ...source, layout: { ...source.layout, routing: "right-angled" } };
}

const area = (viewBox: Parameters<typeof viewport>[0]) => {
  const [, , width, height] = viewport(viewBox);
  return width * height;
};

test.each([
  "agent/map",
  "coffee/map",
  "coffee/kinds",
  "door/map",
  "door/shapes",
  "gcd/map",
])("uses clear natural-size corridors on %s", async (file) => {
  const source = SourceMapSchema.parse(
    JSON.parse(readFileSync(`examples/${file}.json`, "utf8")),
  );
  const ordinary = await layout(source, dagreEngine);
  const routed = await layout(request(source), dagreEngine);
  const quality = check(request(source), routed);
  expect(quality.hard).toBe(0);
  expect(quality.lines.slanted).toEqual([]);
  expect(routingRoom(routed).problems).toEqual([]);
  expect(quality.crossings.count).toBeLessThanOrEqual(
    check(source, ordinary).crossings.count,
  );
});

test("makes space between occupied rows or columns when the initial places lack room", async () => {
  const source = SourceMapSchema.parse(generatedRoutes()[12][1]);
  const ordinary = await layout(source, dagreEngine);
  const routed = await layout(request(source), dagreEngine);
  expect(check(source, ordinary).crossings.count).toBeGreaterThanOrEqual(
    check(request(source), routed).crossings.count,
  );
  expect(check(request(source), routed).lines.slanted).toEqual([]);
  expect(routingRoom(routed).problems).toEqual([]);
  expect(area(routed.viewBox)).toBeGreaterThan(area(ordinary.viewBox));
  expect(area(routed.viewBox)).toBeLessThanOrEqual(
    area(ordinary.viewBox) * 1.35,
  );
});

test("spreads an unpinned row away from the required pin without changing box sizes", async () => {
  const source = SourceMapSchema.parse(
    JSON.parse(readFileSync("examples/gcd/map.json", "utf8")),
  );
  const ordinary = await layout(source, dagreEngine);
  const [x, y] = ordinary.nodes.input.box;
  const fixed: SourceMap = {
    ...source,
    layout: {
      hints: [{ kind: "pin", node: "input", at: [x, y], strength: "required" }],
    },
  };
  const spread = expandedDrawing(fixed, ordinary, [0, 0.2]);
  expect(spread.nodes.input.box).toEqual(ordinary.nodes.input.box);
  expect(spread.nodes.result.box[1]).toBeGreaterThan(
    ordinary.nodes.result.box[1],
  );
  for (const [id, { box }] of Object.entries(ordinary.nodes))
    expect(spread.nodes[id].box.slice(2)).toEqual(box.slice(2));
});

test("can clear a port by reserving the same tracks in another order", async () => {
  const source = SourceMapSchema.parse(generatedRoutes()[82][1]);
  const ordinary = await layout(source, dagreEngine);
  const routed = await layout(request(source), dagreEngine);
  const result = check(request(source), routed);
  expect(result.lines.slanted).toEqual([]);
  expect(routingRoom(routed).problems).toEqual([]);
  expect(result.hard).toBeLessThanOrEqual(check(source, ordinary).hard);
});

test("repairs an already orthogonal ELK drawing with separated but too close paired tracks", async () => {
  const source = SourceMapSchema.parse(
    JSON.parse(readFileSync("examples/coffee/map.json", "utf8")),
  );
  const ordinary = await layout(source, elkEngine);
  const gap = routingRoom(ordinary).pairedGap;
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(12);
  expect(check(request(source), ordinary).lines.slanted).toEqual([]);
  const routed = await layout(request(source), elkEngine);
  expect(routingRoom(routed).problems).toEqual([]);
  expect(routingRoom(routed).pairedGap).toBeGreaterThanOrEqual(12);
});
