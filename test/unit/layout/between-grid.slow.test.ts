import { expect, it } from "vitest";
import {
  layout,
  check,
  isStatedRelationsError,
} from "../../../src/layout/index.js";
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

function checkedBranch(
  error: unknown,
  k: number,
  n: number,
  allowed: Set<number>,
) {
  expect(isStatedRelationsError(error), `${k}/${n}`).toBe(true);
  if (!isStatedRelationsError(error)) throw error;
  expect(error.data.status, `${k}/${n}`).toBe("branch");
  expect(k).toBe(1);
  expect(allowed.has(n), `${k}/${n}`).toBe(true);
  return { k, n, status: error.data.status, message: error.message };
}

async function sweep(engine: LayoutEngine, allowedBranches: Set<number>) {
  const counts = { total: 0, placed: 0, branch: 0 };
  const failures: ReturnType<typeof checkedBranch>[] = [];
  for (let n = 2; n <= 64; n++) {
    for (let k = 1; k < n; k++) {
      if (gcd(k, n) !== 1) continue;
      counts.total++;
      const map = source(k, n);
      // Catch only layout failures; a failed independent check must fail the test.
      const result = await layout(map, engine, { strict: true }).catch(
        (error: unknown) => {
          failures.push(checkedBranch(error, k, n, allowedBranches));
          counts.branch++;
          return null;
        },
      );
      if (!result) continue;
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
  return { ...counts, failures };
}

// Missing partition: sparse n > 6 grids in solver-state/insertion-and-grid.md.
// Removing lattice rounding makes these tests fail with undecided refusals.
// Only these measured engine-order conflicts remain outside this grid task;
// fixing one is allowed, adding another or changing its diagnosis is not.
const cases = [
  {
    name: "dagre",
    engine: dagreEngine,
    branches: [
      33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 49, 50, 51,
      52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63,
    ],
  },
  {
    name: "elk",
    engine: elkEngine,
    branches: [
      33, 34, 36, 37, 38, 39, 41, 43, 44, 45, 46, 47, 49, 51, 52, 53, 54, 55,
      57, 58, 59, 61, 62, 63,
    ],
  },
];

for (const { name, engine, branches } of cases)
  it(`${name}: no undecided grid refusal for reduced ratios through 64`, async () => {
    const counts = await sweep(engine, new Set(branches));
    expect(counts.total).toBe(1259);
    expect(counts.placed + counts.branch).toBe(counts.total);
    console.info(`${name} between-grid sweep: ${JSON.stringify(counts)}`);
  }, 120_000);
