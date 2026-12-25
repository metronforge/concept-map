import * as fc from "fast-check";
import { expect, test } from "vitest";
import type { ResolvedMap } from "../../src/index.js";
import {
  layout,
  layoutNarrow,
  check,
  type LayoutResult,
  type LayoutEngine,
} from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { elkEngine } from "../../src/layout/elk.js";
import { asPlacer } from "../../src/layout/legacy.js";
import type { LayoutProblem } from "../../src/layout/problem.js";
import { polylines } from "../../src/layout/stages/paths.js";
import { shapesMap } from "./fixtures/shapes.js";

function choice(direction: "down" | "right", label: string, shape: string) {
  const nodes = Object.fromEntries(
    ["pay", "retry", "paid", "yes", "no"].map((id) => [
      id,
      {
        label: id === "paid" ? label : id,
        layer: "state",
        ...(id === "paid" ? { kind: shape } : {}),
      },
    ]),
  );
  const edges = {
    pay: { from: "pay", to: "paid" },
    retry: { from: "retry", to: "paid" },
    yes: { from: "paid", to: "yes" },
    no: { from: "paid", to: "no" },
  };
  const step = {
    id: "step",
    title: "Paid?",
    text: "Paid?",
    show: Object.keys(nodes),
    edges: Object.keys(edges),
    current: ["paid"],
  };
  return {
    ...shapesMap(direction),
    nodes,
    edges,
    scenarios: [{ id: "all", label: "All", steps: [step] }],
  };
}

// Record the actual last pass, before viewport translation and attachment.
function capture(engine: LayoutEngine) {
  const placer = asPlacer(engine);
  let result: LayoutResult;
  const wrapped = {
    ...engine,
    async place(problem: LayoutProblem) {
      result = await placer.place(problem);
      return result;
    },
  };
  return { wrapped, original: () => result };
}

type XY = readonly [number, number];
function unit([x, y]: XY, [a, b]: XY) {
  const n = Math.hypot(a - x, b - y);
  return [(a - x) / n, (b - y) / n];
}

// Clip the original ray against all four half-planes, independently
// of the layout's distance iteration. For a disc use the chord offset.
function direct(shape: string, box: number[], port: XY, [dx, dy]: number[]) {
  const [x, y, w, h] = box;
  const u = port[0] - x - w / 2,
    v = port[1] - y - h / 2;
  if (shape === "circle")
    return Math.abs(u * dy - v * dx) <= (w / 2) * Math.cos(Math.PI / 12);
  let entry = -Infinity,
    exit = Infinity,
    angle = 0;
  for (const a of [h, -h])
    for (const b of [w, -w]) {
      const rate = a * dx + b * dy;
      const gap = (w * h) / 2 - a * u - b * v;
      if (rate < 0 && gap / rate > entry) {
        entry = gap / rate;
        angle = -rate / Math.hypot(a, b);
      } else if (rate > 0) exit = Math.min(exit, gap / rate);
      else if (rate === 0 && gap < 0) return false;
    }
  return entry <= exit && angle >= Math.sin(Math.PI / 12);
}

function compare(d: ResolvedMap, original: LayoutResult, shape: string) {
  const [x, y, w, h] = d.nodes.paid.box;
  expect(check(d, d).hard).toBe(0);
  for (const [id, e] of Object.entries(d.edges)) {
    const line = polylines(e.path, true)[0];
    const raw = original.edges[id].points.slice();
    if (e.from === "paid") {
      line.reverse();
      raw.reverse();
    }
    const p = line.at(-1)!;
    const u = Math.abs(p[0] - x - w / 2),
      v = Math.abs(p[1] - y - h / 2);
    const gap =
      shape === "circle"
        ? Math.hypot(u, v) - w / 2
        : (u * h + v * w - (w * h) / 2) / Math.hypot(w, h);
    expect(Math.abs(gap)).toBeLessThanOrEqual(0.5);
    const expected = unit(raw.at(-2)!, raw.at(-1)!);
    if (!direct(shape, original.nodes.paid, raw.at(-1)!, expected)) {
      expect(line.length).toBeGreaterThan(raw.length);
      continue;
    }
    expect(line.length).toBeLessThanOrEqual(raw.length);
    const actual = unit(line.at(-2)!, p);
    expect(actual[0]).toBeCloseTo(expected[0], 8);
    expect(actual[1]).toBeCloseTo(expected[1], 8);
  }
}

for (const engine of [dagreEngine, elkEngine]) {
  for (const direction of ["down", "right"] as const) {
    const run = async (label: string, shape: string) => {
      const { wrapped, original } = capture(engine);
      const map = choice(direction, label, shape);
      const natural = await layout(map, wrapped);
      compare(natural, original(), shape);
      // Wide diamonds need a gentler resize to converge in six passes.
      const narrow = await layoutNarrow(
        map,
        wrapped,
        natural.viewBox[0] /
          (label.length >= 7 && direction === "down" ? 10.8 : 11.5),
      );
      expect(narrow!.viewBox).not.toEqual(natural.viewBox);
      compare(narrow!, original(), shape);
    };
    const name = asPlacer(engine).name + " " + direction;
    test(
      name +
        " keeps pay and retry straight into the diamond and yes and no straight out",
      () => run("Paid?", "diamond"),
    );
    test(
      name + " keeps engine directions and bend counts at both widths",
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.integer({ min: 1, max: 9 }),
            fc.constantFrom("circle", "diamond"),
            (n, s) => run("W".repeat(n), s),
          ),
          {
            numRuns: 10,
            examples: [
              [9, "diamond"],
              [1, "circle"],
              [9, "circle"],
            ],
          },
        );
      },
    );
  }
}
