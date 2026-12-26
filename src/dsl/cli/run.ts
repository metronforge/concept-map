import { DslModelError } from "../errors.js";
import { suggest } from "../suggestions.js";
import { runAll, runScenario } from "../interpreter.js";
import { loadProgram } from "./read.js";

export function run(file: string, flag?: string, name?: string): number {
  const program = loadProgram(file);
  if (flag === "--scenario") {
    const scenario = program.scenarios.find((s) => s.name === name);
    if (!scenario)
      throw new DslModelError(
        `no scenario named "${name}"`,
        undefined,
        undefined,
        {
          code: "unknown-scenario",
          fix:
            name === undefined
              ? undefined
              : suggest(
                  name,
                  program.scenarios.map(({ name }) => name),
                ),
        },
      );
    console.log(JSON.stringify(runScenario(program, scenario), null, 2));
  } else {
    console.log(JSON.stringify(runAll(program), null, 2));
  }
  return 0;
}
