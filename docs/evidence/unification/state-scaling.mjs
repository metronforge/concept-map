// Time of the placement state on generated axis systems of n boxes.
// Usage, from the repository root after `npm run build`:
//   node docs/evidence/unification/state-scaling.mjs
// Rows per axis: a chain of separations in the engine order, one equality
// (align) per five boxes, one midpoint (between) per ten boxes, a pin on the
// first box; every box is pulled to its engine position (L1).
import { performance } from "node:perf_hooks";
import {
  createPlacementState,
  insertGroup,
} from "../../../dist/layout/math/placement-state.js";
import { solve } from "../../../dist/layout/math/placement-solve.js";

let seed = 1;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

function system(n) {
  const ids = Array.from({ length: n }, (_, i) => `n${i}`);
  const engine = ids.map((_, i) =>
    BigInt(i * 6400 + Math.floor(random() * 640)),
  );
  const rows = [
    { id: "pin", relation: "eq", terms: [[ids[0], 1n]], bound: engine[0] },
  ];
  for (let i = 1; i < n; i++)
    rows.push({
      id: `sep${i}`,
      relation: "ge",
      terms: [
        [ids[i], 1n],
        [ids[i - 1], -1n],
      ],
      bound: 4096n,
    });
  for (let i = 5; i < n; i += 5)
    rows.push({
      id: `align${i}`,
      relation: "eq",
      terms: [
        [ids[i], 1n],
        [ids[i - 2], -1n],
      ],
      bound: 12800n,
    });
  for (let i = 10; i < n; i += 10)
    rows.push({
      id: `between${i}`,
      relation: "eq",
      terms: [
        [ids[i - 1], 2n],
        [ids[i - 3], -1n],
        [ids[i], -1n],
      ],
      bound: 0n,
    });
  const targets = ids.map((coordinate, i) => ({
    coordinate,
    target: engine[i],
    weight: 64n,
  }));
  return { ids, rows, targets };
}

const lines = [];
for (const n of [10, 20, 50, 100, 150]) {
  const { ids, rows, targets } = system(n);
  const runs = [];
  let kind = "";
  for (let r = 0; r < 3; r++) {
    const t = performance.now();
    const step = insertGroup(createPlacementState(ids), {
      id: "g",
      strength: "required",
      rows,
    });
    kind =
      step.kind === "accepted" ? solve(step.state, targets).kind : step.kind;
    runs.push(performance.now() - t);
  }
  runs.sort((a, b) => a - b);
  lines.push({
    boxes: n,
    rows: rows.length,
    result: kind,
    medianMs: Math.round(runs[1]),
  });
  console.log(JSON.stringify(lines.at(-1)));
}
