import { expect, test } from "vitest";
import fc from "fast-check";
import { axisModel } from "../../../src/layout/relations/stated-model.js";
import type {
  Box,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";

const scene = fc.record({
  start: fc.integer({ min: -2000, max: 2000 }),
  size: fc.integer({ min: 64, max: 1024 }),
  extent: fc.integer({ min: 64, max: 1024 }),
  cross: fc.integer({ min: 4, max: 256 }),
});

// Catch touching boxes treated as overlapping, insertion order mistaken for
// drawing order, wrong spacing caps/flooring and missing candidate provenance.
test("candidate separations follow strict overlap, drawing order and the axis spacing cap", () => {
  fc.assert(
    fc.property(scene, ({ start, size, extent, cross }) => {
      const rank = cross + 512;
      const acrossCases = [
        { distance: -extent - 1, overlap: false },
        { distance: -extent, overlap: false },
        { distance: -extent + 1, overlap: true },
        { distance: 0, overlap: true },
        { distance: extent - 1, overlap: true },
        { distance: extent, overlap: false },
        { distance: extent + 1, overlap: false },
      ];
      for (const axis of ["x", "y"] as const)
        for (const direction of ["down", "right"] as const) {
          const isRank = (axis === "x") === (direction === "right");
          const alongCases = [
            { distance: 0, gap: 0 },
            { distance: size - 1 / 4, gap: 0 },
            { distance: size + 7 / 4, gap: 1 },
            { distance: size + cross + 3 / 4, gap: cross },
            { distance: size + rank + 7 / 4, gap: isRank ? rank : cross },
          ];
          for (const engine of [false, true])
            for (const deferred of [false, true])
              for (const reversed of [false, true])
                for (const across of acrossCases)
                  for (const along of alongCases) {
                    const box = (position: number, other: number): Box =>
                      axis === "x"
                        ? [position / 64, other / 64, size / 64, extent / 64]
                        : [other / 64, position / 64, extent / 64, size / 64];
                    const input: StatedInput = {
                      boxes: {
                        a: box(start + (reversed ? along.distance : 0), 0),
                        b: box(
                          start + (reversed ? 0 : along.distance),
                          across.distance,
                        ),
                      },
                      direction,
                      rankGap: rank / 64,
                      crossGap: cross / 64,
                      lanes: [],
                      pins: [],
                      sameRank: [],
                    };
                    // Tied leading edges keep source insertion order.
                    const first = reversed && along.distance !== 0 ? "b" : "a";
                    const second = first === "a" ? "b" : "a";
                    const id = `separation:${first}:${second}`;
                    const model = axisModel({
                      input,
                      boxes: input.boxes,
                      axis,
                      engine,
                      authored: [],
                      released: new Set(["a", "b"]),
                      deferred: new Set([
                        deferred ? id : "unrelated-separation",
                      ]),
                    });
                    if (typeof model === "string") throw new Error(model);
                    const present = engine && across.overlap && !deferred;
                    expect(model.system.relations).toEqual(
                      present
                        ? [
                            {
                              id,
                              from: first,
                              to: second,
                              kind: "minimum",
                              size: first,
                              gap: along.gap / 64,
                            },
                          ]
                        : [],
                    );
                    expect([...model.relationOrigins]).toEqual(
                      present
                        ? [
                            [
                              id,
                              {
                                path: `nodes.${second}`,
                                axis,
                                role: "separation",
                                origin: "engine",
                                tier: "conditional",
                                strength: "preferred",
                              },
                            ],
                          ]
                        : [],
                    );
                    expect(model.system.anchors).toEqual([
                      { id: "@origin", variable: "@origin", position: 0 },
                    ]);
                  }
        }
    }),
    { numRuns: 30 },
  );
});
