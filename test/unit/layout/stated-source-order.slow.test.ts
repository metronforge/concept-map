import { expect, test } from "vitest";
import { check, layout } from "../../../src/layout/index";
import { dagreEngine } from "../../../src/layout/dagre";
import { elkEngine } from "../../../src/layout/elk";
import { SourceMapSchema } from "../../../src/schema";

// #275: b is pinned, a is free and m must sit k/n of the way from a to b.
// The engines draw m outside a…b; their order used to be kept as a hard row,
// so a solvable map failed while the same map with a extra pin on a passed.
const map = (k: number, n: number) =>
  SourceMapSchema.parse({
    format: 3,
    id: "mono",
    title: "Mono",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "Alpha", layer: "main" },
      b: { label: "Beta", layer: "main" },
      m: { label: "Middle node", layer: "main" },
    },
    edges: {},
    layout: {
      hints: [
        { kind: "pin", node: "b", at: [700, 40], strength: "required" },
        {
          kind: "between",
          node: "m",
          of: ["a", "b"],
          at: [k, n],
          axes: ["x"],
          strength: "required",
        },
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["a", "b", "m"] }],
      },
    ],
  });

test.each([
  [dagreEngine, [2, 5]],
  [dagreEngine, [3, 7]],
  [dagreEngine, [5, 11]],
  [dagreEngine, [17, 41]],
  [dagreEngine, [31, 63]],
  [elkEngine, [5, 11]],
  [elkEngine, [17, 41]],
  [elkEngine, [31, 63]],
] as const)(
  "%o places m between a and b at %o when the engine order disagrees",
  async (engine, [k, n]) => {
    const source = map(k, n);
    const resolved = await layout(source, engine, { strict: true });
    const report = check(source, resolved);
    const required = report.constraints.filter(
      (c) => c.strength === "required",
    );
    expect(required.length).toBe(2);
    expect(required.every((c) => c.holds)).toBe(true);
    expect(report.hard).toBe(0);
  },
);
