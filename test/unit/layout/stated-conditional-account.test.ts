import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { mixedInput } from "../../../src/layout/relations/mixed-input.js";
import { placeInState } from "../../../src/layout/relations/state-place.js";
import { conditionalAxis } from "../../../src/layout/relations/stated-conditional.js";
import type { AxisModel } from "../../../src/layout/relations/stated-types.js";
import { prepareStatedSource } from "../../../src/layout/stated-source-authority.js";
import { exactSource } from "./exact-source-fixture.js";

function opposedAnchors(observe: () => number): AxisModel {
  const anchors = [1, 2].map((position) => ({
    id: `engine:a:${position}`,
    variable: "a",
    position,
  }));
  return {
    system: {
      variables: [
        {
          id: "a",
          get size() {
            return observe();
          },
        },
      ],
      anchors,
      relations: [],
    },
    rows: [],
    rowOrigins: [],
    rowIds: [],
    relationOrigins: new Map(
      anchors.map(({ id }) => [
        id,
        {
          axis: "x",
          origin: "engine",
          path: "nodes.a",
          role: "pin",
          tier: "conditional",
          strength: "preferred",
        },
      ]),
    ),
  };
}

test("conditional replay owns computational scratch before normalizing and never refunds consumed work", () => {
  const source = exactSource();
  const authority = prepareStatedSource(
    source,
    buildProblem(source, fontTableMeasurer.measure),
    fontTableMeasurer,
  )!;
  const { budget, compiled } = authority;
  const live = () => budget.snapshot().storage.live;
  const during: number[] = [];
  const model = opposedAnchors(() => {
    during.push(live());
    return 60;
  });
  const { graph, rows } = mixedInput(model.system, model.rows);
  const conflict = placeInState(graph, rows, [], new Set(), 20);
  expect(conflict?.status).toBe("contradictory");
  if (!conflict) throw new Error("Expected contradictory anchors");
  during.length = 0;
  const verify = conditionalAxis(compiled.scope, budget);
  try {
    const before = budget.snapshot();
    const fill = budget.allocate(before.storage.limit - before.storage.live);
    if (fill.kind !== "allowed")
      throw new Error("Expected to exhaust live slots");
    expect(verify("x", model, undefined, conflict)).toBe(false);
    expect(during).toEqual([]);
    fill.value.release();

    expect(verify("x", model, undefined, conflict)).toBe(true);
    expect(during.length).toBeGreaterThan(0);
    expect(during.every((slots) => slots > before.storage.live)).toBe(true);
    expect(live()).toBe(before.storage.live);
    const spent = budget.snapshot().settledSpent;
    expect(spent.work).toBeGreaterThan(before.settledSpent.work);

    during.length = 0;
    budget.finish();
    expect(verify("x", model, undefined, conflict)).toBe(false);
    expect(during).toEqual([]);
    expect(live()).toBe(0);
    expect(budget.snapshot().settledSpent).toEqual(spent);
  } finally {
    authority.release();
  }
});
