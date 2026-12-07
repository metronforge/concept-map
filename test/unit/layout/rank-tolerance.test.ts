import { expect, test } from "vitest";
import fc from "fast-check";
import { check } from "../../../src/layout/index.js";
import { checkHints } from "../../../src/layout/stages/hints.js";
import { LayoutHints } from "../../../src/schema/hints.js";
import { drawing } from "./same-rank-fixture.js";

for (const direction of ["down", "right"] as const) {
  const rank = direction === "down" ? 1 : 0;
  for (const kind of ["sameRank", "pin"] as const) {
    function sample(offset: number) {
      const map = drawing(direction, "required");
      if (kind === "pin")
        map.layout = LayoutHints.parse({
          hints: [
            {
              kind: "pin",
              node: "a",
              at: direction === "down" ? [35, 25] : [25, 35],
            },
            {
              kind: "pin",
              node: "b",
              at: direction === "down" ? [135, 25] : [25, 135],
            },
          ],
        });
      map.nodes.b.box[rank] += offset;
      return map;
    }

    test.each([
      [0, true],
      [-0.004, true],
      [0.004, true],
      [-1 / 128, true],
      [1 / 128, true],
      [-0.008, false],
      [0.008, false],
    ] as const)(`${direction} ${kind}: offset %s holds %s`, (offset, holds) => {
      const map = sample(offset);
      expect(
        check(map, map)
          .constraints.filter((c) => c.kind === kind)
          .map((c) => c.holds),
      ).toEqual(
        kind === "pin" ? [holds ? null : false, holds ? null : false] : [holds],
      );
    });

    test(`${direction} ${kind}: generated offsets straddle both tolerance boundaries`, () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 1, max: 31 }),
          fc.constantFrom(-1, 1),
          (step, sign) => {
            // Exact binary fractions bracket the boundary without rounding ambiguity.
            const inside = sample(sign * (1 / 128 - step / 8192));
            const outside = sample(sign * (1 / 128 + step / 8192));
            expect(
              checkHints(inside, inside).every((c) => c.holds !== false),
            ).toBe(true);
            expect(
              checkHints(outside, outside).every((c) => c.holds === false),
            ).toBe(true);
          },
        ),
        { numRuns: 100, seed: 173 },
      );
    });

    test(`${direction} ${kind}: a missing box fails even with aligned remaining boxes`, () => {
      const map = sample(0);
      const resolved = structuredClone(map);
      delete resolved.nodes.b;
      expect(checkHints(map, resolved).every((c) => c.holds === false)).toBe(
        true,
      );
    });
  }
}

for (const direction of ["down", "right"] as const) {
  const axis = direction === "down" ? 1 : 0;

  test.each([
    [1 / 256, true],
    [1 / 128, false],
  ] as const)(
    `${direction}: three-box half-spread %s holds %s`,
    (offset, holds) => {
      const map = drawing(direction, "required");
      map.nodes.c = structuredClone(map.nodes.b);
      map.nodes.b.box[axis] += offset;
      map.nodes.c.box[axis] -= offset;
      map.layout = { hints: [{ kind: "sameRank", nodes: ["a", "b", "c"] }] };
      expect(checkHints(map, map).map((c) => c.holds)).toEqual([holds]);
    },
  );

  test(`${direction}: preferred pins already reject a three-box spread above tolerance`, () => {
    const map = drawing(direction);
    map.nodes.c = structuredClone(map.nodes.b);
    map.nodes.c.box[1 - axis] += 100;
    map.layout = {
      hints: Object.entries(map.nodes).map(([node, { box }]) => ({
        kind: "pin" as const,
        node,
        at: [box[0] + box[2] / 2, box[1] + box[3] / 2],
      })),
    };
    map.nodes.b.box[axis] += 1 / 128;
    map.nodes.c.box[axis] -= 1 / 128;
    expect(checkHints(map, map).map((c) => c.holds)).toEqual([
      null,
      false,
      false,
    ]);
  });

  test(`${direction}: generated rank spreads keep their verdict under every node permutation`, () => {
    const groups = fc.integer({ min: 2, max: 5 }).chain((count) =>
      fc.record({
        count: fc.constant(count),
        base: fc.integer({ min: -1000, max: 1000 }),
        step: fc.integer({ min: 1, max: 31 }),
        middle: fc.array(fc.integer({ min: 0, max: 64 }), {
          minLength: count - 2,
          maxLength: count - 2,
        }),
      }),
    );
    fc.assert(
      fc.property(groups, ({ count, base, step, middle }) => {
        for (const [spread, holds] of [
          [1 / 128 - step / 8192, true],
          [1 / 128, true],
          [1 / 128 + step / 8192, false],
        ] as const) {
          const map = drawing(direction, "required");
          const ids = Array.from({ length: count }, (_, i) => `n${i}`);
          const fractions = [0, 1, ...middle.map((n) => n / 64)];
          map.nodes = Object.fromEntries(
            ids.map((id, i) => {
              const node = structuredClone(map.nodes.a);
              node.box[axis] = base + fractions[i] * spread;
              node.box[1 - axis] = i * 100;
              return [id, node];
            }),
          );
          const verifyOrder = (prefix: string[], remaining: string[]) => {
            if (remaining.length === 0) {
              map.layout = { hints: [{ kind: "sameRank", nodes: prefix }] };
              expect(checkHints(map, map).map((c) => c.holds)).toEqual([holds]);
              return;
            }
            for (const id of remaining)
              verifyOrder(
                [...prefix, id],
                remaining.filter((other) => other !== id),
              );
          };
          verifyOrder([], ids);
        }
      }),
      { numRuns: 100, seed: 243 },
    );
  });
}
