import { expect, test } from "vitest";
import {
  check,
  layout,
  ResultRejectedError,
} from "../../../src/layout/index.js";
import type { LayoutProblem } from "../../../src/layout/problem.js";
import { resolvedBends } from "../../../src/layout/sketch-bends.js";
import {
  inspectorPolicy,
  inspectRoutes,
} from "../../../src/layout/inspect-routes.js";
import { screenDrawing } from "../../../src/layout/screen-drawing.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import { placementHints, repairFixture } from "./repair-fixture.js";

test.each(placementHints)(
  "a route cannot break required $kind after placement",
  (hint) => {
    const { source, routes, repair } = repairFixture();
    source.layout = { hints: [hint] };
    const moved = structuredClone(repair);
    const id =
      hint.kind === "between" || hint.kind === "equalSpacing" ? "s" : "b";
    const axis = hint.kind === "relation" ? 0 : 1;
    moved.nodes[id][axis] += 10;
    if (id === "b") moved.edges.bd.points[0][axis] += 10;
    const drawings = routes(repair);
    const inspect = inspectRoutes(drawings, repair);
    const raw = drawings.draw(moved).raw;
    const decision = screenDrawing(
      raw,
      [drawings.draw(repair).raw],
      inspectorPolicy(source),
    );
    expect(decision.reasons).toEqual([
      { rule: "constraint", ids: [raw.constraints[0].id] },
    ]);
    expect(inspect(moved)).toEqual([raw.constraints[0].id]);
    expect(inspectRoutes(drawings, repair, [])(moved)).toEqual([]);
    expect(chooseRoute(moved, () => repair, inspect)).toEqual({
      result: repair,
      conflicts: [],
    });
  },
);

test("the inspector checks lane membership even before stated placement", () => {
  const { source, routes, repair } = repairFixture();
  source.nodes.s.lane = "middle";
  source.lanes.middle = { label: "Middle", layer: "work" };
  repair.lanes.middle = [0, 80, 400, 80];
  const outside = structuredClone(repair);
  outside.lanes.middle[1] = 140;
  const drawings = routes(repair);
  const inspect = inspectRoutes(drawings, repair, []);
  expect(inspect(outside)).toEqual(["constraint:lanes"]);
  expect(inspect(repair)).toEqual([]);
});

test("free routing repairs a missed side unless the new placement hits another arrow", async () => {
  const { source, target } = repairFixture("side");
  source.layout!.hints = [
    ...source.layout!.hints.filter((h) => h.kind === "side"),
    { kind: "free", edge: "ac", strength: "preferred" },
  ];
  const draw = (hit: boolean) => {
    const engine = {
      name: "straight routes",
      capabilities: { direction: "preferred", side: "required" } as const,
      layout: async () => target,
      async place(problem: LayoutProblem) {
        const result = structuredClone(target);
        if (!problem.edges.some((edge) => edge.id === "ac")) {
          delete result.edges.ac;
          if (hit) result.nodes.s[0] = 300;
        }
        return result;
      },
    };
    return layout(source, engine, { intent: false });
  };
  const repaired = await draw(false);
  expect(resolvedBends(repaired)).toBeGreaterThan(0);
  expect(check(source, repaired).constraints).toContainEqual(
    expect.objectContaining({ kind: "side", holds: true }),
  );
  await expect(draw(true)).rejects.toBeInstanceOf(ResultRejectedError);
});
