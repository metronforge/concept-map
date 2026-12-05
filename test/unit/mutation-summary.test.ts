import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { mutationSummary } from "../../scripts/mutation-summary.mjs";

const statuses = [
  "Killed",
  "Survived",
  "NoCoverage",
  "Timeout",
  "RuntimeError",
  "CompileError",
  "Ignored",
  "Pending",
] as const;
const report = (values: readonly string[]) => ({
  files: {
    "src/render/url.ts": { mutants: values.map((status) => ({ status })) },
  },
});

describe("mutation count summary", () => {
  it("counts each outcome, combining worker and compile errors", () => {
    expect(mutationSummary(report(statuses))).toBe(
      "| File | Mutants | Killed | Survived | No coverage | Timeouts | Errors | Ignored | Pending |\n" +
        "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |\n" +
        "| src/render/url.ts | 8 | 1 | 1 | 1 | 1 | 2 | 1 | 1 |\n",
    );
  });

  it("accounts for every generated mutant exactly once", () => {
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...statuses)), (values) => {
        const row = mutationSummary(report(values)).trim().split("\n")[2];
        const counts = row.split("|").slice(2, -1).map(Number);
        expect(counts[0]).toBe(values.length);
        expect(counts.slice(1).reduce((sum, count) => sum + count, 0)).toBe(
          values.length,
        );
        expect(counts[5]).toBe(
          values.filter((s) => ["RuntimeError", "CompileError"].includes(s))
            .length,
        );
      }),
    );
  });

  it("includes empty files and orders paths consistently", () => {
    expect(
      mutationSummary({ files: { z: { mutants: [] }, a: { mutants: [] } } })
        .split("\n")
        .slice(2),
    ).toEqual([
      "| a | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |",
      "| z | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |",
      "",
    ]);
  });

  it("keeps filenames from adding Markdown rows or columns", () => {
    expect(mutationSummary({ files: { "a|b\nc": { mutants: [] } } })).toContain(
      "| a&#124;b c | 0 |",
    );
  });

  it("rejects unknown outcomes instead of silently losing mutants", () => {
    expect(() => mutationSummary(report(["Unknown"]))).toThrow(
      "Unknown mutant status: Unknown",
    );
  });
});
