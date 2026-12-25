import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import * as fc from "fast-check";
import { renderFigure, type ResolvedMap } from "../../src/index.js";
import {
  layout,
  layoutNarrow,
  check,
  checkNodeText,
} from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { elkEngine } from "../../src/layout/elk.js";
import { polylines } from "../../src/layout/stages/paths.js";
import { shapesMap, shapes } from "./fixtures/shapes.js";
import coffee from "../../examples/coffee/kinds.json" with { type: "json" };

// Independent equations for the generated outline, including rounded corners.
function verify(d: ResolvedMap) {
  expect(check(d, d).routes).toEqual([]);
  expect(checkNodeText(d, d)).toEqual([]);
  for (const edge of Object.values(d.edges)) {
    const line = polylines(edge.path, true)[0];
    for (const [id, p] of [
      [edge.from, line[0]],
      [edge.to, line.at(-1)!],
    ] as const) {
      const [x, y, w, h] = d.nodes[id].box;
      const u = Math.abs(p[0] - x - w / 2),
        v = Math.abs(p[1] - y - h / 2);
      if (id === "diamond") expect((2 * u) / w + (2 * v) / h).toBeCloseTo(1, 6);
      else if (["circle", "initial", "final"].includes(id)) {
        expect(w).toBe(h);
        expect(Math.hypot(u, v)).toBeCloseTo(w / 2, 6);
      } else {
        const r = id === "box" ? 5 : id === "rounded" ? 18 : 0;
        const dx = u - w / 2 + r,
          dy = v - h / 2 + r;
        if (dx > 0 && dy > 0) expect(Math.hypot(dx, dy)).toBeCloseTo(r, 6);
        else expect(Math.max(dx, dy)).toBeCloseTo(r, 6);
      }
    }
  }
}
for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  for (const direction of ["down", "right"] as const) {
    test(
      name +
        " " +
        direction +
        " attaches returns, loops and sketches at both scales",
      async () => {
        const m = shapesMap(direction);
        const hints = shapes.map((node, i) => ({
          kind: "pin",
          node,
          at:
            direction === "down" ? [140, 100 + i * 175] : [100 + i * 175, 140],
        }));
        for (const src of [
          {
            ...m,
            edges: {
              ...m.edges,
              back: { from: "diamond", to: "rounded" },
              loop: { from: "circle", to: "circle" },
            },
          },
          { ...m, layout: { hints } },
        ]) {
          const d = await layout(src, engine);
          verify(d);
          expect(d.nodes.bar.box.slice(2)).toEqual(
            direction === "down" ? [60, 6] : [6, 60],
          );
          const narrow = await layoutNarrow(src, engine, d.viewBox[0] / 11.5);
          expect(narrow!.viewBox).not.toEqual(d.viewBox);
          verify(narrow!);
        }
      },
    );
  }
test("varying labels, tags, icons and routes preserve containment and attachment", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.integer({ min: 1, max: 32 }),
      fc.boolean(),
      fc.boolean(),
      fc.constantFrom(...shapes),
      async (n, tag, icon, target) => {
        const m = shapesMap(tag ? "down" : "right");
        for (const id of ["circle", "diamond", "rounded", "box"]) {
          m.nodes[id].label = "W".repeat(n);
          if (!tag) delete m.nodes[id].tag;
          if (icon) Object.assign(m.kinds[id], { icon: "clock" });
        }
        m.edges.extra = { from: "diamond", to: target };
        verify(await layout(m, dagreEngine));
      },
    ),
    { numRuns: 24 },
  );
});

// SHA-256 over the drawing and figure from 1967bbd, including kind icons.
test("maps with kinds but no shape keep their original bytes across draws", async () => {
  const expected = {
    down: "979ca038cf9bf17446efa9bfe8cba823fe68b519886428425f87f027d63134e3",
    right: "513d456b82c38cd09770e454f8a1744fb45cb82b6b234600b6dd599312890c63",
  };
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom("down" as const, "right" as const),
      fc.constantFrom(...shapes),
      async (direction, shape) => {
        await layout(
          {
            ...coffee,
            kinds: { ...coffee.kinds, drink: { label: "Drink", shape } },
          },
          dagreEngine,
        );
        const d = await layout({ ...coffee, direction }, dagreEngine);
        expect(
          createHash("sha256")
            .update(JSON.stringify(d))
            .update(renderFigure(d))
            .digest("hex"),
        ).toBe(expected[direction]);
      },
    ),
    { numRuns: 8 },
  );
});
