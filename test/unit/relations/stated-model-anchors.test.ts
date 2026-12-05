import { expect, test } from "vitest";
import fc from "fast-check";
import { axisModel } from "../../../src/layout/relations/stated-model.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";
import type { RowOrigin } from "../../../src/layout/relations/stated-rows.js";

const scene = fc.record({
  ticks: fc.integer({ min: -5000, max: 5000 }),
  width: fc.integer({ min: 64, max: 1024 }),
  height: fc.integer({ min: 64, max: 1024 }),
  shift: fc.integer({ min: 1, max: 256 }),
});

// Catch erased pin/engine metadata, a released anchor retained without an
// offset, a pinned settlement anchor, and reversed or wrongly scaled offsets.
test("candidate anchors retain pin provenance and independently rounded settlement coordinates", () => {
  fc.assert(
    fc.property(scene, ({ ticks, width, height, shift }) => {
      for (const axis of ["x", "y"] as const)
        for (const engine of [false, true])
          for (const pinned of [false, true])
            for (const released of [false, true])
              for (const offset of [undefined, 0, shift, -shift])
                for (const quarter of [0, 1, 2, 3]) {
                  const input: StatedInput = {
                    boxes: {
                      a: [
                        (ticks + quarter / 4) / 64,
                        (ticks + 17 + quarter / 4) / 64,
                        width / 64,
                        height / 64,
                      ],
                    },
                    direction: "down",
                    lanes: [],
                    sameRank: [],
                    pins: pinned
                      ? [
                          {
                            node: "a",
                            path: "pin-a",
                            at: [
                              (ticks + width / 2) / 64,
                              (ticks + height / 2) / 64,
                            ],
                          },
                        ]
                      : [],
                    rankGap: 64,
                    crossGap: 32,
                  };
                  const model = axisModel({
                    input,
                    boxes: input.boxes,
                    axis,
                    engine,
                    authored: [],
                    deferred: new Set(),
                    released: new Set(released ? ["a"] : []),
                    offsets:
                      offset === undefined
                        ? undefined
                        : new Map([["a", offset]]),
                  });
                  if (typeof model === "string") throw new Error(model);
                  const anchors = [
                    { id: "@origin", variable: "@origin", position: 0 },
                  ];
                  const origins: [string, RowOrigin][] = [];
                  if (pinned) {
                    anchors.push({
                      id: `pin-a#${axis}`,
                      variable: "a",
                      position: ticks / 64,
                    });
                    origins.push([
                      `pin-a#${axis}`,
                      {
                        path: "pin-a",
                        axis,
                        role: "pin",
                        origin: "authored",
                        tier: "contractual",
                        strength: "required",
                      },
                    ]);
                  } else if (engine && (!released || offset !== undefined)) {
                    const id = offset === undefined ? "engine:a" : "settle:a";
                    // Integer quarter-tick cases, including negative coordinates
                    // and ties: 0,1 -> down; 2,3 -> up. No rounding helper reused.
                    const rounded =
                      ticks + (axis === "x" ? 0 : 17) + (quarter >= 2 ? 1 : 0);
                    anchors.push({
                      id,
                      variable: "a",
                      position: (rounded + (offset ?? 0)) / 64,
                    });
                    origins.push([
                      id,
                      {
                        path: "nodes.a",
                        axis,
                        role: "separation",
                        origin: "engine",
                        tier: "conditional",
                        strength: "preferred",
                      },
                    ]);
                  }
                  expect(model).toEqual({
                    system: {
                      variables: [
                        { id: "@origin", size: 0 },
                        { id: "a", size: (axis === "x" ? width : height) / 64 },
                      ],
                      anchors,
                      relations: [],
                    },
                    relationOrigins: new Map(origins),
                    rows: [],
                    rowOrigins: [],
                    rowIds: [],
                  });
                }
    }),
    { numRuns: 30 },
  );
});
