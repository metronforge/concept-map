import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const columns = {
  Killed: 0,
  Survived: 1,
  NoCoverage: 2,
  Timeout: 3,
  RuntimeError: 4,
  CompileError: 4,
  Ignored: 5,
  Pending: 6,
};

/** Format a Stryker JSON report without hiding untested or errored mutants. */
export function mutationSummary(report) {
  const rows = [
    "| File | Mutants | Killed | Survived | No coverage | Timeouts | Errors | Ignored | Pending |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  for (const path of Object.keys(report.files).sort()) {
    const { mutants } = report.files[path];
    const counts = Array(7).fill(0);
    for (const { status } of mutants) {
      if (!Object.hasOwn(columns, status)) {
        throw new Error(`Unknown mutant status: ${status}`);
      }
      counts[columns[status]]++;
    }
    const name = path.replaceAll("|", "&#124;").replace(/[\r\n]/g, " ");
    rows.push(`| ${name} | ${[mutants.length, ...counts].join(" | ")} |`);
  }
  return rows.join("\n") + "\n";
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.stdout.write(
    mutationSummary(JSON.parse(readFileSync(process.argv[2], "utf8"))),
  );
}
