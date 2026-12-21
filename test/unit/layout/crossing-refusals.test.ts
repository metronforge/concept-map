import { expect, test } from "vitest";
import { check, layout } from "../../../src/layout/index.js";
import { inspectRoutes } from "../../../src/layout/inspect-routes.js";
import { layoutGraph } from "../../../src/layout/graph.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { routeDrawings } from "../../../src/layout/route-drawings.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import type { UnsupportedHint } from "../../../src/layout/types.js";
import { repairFixture } from "./repair-fixture.js";

test("a crossing refusal names only new pairs against the binding reference", () => {
  const { target, source } = repairFixture();
  // A third arrow stands to the right of bd.
  for (const [id, y] of [
    ["e", 0],
    ["f", 200],
  ] as const) {
    source.nodes[id] = { ...source.nodes.a, label: id };
    target.nodes[id] = [600, y, 60, 36];
  }
  const edge = { from: "e", to: "f" };
  source.edges.ef = edge;
  target.edges.ef = {
    points: [
      [630, 36],
      [630, 200],
    ],
  };
  const engine = structuredClone(target);
  engine.nodes.s[0] = 400; // The required pin repair exempts this reference.
  const current = structuredClone(target);
  current.edges.bd.points = [
    [330, 36],
    [330, 60],
    [0, 60],
    [0, 80],
    [330, 80],
    [330, 200],
  ];
  const candidate = structuredClone(current);
  candidate.edges.bd.points.splice(
    -1,
    0,
    [330, 140],
    [660, 140],
    [660, 160],
    [330, 160],
  );
  const graph = layoutGraph(source, fontTableMeasurer.measure);
  const drawings = routeDrawings(source, graph, engine, fontTableMeasurer, {
    measurer: fontTableMeasurer,
    widthEm: 39,
  });
  const inspect = inspectRoutes(drawings, current);
  expect(drawings.draw(current).raw.crossings).toBe(2);
  expect(drawings.draw(candidate).raw.crossings).toBe(4);
  expect(chooseRoute(null, () => candidate, inspect).crossing).toEqual({
    conflicts: ["bd", "ef"],
  });
});

test("a crossing names the blocked arrow so required alignment can try another side", async () => {
  const { source, target } = repairFixture();
  source.layout = {
    hints: [
      {
        kind: "align",
        nodes: ["a", "c"],
        same: "x",
        anchor: "start",
        strength: "required",
      },
    ],
  };
  // The engine already aligns a and c. Snapping to the placement grid moves
  // ac from x = 29.995 to 30, just across bd's detour around s.
  target.nodes.a[0] = target.nodes.c[0] = -0.005;
  target.edges.ac.points = [
    [29.995, 36],
    [29.995, 200],
  ];
  target.nodes.s[0] = 300;
  target.edges.bd.points = [
    [330, 36],
    [330, 70],
    [29.998, 70],
    [29.998, 160],
    [330, 160],
    [330, 200],
  ];
  const drawing = await layout(
    source,
    { layout: async () => target },
    { intent: false },
  );
  const report = check(source, drawing);
  expect(report.constraints[0].holds).toBe(true);
  expect(report.crossings.count).toBe(0);
  expect(report.hard).toBe(0);
  expect(drawing.nodes.b.box[1]).toBeGreaterThan(drawing.nodes.s.box[1]);
});

test("a dropped preference explains the new crossing and names both arrows", async () => {
  const { source, target } = repairFixture();
  source.layout = {
    hints: [
      {
        kind: "relation",
        node: "c",
        of: "d",
        side: "right",
        exact: false,
        strength: "preferred",
      },
    ],
  };
  const dropped: UnsupportedHint[] = [];
  const drawing = await layout(
    source,
    { layout: async () => target },
    {
      intent: false,
      onUnsupportedHints: (hints) => dropped.push(...hints),
    },
  );
  expect(check(source, drawing).crossings.count).toBe(0);
  expect(dropped).toMatchObject([
    {
      kind: "relation",
      message: "rerouting would add crossings",
      conflicts: ["ac", "bd"],
    },
  ]);
});

test("a dropped free hint names both arrows once even when they cross twice", async () => {
  const { source, target } = repairFixture();
  source.layout = {
    hints: [{ kind: "free", edge: "ac", strength: "preferred" }],
  };
  const dropped: UnsupportedHint[] = [];
  const drawing = await layout(
    source,
    {
      async layout({ edges }) {
        if (edges.length === 2) return target;
        const result = structuredClone(target);
        delete result.edges.ac;
        result.edges.bd.points = [
          [330, 36],
          [330, 70],
          [0, 70],
          [0, 160],
          [330, 160],
          [330, 200],
        ];
        return result;
      },
    },
    { intent: false, onUnsupportedHints: (hints) => dropped.push(...hints) },
  );
  expect(check(source, drawing).crossings.count).toBe(0);
  expect(dropped).toMatchObject([
    {
      kind: "free",
      message: "free routing would add crossings",
      conflicts: ["ac", "bd"],
    },
  ]);
});
