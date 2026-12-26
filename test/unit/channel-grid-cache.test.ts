import * as fc from "fast-check";
import { expect, test } from "vitest";
import {
  channelGrid,
  type Obstacle,
} from "../../src/layout/route/channel-grid.js";
import { channelGrid as originalGrid } from "./fixtures/channel-grid-reference.js";

const box = fc.tuple(
  fc.integer({ min: 0, max: 18 }),
  fc.integer({ min: 0, max: 18 }),
  fc.integer({ min: 1, max: 8 }),
  fc.integer({ min: 1, max: 8 }),
);

function obstacle(id: string, box: Obstacle["box"], round: boolean): Obstacle {
  const [x, y, w, h] = box;
  return {
    id,
    box,
    ...(round && {
      circle: { at: [x + w / 2, y + h / 2], radius: Math.min(w, h) / 2 },
    }),
  };
}

test("cached grid links match the original order, including border ports", () => {
  fc.assert(
    fc.property(
      fc.array(box, { minLength: 3, maxLength: 7 }),
      fc.boolean(),
      fc.boolean(),
      (boxes, frame, clipped) => {
        const obstacles = boxes.map((b, i) =>
          obstacle(String(i), b, i > 0 && i % 2 === 0),
        );
        const [x, y, w, h] = boxes[0];
        const [tx, ty, , th] = boxes[1];
        const connection = {
          from: {
            id: "0",
            kind: "node",
            point: [x + w, y + h / 2],
            sides: ["right"],
          },
          to: {
            id: "1",
            kind: frame ? "frame" : "node",
            point: [tx, ty + th / 2],
            sides: ["left"],
          },
        } satisfies Parameters<typeof channelGrid>[1];
        const nodes = frame ? obstacles.filter((o) => o.id !== "1") : obstacles;
        const bounds = clipped ? ([24, 24] as [number, number]) : undefined;
        const a = channelGrid(nodes, connection, bounds);
        const b = originalGrid(nodes, connection, bounds);
        expect([a.start, a.goal, a.points]).toEqual([
          b.start,
          b.goal,
          b.points,
        ]);
        for (let i = 0; i < a.points.length; i++) {
          const links = a.neighbours(i);
          if (JSON.stringify(links) !== JSON.stringify(b.neighbours(i)))
            throw new Error(`links differ at ${a.points[i]}`);
          if (a.neighbours(i) !== links) throw new Error("uncached links");
        }
      },
    ),
    { numRuns: 2100, seed: 538 },
  );
});
