import { expect, test } from "vitest";
import {
  axisModel,
  type ModelOptions,
} from "../../../src/layout/relations/stated-model.js";
import { statedRows } from "../../../src/layout/relations/stated-rows.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";

// Different facing edges leave different amounts of room when a pair reverses.
const input: StatedInput = {
  boxes: { a: [0, 0, 60, 36], b: [140, 0, 60, 36] },
  direction: "right",
  rankGap: 64,
  crossGap: 32,
  lanes: [],
  sameRank: [],
  pins: [],
  overhang: (first, _, axis) => (axis === 0 ? (first === "a" ? 3 : 7) : 0),
};

function rows(options: Partial<ModelOptions>) {
  const model = axisModel({
    input,
    boxes: input.boxes,
    axis: "x",
    engine: true,
    authored: [],
    released: new Set(),
    deferred: new Set(),
    ...options,
  });
  if (typeof model === "string") throw Error(model);
  return model.system.relations;
}

test("changing the separation order uses the new facing edges on either search path", () => {
  expect(rows({})).toMatchObject([{ from: "a", to: "b", gap: 67 }]);
  const reversed = [{ from: "b", to: "a", gap: 71 }];
  expect(rows({ deferred: new Set(["reverse:separation:a:b"]) })).toMatchObject(
    reversed,
  );
  const sides = new Map([["a|b", { axis: "x" as const, first: "b" }]]);
  expect(rows({ input: { ...input, sides } })).toMatchObject(reversed);
});

test("placement reserves room in both lane and hint gaps without altering source proofs", () => {
  const lanes = [
    { id: "one", nodes: ["a"], lead: 0, trail: 4 },
    { id: "two", nodes: ["b"], lead: 6, trail: 0 },
  ];
  const authored = statedRows(
    {
      kind: "relation",
      node: "b",
      side: "right",
      of: "a",
      gap: 32,
      exact: false,
      origin: "stated",
      strength: "required",
      path: "layout.hints[0]",
    },
    new Map(),
    () => 64,
  );
  const options = { input: { ...input, lanes }, authored };
  expect(rows(options).map((r) => r.gap)).toEqual([35, 13, 67]);
  const deferred = new Set(
    rows(options)
      .slice(0, 2)
      .map((r) => r.id),
  );
  expect(rows({ ...options, deferred }).map((r) => r.gap)).toEqual([32, 0, 67]);
  expect(rows({ ...options, engine: false }).map((r) => r.gap)).toEqual([
    32, 0,
  ]);
});
