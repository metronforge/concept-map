import { expect, test } from "vitest";
import fc from "fast-check";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { check } from "../../../src/layout/stages/report.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

type Point = [number, number];
const geometry = fc.record({
  x: fc.integer({ min: -128, max: 128 }),
  y: fc.integer({ min: -128, max: 128 }),
  width: fc.integer({ min: 32, max: 128 }),
  height: fc.integer({ min: 32, max: 128 }),
  size: fc.constantFrom(5, 10, 20),
});
type Geometry = fc.ArbitraryValue<typeof geometry>;
const rounded = (n: number) => Math.round(n * 1000) / 1000;

function routes(g: Geometry, lines: Point[][], tolerance = 0, axis = 0) {
  const map = ResolvedMapSchema.parse(fixture);
  map.nodes.a.box = axis
    ? [g.y, g.x, g.height, g.width]
    : [g.x, g.y, g.width, g.height];
  map.edges.ab.to = map.edges.ab.from;
  map.edges.ab.path = lines
    .map((line) =>
      line
        .map(([x, y], i) => `${i ? "L" : "M"}${axis ? y : x} ${axis ? x : y}`)
        .join(" "),
    )
    .join(" ");
  return check(map, map, { textSize: g.size, tolerance }).routes;
}

const penetration = (depth: number) => [
  { edge: "ab", kind: "penetrates", node: "a", depth },
];

test("generated corner chords have the depth of their largest inset rectangle", () => {
  fc.assert(
    fc.property(
      geometry,
      fc.constantFrom(1, 3, 5, 7),
      fc.constantFrom(2, 4, 6, 8),
      (g, c, d) => {
        const right = g.x + g.width;
        const bottom = g.y + g.height;
        // The chord cuts the bottom/right corner at distances c and d.
        // An inset rectangle meets it iff r/c + r/d <= 1, so its largest
        // inset is cd/(c+d). Extend both ends to keep the maximum interior.
        const line: Point[] = [
          [right + d, bottom - 2 * c],
          [right - 2 * d, bottom + c],
        ];
        for (const scale of [1, 2]) {
          const scaled = {
            x: g.x * scale,
            y: g.y * scale,
            width: g.width * scale,
            height: g.height * scale,
            size: g.size * scale,
          };
          const points = line.map(([x, y]): Point => [x * scale, y * scale]);
          for (const axis of [0, 1])
            expect(
              routes(scaled, [points], 0, axis).filter(
                (r) => r.kind === "penetrates",
              ),
            ).toEqual(penetration(rounded((c * d) / (c + d) / g.size)));
        }
      },
    ),
    { seed: 2275, numRuns: 100 },
  );
});

test("generated endpoint depths partition penetration tolerance on both axes", () => {
  fc.assert(
    fc.property(geometry, (g) => {
      const right = g.x + g.width;
      const middle = g.y + g.height / 2;
      // Closest side is always the right side. Depth grows monotonically
      // to the interior endpoint; reversing the segment tests t=0 and t=1.
      // For the candidate-range guard A=(t>=0), B=(t<=1), the box
      // midpoint candidate is >1 forward and <0 backward. With endpoints
      // 0 and 1 these supply (true,false)/(true,true) and
      // (false,skipped)/(true,true): the latter is a masking MC/DC pair.
      for (const offset of [-1, 0, 1]) {
        const depth = g.size / 8 + offset / 256;
        const line: Point[] = [
          [right + 1, middle],
          [right - depth, middle],
        ];
        for (const axis of [0, 1])
          for (const points of [line, [...line].reverse()])
            expect(routes(g, [points], 0.125, axis)).toEqual(
              offset > 0 ? penetration(rounded(depth / g.size)) : [],
            );
      }
    }),
    { seed: 2276, numRuns: 50 },
  );
});

test("generated endpoint gaps partition attachment tolerance at either end", () => {
  fc.assert(
    fc.property(geometry, (g) => {
      const right = g.x + g.width;
      const middle = g.y + g.height / 2;
      for (const offset of [-1, 0, 1]) {
        const gap = (2 * g.size) / 5 + offset / 256;
        const line: Point[] = [
          [right + gap, middle],
          [right, middle],
        ];
        for (const axis of [0, 1])
          for (const reverse of [false, true])
            expect(
              routes(g, [reverse ? [...line].reverse() : line], 0, axis),
            ).toEqual(
              offset > 0
                ? [
                    {
                      edge: "ab",
                      kind: "detached",
                      end: reverse ? "to" : "from",
                      gap: rounded(gap / g.size),
                    },
                  ]
                : [],
            );
      }
    }),
    { seed: 2277, numRuns: 50 },
  );
});

test("generated subpath joins use the last vertex and accept exact tolerance", () => {
  fc.assert(
    fc.property(geometry, (g) => {
      const right = g.x + g.width;
      const middle = g.y + g.height / 2;
      const first: Point[] = [
        [right, middle],
        [right + 10, middle],
        [right + 20, middle],
      ];
      for (const axis of [0, 1]) {
        // MC/DC for k && gap>tolerance: first subpath is (false, skipped);
        // second subpath toggles (true,false) -> (true,true) at equality.
        expect(
          routes(g, [[first[0], first[1], first[0]]], 0.125, axis),
        ).toEqual([]);
        for (const offset of [-1, 0, 1]) {
          const gap = g.size / 8 + offset / 256;
          const second: Point[] = [
            [right + 20 + gap, middle],
            [right, middle],
          ];
          expect(routes(g, [first, second], 0.125, axis)).toEqual(
            offset > 0 ? [{ edge: "ab", kind: "disconnected" }] : [],
          );
        }
      }
    }),
    { seed: 2278, numRuns: 50 },
  );
});
