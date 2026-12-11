import { expect, test } from "vitest";
import { layout, check } from "../../../src/layout/index.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

const proposal: LayoutEngine = {
  async layout() {
    return {
      nodes: {
        a: [0, 0, 60, 36],
        m: [180, 140, 60, 36],
        z: [360, 280, 60, 36],
      },
      lanes: {},
      edges: {},
    };
  },
};

function preferred(equality = false) {
  const map = exactSource();
  const middle = map.layout!.hints[2]!;
  if (middle.kind !== "between") throw new TypeError("Missing midpoint");
  middle.axes = ["x"];
  map.layout!.hints.push(
    {
      kind: "relation",
      node: "m",
      of: "a",
      side: "right",
      gap: 32,
      exact: false,
      strength: "preferred",
    },
    {
      kind: "relation",
      node: "z",
      of: "m",
      side: "right",
      gap: equality ? 120 : 32,
      exact: equality,
      strength: "preferred",
    },
  );
  return map;
}

test.each([false, true])(
  "repeated stated trials place the preferred hints (new equality=%s)",
  async (equality) => {
    const map = preferred(equality);
    const result = await layout(map, proposal);
    expect(result.nodes.m!.box).toEqual([180, 140, 60, 36]);
    expect(check(map, result).constraints.every(({ holds }) => holds)).toBe(
      true,
    );
  },
);

test("two distinct refuted selections leave the required relation placed", async () => {
  const map = exactSource();
  const middle = map.layout!.hints[2]!;
  if (middle.kind !== "between") throw new TypeError("Missing midpoint");
  middle.axes = ["x"];
  map.layout!.hints.push(
    {
      kind: "relation",
      node: "m",
      of: "a",
      side: "below",
      gap: 16,
      exact: false,
      strength: "required",
    },
    {
      kind: "relation",
      node: "m",
      of: "a",
      side: "above",
      gap: 8,
      exact: false,
      strength: "preferred",
    },
    {
      kind: "relation",
      node: "a",
      of: "m",
      side: "below",
      gap: 12,
      exact: false,
      strength: "preferred",
    },
  );
  const engine: LayoutEngine = {
    async layout() {
      return {
        nodes: {
          a: [0, 0, 60, 36],
          m: [180, 20, 60, 36],
          z: [360, 280, 60, 36],
        },
        lanes: {},
        edges: {},
      };
    },
  };
  const result = await layout(map, engine);
  expect(
    result.nodes.m!.box[1] - result.nodes.a!.box[1],
  ).toBeGreaterThanOrEqual(52);
});

test("an equality-implied conflict drops the preferred relation", async () => {
  const map = preferred();
  map.layout!.hints.splice(3, 2, {
    kind: "relation",
    node: "m",
    of: "a",
    side: "right",
    gap: 130,
    exact: false,
    strength: "preferred",
  });
  // Two endpoint pins and the midpoint fix m.x − a.x = 180. This
  // selection requires ≥ 60 + 130 and has no opposing inequality.
  const dropped: [string, string | undefined][] = [];
  const result = await layout(map, proposal, {
    onUnsupportedHints: (hints) =>
      dropped.push(
        ...hints.map(({ path, reason }): [string, string | undefined] => [
          path,
          reason,
        ]),
      ),
  });
  expect(result.nodes.m!.box[0] - result.nodes.a!.box[0]).toBe(180);
  expect(dropped).toEqual([["layout.hints[3]", "contradiction"]]);
});
