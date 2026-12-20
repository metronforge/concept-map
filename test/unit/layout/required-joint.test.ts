import { afterEach, expect, test, vi } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { bendCount } from "../../../src/layout/sketch-bends.js";
import { chooseSketch } from "../../../src/layout/sketch-route.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import {
  check,
  layout,
  ResultRejectedError,
} from "../../../src/layout/index.js";
import { selectSketch } from "../../../src/layout/select-sketch.js";
import { sketchChoices } from "../../../src/layout/finish-sketch.js";
import * as joint from "../../../src/layout/route/joint-route.js";
import { repairFixture } from "./repair-fixture.js";

afterEach(() => vi.restoreAllMocks());

function fixture() {
  const f = repairFixture("side");
  const { source, problem, routes, engine } = f;
  const placer = {
    name: "wrong side",
    capabilities: {
      direction: "preferred",
      pin: "preferred",
      side: "required",
    } as const,
    async place() {
      return engine;
    },
    async layout() {
      return engine;
    },
  };
  const choose = (original = engine, current = original) => {
    const existing = routes(original).draw(current).raw.map;
    return {
      existing,
      ...selectSketch(source, problem, original, existing, measure, {
        maxBends: 0,
      }),
    };
  };
  return { ...f, choose, placer };
}

// The joint router preserves a stated port. Supply a route on the actual
// optimum to test selection without replacing the solver or its certificate.
test("a certified side repair can add bends at natural width", async () => {
  const { repair, source, placer, choose } = fixture();
  vi.spyOn(joint, "routeJointSketch").mockReturnValue(repair);
  const { choice } = choose();
  expect(choice).toMatchObject({
    variant: "joint",
    reason: "repair",
    existing: { bends: 0 },
    joint: { bends: 3 },
  });
  const result = await layout(source, placer, { intent: false });
  expect(sketchChoices.get(result)).toMatchObject({
    variant: "joint",
    reason: "repair",
  });
  expect(check(source, result).constraints).toContainEqual(
    expect.objectContaining({ kind: "side", holds: true }),
  );
});

test("a new contact blocks a side repair and validation rejects the incumbent", async () => {
  const { unsafe, source, placer, choose } = fixture();
  const route = vi.spyOn(joint, "routeJointSketch").mockReturnValue(unsafe);
  const selected = choose();
  expect(selected.resolved).toBe(selected.existing);
  await expect(
    layout(source, placer, { intent: false }),
  ).rejects.toBeInstanceOf(ResultRejectedError);
  expect(route).toHaveBeenCalledTimes(2);
});

test("a certified route that breaks a side loses even when all measures improve", () => {
  const { invalid, crossed, choose } = fixture();
  vi.spyOn(joint, "routeJointSketch").mockReturnValue(invalid);
  const { choice, existing, resolved } = choose(crossed);
  expect(choice).toMatchObject({
    variant: "existing",
    reason: "proposal-rejected",
  });
  expect(resolved).toBe(existing);
});

test("a broken engine side gives no priority over a feasible incumbent", () => {
  const { engine, repair, choose } = fixture();
  vi.spyOn(joint, "routeJointSketch").mockReturnValue(repair);
  const { existing, resolved, choice } = choose(
    engine,
    structuredClone(repair),
  );
  expect(resolved).toBe(existing);
  expect(choice.reason).toBe("no-improvement");
});

test("the router and the joint solver both repair a pin that needs more bends", () => {
  const { source, target: original, routes } = repairFixture();
  source.layout = {
    hints: [
      { kind: "pin", node: "a", at: [130, 18], strength: "required" },
      { kind: "pin", node: "c", at: [30, 218], strength: "required" },
      { kind: "pin", node: "b", at: [330, 18], strength: "preferred" },
      { kind: "pin", node: "d", at: [330, 218], strength: "preferred" },
      { kind: "pin", node: "s", at: [210, 118], strength: "preferred" },
    ],
  };
  const problem = buildProblem(source, measure.measure, false);
  const drawings = routes(original);
  const placed = chooseSketch(drawings, problem);
  expect(bendCount(placed)).toBeGreaterThan(bendCount(original));
  const existing = drawings.draw(original).raw.map;
  const joint = selectSketch(source, problem, original, existing, measure, {
    maxBends: 0,
  });
  expect(joint.choice.reason).toBe("repair");
  expect(joint.choice.joint.bends).toBeGreaterThan(joint.choice.existing.bends);
  for (const map of [drawings.draw(placed).raw.map, joint.resolved]) {
    const required = check(source, map).constraints.filter(
      (c) => c.strength === "required",
    );
    expect(required.map((c) => c.holds)).toEqual([true, true]);
  }
});

test("a missed side on the incumbent takes precedence over a preferred alignment", () => {
  const { source, engine, repair, choose } = fixture();
  source.layout!.hints.push({
    kind: "align",
    nodes: ["s", "b"],
    same: "x",
    anchor: "start",
    strength: "preferred",
  });
  vi.spyOn(joint, "routeJointSketch").mockReturnValue(repair);
  const { existing, resolved, choice } = choose(
    structuredClone(repair),
    engine,
  );
  expect(check(source, existing).constraints.at(-1)?.holds).toBe(true);
  expect(check(source, resolved).constraints.at(-1)?.holds).toBe(false);
  expect(choice.reason).toBe("repair");
});
