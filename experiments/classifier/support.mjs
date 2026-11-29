import { rolldown } from "rolldown";
import { gzipSync } from "node:zlib";

export async function bundle(input) {
  const build = await rolldown({ input });
  try {
    const { output } = await build.generate({ format: "esm", minify: true });
    const code = output[0].code;
    return {
      module: await import(
        `data:text/javascript;base64,${Buffer.from(code).toString("base64")}`
      ),
      gzipBytes: gzipSync(code, { level: 9 }).length,
    };
  } finally {
    await build.close();
  }
}
export function relations(matrix, right) {
  return matrix.map((row, i) => ({
    kind: "linear",
    terms: row.map((coefficient, j) => ({ variable: `x${j}`, coefficient })),
    constant: right[i],
  }));
}
export function workload(m, kind) {
  const n = 8;
  const matrix = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) => {
      if (kind === "coordinate") return i % n === j ? 1 : 0;
      // Seven independent difference rows; dense redundant rows follow them.
      if (i < 7) return j === i ? 1 : j === i + 1 ? -1 : 0;
      return j < 7
        ? ((i * (j + 3)) % 7) - 3
        : -Array.from({ length: 7 }, (_, k) => ((i * (k + 3)) % 7) - 3).reduce(
            (a, b) => a + b,
            0,
          );
    }),
  );
  return {
    matrix,
    right: matrix.map((row) => row.reduce((sum, a, j) => sum + a * j, 0)),
    n,
  };
}
