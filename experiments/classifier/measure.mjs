import { cpus, platform, arch } from "node:os";
import { bundle, workload, relations } from "./support.mjs";
const baseline = await bundle("src/layout/relations/linear.ts");
const prototype = await bundle("experiments/classifier/stream.ts");
const checker = await bundle("experiments/classifier/check-row.ts");
const { createStream, integer } = prototype.module;
const { solveLinearEqualities } = baseline.module;
function time(f) {
  f();
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const start = performance.now();
    f();
    samples.push(performance.now() - start);
  }
  return {
    medianMs: [...samples].sort((a, b) => a - b)[2],
    samplesMs: samples,
  };
}
const results = [];
for (const kind of ["coordinate", "differences"]) {
  for (const m of [10, 50, 200]) {
    const { matrix, right, n } = workload(m, kind);
    const vars = Array.from({ length: n }, (_, i) => `x${i}`);
    const source = relations(matrix, right);
    const rows = matrix.map((a, i) => ({
      a: a.map(integer),
      b: integer(right[i]),
    }));
    results.push({
      kind,
      relations: m,
      variables: n,
      batchElimination: time(() => solveLinearEqualities(vars, source)),
      batchStream: time(() => {
        const s = createStream(n);
        rows.forEach((r) => s.insert(r));
        s.result();
      }),
      prefixElimination: time(() => {
        for (let i = 1; i <= m; i++)
          solveLinearEqualities(vars, source.slice(0, i));
      }),
      prefixStream: time(() => {
        const s = createStream(n);
        rows.forEach((r) => {
          s.insert(r);
          s.result();
        });
      }),
    });
  }
}
console.log(
  JSON.stringify(
    {
      node: process.version,
      platform: platform(),
      arch: arch(),
      cpu: cpus()[0]?.model,
      protocol:
        "one warmup, five samples, median; prebuilt inputs; final certificates included, independent checking excluded; gzip level 9, standalone minified ESM",
      gzipBytes: {
        elimination: baseline.gzipBytes,
        stream: prototype.gzipBytes,
        rowChecker: checker.gzipBytes,
      },
      results,
    },
    null,
    2,
  ),
);
