import { expect, it } from "vitest";
import { layout, check } from "../../../src/layout/index.js";
import { parseMap } from "../../../src/layout/check.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { LayoutEngine } from "../../../src/layout/types.js";

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const source = (k: number, n: number) =>
  parseMap({
    format: 3,
    id: "between-grid",
    title: "Between grid",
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

async function sweep(engine: LayoutEngine) {
  const counts = { total: 0, placed: 0 };
  for (let n = 2; n <= 64; n++) {
    for (let k = 1; k < n; k++) {
      if (gcd(k, n) !== 1) continue;
      counts.total++;
      const map = source(k, n);
      const result = await layout(map, engine, { strict: true });
      const report = check(map, result);
      expect(report.hard, `${k}/${n}`).toBe(0);
      const required = report.constraints.filter(
        (c) => c.strength === "required",
      );
      expect(required, `${k}/${n}`).toHaveLength(2);
      expect(
        required.every((c) => c.holds),
        `${k}/${n}`,
      ).toBe(true);
      counts.placed++;
    }
  }
  return counts;
}

// Missing partitions (docs/evidence/solver-state at commit 022bff7): sparse
// n > 6 grids in insertion-and-grid.md, and the remaining 1/n refusals in
// integer-grid/README.md.
// Every ratio has a non-overlapping witness; no refusal is allowed.
for (const [name, engine] of [
  ["dagre", dagreEngine],
  ["elk", elkEngine],
] as const)
  it(`${name}: places every reduced between ratio through 64`, async () => {
    const counts = await sweep(engine);
    expect(counts).toEqual({ total: 1259, placed: 1259 });
    console.info(`${name} between-grid sweep: ${JSON.stringify(counts)}`);
  }, 120_000);
