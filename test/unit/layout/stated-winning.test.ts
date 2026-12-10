import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import type {
  AxisModel,
  WinningAxis,
} from "../../../src/layout/relations/stated-types.js";
import { winningAxes } from "../../../src/layout/relations/stated-winning.js";
import { prepareStatedSource } from "../../../src/layout/stated-source-authority.js";
import type { LayoutResult } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

function axis(axis: WinningAxis["axis"], position: number): WinningAxis {
  const model: AxisModel = {
    system: {
      variables: [{ id: "a", size: 60 }],
      anchors: [{ id: "engine:a", variable: "a", position }],
      relations: [],
    },
    rows: [],
    rowOrigins: [],
    rowIds: [],
    relationOrigins: new Map([
      [
        "engine:a",
        {
          path: "a",
          tier: "conditional",
          strength: "required",
          role: "pin",
          axis,
          origin: "engine",
        },
      ],
    ]),
  };
  return { axis, model };
}

test("check both winning anchor conditions after lifting into the original identified coordinates", () => {
  const source = exactSource();
  const authority = prepareStatedSource(
    source,
    buildProblem(source, fontTableMeasurer.measure),
    fontTableMeasurer,
  )!;
  const original = authority.compiled.scope;
  try {
    const verify = winningAxes(authority, original);
    const boxes: LayoutResult["nodes"] = {
      a: [0, 0, 60, 36],
      m: [180, 140, 60, 36],
      z: [360, 280, 60, 36],
    };
    const live = authority.budget.snapshot().storage.live;
    // x=0 and y=0 satisfy the two local equalities after distinct translations.
    expect(verify([axis("x", -10), axis("y", -20)], boxes, [10, 20])).toBe(
      true,
    );
    expect(authority.budget.snapshot().storage.live).toBe(live);
    // A valid original point is still invalid for a different y anchor.
    expect(verify([axis("x", -10), axis("y", -21)], boxes, [10, 20])).toBe(
      false,
    );
    expect(authority.budget.snapshot().storage.live).toBe(live);
    expect(original.branch.kind).toBe("true");
    // A fractional frame and exhausted work settle as unproved, with no lease.
    expect(verify([axis("x", -10), axis("y", -20)], boxes, [10, 20.01])).toBe(
      false,
    );
    expect(
      authority.budget.charge({
        work: authority.budget.snapshot().available.work,
      }).kind,
    ).toBe("allowed");
    expect(verify([axis("x", -10), axis("y", -20)], boxes, [10, 20])).toBe(
      false,
    );
    expect(authority.budget.snapshot().storage.live).toBe(live);
  } finally {
    authority.release();
  }
});
