import { expect, test } from "vitest";
import {
  inspectorPolicy,
  inspectRoutes,
} from "../../../src/layout/inspect-routes.js";
import { screenDrawing } from "../../../src/layout/screen-drawing.js";
import { sketchSafety } from "../../../src/layout/sketch-safety.js";
import { repairFixture } from "./repair-fixture.js";

function crossing(y = 70) {
  const { source, invalid, target, routes } = repairFixture();
  const candidate = structuredClone(target);
  // Pass across bd once, then return below both bottom boxes.
  candidate.edges.ac.points = [
    [30, 36],
    [30, y],
    [380, y],
    [380, 260],
    [30, 260],
    [30, 236],
  ];
  const drawings = routes(invalid);
  const { draw } = drawings;
  const before = draw(invalid).raw;
  const feasible = draw(target).raw;
  const after = draw(candidate).raw;
  const policy = inspectorPolicy(source);
  return {
    before,
    feasible,
    after,
    policy,
    drawings,
    invalid,
    candidate,
    source,
  };
}

const exempt = { rule: "exempt", ids: ["constraint:layout.hints[4]: pin (s)"] };
const added = { rule: "crossings", ids: ["crossings"] };

test("a required pin repair may add a crossing against the broken drawing", () => {
  const { before, after, policy, drawings, invalid, candidate } = crossing();
  expect([before.crossings, after.crossings]).toEqual([0, 1]);
  expect(screenDrawing(after, [before], policy)).toMatchObject({
    safe: true,
    reasons: [exempt],
    conflicts: [],
  });
  // Both stages also run the annotation pass at 39 em.
  expect(inspectRoutes(drawings, invalid)(candidate)).toEqual([]);
  expect(sketchSafety(drawings)(invalid, candidate)).toBe(true);
});

test("the same crossing loses against a drawing that already holds the pin", () => {
  const { feasible, after, policy } = crossing();
  expect(screenDrawing(after, [feasible], policy)).toMatchObject({
    safe: false,
    reasons: [added],
    conflicts: [],
  });
});

test.each(["engine", "incumbent"])(
  "repairing the %s drawing leaves the other crossing bound in force",
  (broken) => {
    const { before, feasible, after, policy } = crossing();
    const refs =
      broken === "engine"
        ? ([feasible, before] as const)
        : ([before, feasible] as const);
    expect(screenDrawing(after, refs, policy)).toMatchObject({
      safe: false,
      reasons: [exempt, added],
    });
  },
);

test("a pin repair cannot excuse a new contact with the pinned box", () => {
  const { before, after, policy } = crossing(118);
  const decision = screenDrawing(after, [before], policy);
  expect(decision.safe).toBe(false);
  expect(decision.reasons).toContainEqual(exempt);
  expect(decision.reasons).toContainEqual({
    rule: "new",
    ids: ['contact["line:ac","node:s"]'],
  });
  expect(decision.conflicts).toEqual(["ac"]);
});

test("a pin deferred to placement cannot release the crossing bound", () => {
  const { before, after, source } = crossing();
  expect(
    screenDrawing(after, [before], inspectorPolicy(source, [])),
  ).toMatchObject({
    safe: false,
    reasons: [added],
  });
});

test("the candidate has to hold the same constraint to earn an exemption", () => {
  const { before, after, policy } = crossing();
  const missing = { ...after, constraints: [] };
  expect(screenDrawing(missing, [before], policy).reasons).toEqual([added]);
  const broken = { ...after, constraints: before.constraints };
  expect(screenDrawing(broken, [before], policy).reasons).toEqual([
    added,
    { rule: "constraint", ids: exempt.ids },
  ]);
});
