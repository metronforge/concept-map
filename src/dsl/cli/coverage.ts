import type { FlatScenario, Program } from "../program.js";
import { runAll, type Trace } from "../interpreter.js";
import { conditions } from "../interpreter/requirements.js";
import { isDslError } from "../errors.js";
import { enumObservations } from "./enum-coverage.js";
import { severalOrders } from "./order-graph.js";
import { loadProgram } from "./read.js";

interface CoverageGroup {
  file: string;
  imported: boolean;
  operations: string[];
  outcomes: { operation: string; outcome: string }[];
  conditions: { operation: string; condition: string }[];
  ends: { scenario: string; end: string }[];
  enumValues: { type: string; value: string }[];
}

type FileCoverage =
  | { file: string; groups: CoverageGroup[]; open: readonly FlatScenario[] }
  | { file: string; error: string; fix?: string };

function groupByFile(main: string, groups: Map<string, CoverageGroup>) {
  return (file: string): CoverageGroup => {
    let entry = groups.get(file);
    if (!entry) {
      entry = {
        file,
        imported: file !== main,
        operations: [],
        outcomes: [],
        conditions: [],
        ends: [],
        enumValues: [],
      };
      groups.set(file, entry);
    }
    return entry;
  };
}

function coverage(program: Program, traces: readonly Trace[]): CoverageGroup[] {
  const groups = new Map<string, CoverageGroup>();
  const group = groupByFile(program.file, groups);
  group(program.file);
  const steps = traces.flatMap((trace) => trace.steps);
  operationCoverage(program, steps, group);
  for (const [index, scenario] of program.scenarios.entries()) {
    const reached = traces[index]?.end;
    for (const end of scenario.ends)
      if (reached !== end.label)
        group(scenario.span.file).ends.push({
          scenario: scenario.name,
          end: end.label,
        });
  }
  unseenValues(program, traces, group);
  return [...groups.values()];
}

function operationCoverage(
  program: Program,
  steps: Trace["steps"],
  group: (file: string) => CoverageGroup,
): void {
  const calls = steps.filter((step) => step.refused === undefined);
  const operations = new Set(calls.map((step) => step.op));
  const refusals = new Set(
    steps.map((step) => JSON.stringify([step.op, step.refused])),
  );
  const outcomes = new Set(
    calls.map((step) => JSON.stringify([step.op, step.outcome])),
  );
  for (const op of program.ops) {
    const entry = group(op.span.file);
    if (!operations.has(op.name)) entry.operations.push(op.name);
    for (const { name } of op.outcomes)
      if (!outcomes.has(JSON.stringify([op.name, name])))
        entry.outcomes.push({ operation: op.name, outcome: name });
    for (const { text } of conditions(op.requires))
      if (!refusals.has(JSON.stringify([op.name, text])))
        entry.conditions.push({ operation: op.name, condition: text });
  }
}

function unseenValues(
  program: Program,
  traces: readonly Trace[],
  group: (file: string) => CoverageGroup,
): void {
  const observed = enumObservations(program, traces);
  for (const { name, def, span } of program.values) {
    if (def.kind !== "enum") continue;
    const entry = group(span.file);
    for (const value of def.members)
      if (!observed.get(name)?.has(value))
        entry.enumValues.push({ type: name, value });
  }
}

function examine(file: string): FileCoverage {
  try {
    const program = loadProgram(file, true);
    const groups = coverage(program, runAll(program));
    return { file, groups, open: program.scenarios.filter(severalOrders) };
  } catch (error) {
    if (!isDslError(error)) throw error;
    return { file, error: error.message, fix: error.fix };
  }
}

/** `open` holds the scenarios whose lanes could also run in another order. */
function coverageLines(
  group: CoverageGroup,
  open: readonly FlatScenario[],
): string[] {
  const oneOrder = (uses: (scenario: FlatScenario) => boolean) =>
    open.some(uses) ? " (only one order of the lanes ran)" : "";
  return [
    ...group.operations.map((operation) => `unused operation ${operation}`),
    ...group.outcomes.map(
      ({ operation, outcome }) =>
        `unreached outcome ${operation}.${outcome}` +
        oneOrder(({ steps }) => steps.some(({ op }) => op === operation)),
    ),
    ...group.conditions.map(
      ({ operation, condition }) =>
        `untested condition ${operation}: ${condition}`,
    ),
    ...group.ends.map(
      ({ scenario, end }) =>
        `unreached end "${end}" in "${scenario}"` +
        oneOrder(({ name }) => name === scenario),
    ),
    ...group.enumValues.map(
      ({ type, value }) => `unseen value ${type}.${value}`,
    ),
  ];
}

function printCoverage(result: FileCoverage): void {
  if ("error" in result) {
    console.log(`FAIL  ${result.error}`);
    if (result.fix) console.log(`      fix: ${result.fix}`);
    return;
  }
  console.log(`Coverage for ${result.file}`);
  for (const group of result.groups) {
    console.log(`  ${group.imported ? "imported" : "main"} ${group.file}`);
    const lines = coverageLines(group, result.open);
    for (const line of lines.length ? lines : ["all covered"])
      console.log(`    ${line}`);
  }
}

export function checkCoverage(args: readonly string[]): number | undefined {
  const files = args.filter((arg) => arg !== "--json" && arg !== "--coverage");
  if (!files.length) return undefined;
  const results = files.map(examine);
  if (args.includes("--json")) {
    const json = results.map((result) =>
      "error" in result
        ? { file: result.file, error: result.error }
        : { file: result.file, groups: result.groups },
    );
    console.log(JSON.stringify(json, null, 2));
  } else for (const file of results) printCoverage(file);
  return results.some((file) => "error" in file) ? 1 : 0;
}
