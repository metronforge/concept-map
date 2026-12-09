import { runtime, sample, stats, checkParity, fixture } from "./core.mjs";
import { source } from "./fixture.mjs";
import assert from "node:assert/strict";
for (const engine of ["dagre", "elk"]) {
  const rt = await Promise.all(
    process.argv.slice(2).map((root) => runtime(root, engine)),
  );
  for (const [name, map] of [
    ["pinned12", fixture(12, "sparse", "right")],
    ["grid", source(false, false)],
    ["mixed", source(true, false)],
  ])
    for (const width of ["natural", "narrow"]) {
      const raw = [[], []];
      for (let i = -3; i < 12; i++) {
        const pair = [];
        for (const k of i % 2 ? [1, 0] : [0, 1])
          pair[k] = await sample(rt[k], map, width);
        assert.equal(checkParity(...pair, name), undefined);
        if (i >= 0) pair.forEach((x, k) => raw[k].push(x.elapsed));
      }
      console.log(
        JSON.stringify({ engine, name, width, raw, stats: raw.map(stats) }),
      );
    }
}
