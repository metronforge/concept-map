import { expect, test } from "vitest";
import { axisModel } from "../../../src/layout/relations/stated-model.js";
import { normalizeRelations } from "../../../src/layout/math/normalize.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";

const ids = ["a", "b", "c", "d"];
const coordinates = [-2, -1, 0, 1, 2, 3, 4];
const points = coordinates.flatMap((a) =>
  coordinates.flatMap((b) =>
    coordinates.flatMap((c) => coordinates.map((d) => [a, b, c, d])),
  ),
);

function input(direction: StatedInput["direction"]): StatedInput {
  return {
    // Deliberately off-grid measurements: normalized widths are [2,3,1,2]
    // ticks, heights [3,1,2,2]. Engine positions are not source facts.
    boxes: {
      a: [-100, 100, 1.25 / 64, 2.25 / 64],
      b: [200, -200, 2.25 / 64, 0.75 / 64],
      c: [-300, 300, 0.75 / 64, 1.25 / 64],
      d: [400, -400, 2 / 64, 2 / 64],
    },
    direction,
    lanes: [
      { id: "first", nodes: ["a", "b"], lead: 20, trail: 20 },
      { id: "empty", nodes: [], lead: 500, trail: 500 },
      { id: "last", nodes: ["c"], lead: 20, trail: 20 },
    ],
    pins: [],
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
  };
}

/** Interpret normalized bounds directly, without a solver or proof checker. */
function compiled(input: StatedInput, axis: "x" | "y") {
  const model = axisModel({
    input,
    boxes: input.boxes,
    axis,
    authored: [],
    released: new Set(),
    deferred: new Set(),
    engine: false,
  });
  if (typeof model === "string") throw new Error(model);
  const graph = normalizeRelations(model.system);
  return (point: number[]) => {
    const at = Object.fromEntries(ids.map((id, k) => [id, point[k]]));
    at["@origin"] = 0;
    const vertices = [0, ...graph.variables.map((id) => at[id])];
    return (
      graph.edges.every((e) => vertices[e.to] - vertices[e.from] >= e.weight) &&
      model.rows.every(
        (r) =>
          r.terms.reduce(
            (sum, t) => sum + Number(t.coefficient) * at[t.variable],
            0,
          ) === Number(r.constant),
      )
    );
  };
}

const cases = [
  "lane order",
  "required group",
  "preferred group",
  "required pin",
  "no lanes",
  "only empty lanes",
] as const;

for (const direction of ["down", "right"] as const)
  for (const axis of ["x", "y"] as const)
    test.each(cases)(`${direction}/${axis}: source geometry for %s`, (kind) => {
      const source = input(direction);
      if (kind === "required group" || kind === "preferred group")
        source.sameRank = [
          {
            nodes: kind === "required group" ? ["a", "b"] : ["a", "c"],
            path: "layout.hints[0]",
            strength: kind === "required group" ? "required" : "preferred",
          },
        ];
      if (kind === "required pin")
        source.pins = [{ node: "d", at: [1 / 64, 1 / 64], path: "pins.d" }];
      if (kind === "no lanes") source.lanes = [];
      if (kind === "only empty lanes")
        source.lanes = source.lanes.filter((lane) => !lane.nodes.length);
      const holds = compiled(source, axis);
      const rank = axis === (direction === "right" ? "x" : "y");
      // Independent geometry, in ticks. No compiler, checker, measurement
      // helper or normalized row contributes to this expected set.
      const expected = points.map(([a, b, c, d]) => {
        if (kind === "required pin" && d !== 0) return false;
        if (!rank) return true;
        if (kind === "no lanes" || kind === "only empty lanes") return true;
        const memberEnd =
          axis === "x" ? Math.max(a + 2, b + 3) : Math.max(a + 3, b + 1);
        // The source charges no room for the empty lane (ADR 0034).
        return c >= memberEnd && (kind !== "required group" || a === b);
      });
      expect(points.map(holds)).toEqual(expected);
      // Every case has witnesses: an accidental always-false oracle is visible.
      expect(expected.filter(Boolean).length).toBeGreaterThan(0);
    });
