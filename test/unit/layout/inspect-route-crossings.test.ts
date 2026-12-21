import { expect, test } from "vitest";
import { inspectRoutes } from "../../../src/layout/inspect-routes.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { repairFixture } from "./repair-fixture.js";

// Cross ac twice without touching any box or moving either endpoint.
function reroute(target: LayoutResult, y = 70) {
  const result = structuredClone(target);
  result.edges.bd.points = [
    [330, 36],
    [330, y],
    [0, y],
    [0, 160],
    [330, 160],
    [330, 200],
  ];
  return result;
}

test("a reroute with as many crossings as both references passes", () => {
  const { target, routes } = repairFixture();
  const drawings = routes(reroute(target));
  const inspect = inspectRoutes(drawings, reroute(target, 75));
  const candidate = reroute(target, 80);
  expect(drawings.draw(candidate).raw.crossings).toBe(2);
  expect(drawings.draw(candidate).refined().crossings).toBe(2);
  expect(chooseRoute(candidate, () => target, inspect).result).toBe(candidate);
});
