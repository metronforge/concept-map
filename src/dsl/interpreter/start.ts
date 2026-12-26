import type { Assignment } from "../ast.js";
import { Machine } from "./evaluation.js";
import { Fault, type Env, type Val } from "./values.js";

const NO_NAMES: Env = new Map();

/** Reads the state before start and refuses what start itself sets. */
class StartReader extends Machine {
  readonly set = new Set<string>();
  current!: Assignment;

  constructor(machine: Machine) {
    super(machine.program);
    this.state = machine.snapshot();
  }

  override read(ref: string, property: string): Val {
    const name = `${ref}.${property}`;
    if (this.set.has(name))
      throw new Fault(
        "invalid-start",
        `${this.current.target.join(".")} reads ${name}, which the same start sets`,
        `write the value itself instead of ${name}`,
        this.current.span,
      );
    return super.read(ref, property);
  }
}

/** Leaves every other mistake to the assignment itself, which reports it. */
function attempt(run: () => void): void {
  try {
    run();
  } catch (error) {
    if (!(error instanceof Fault) || error.code === "invalid-start")
      throw error;
  }
}

/**
 * All start values are read before any is set, so a value that reads a
 * property of the same start would silently get its old value.
 */
export function checkStart(
  machine: Machine,
  start: readonly Assignment[],
): void {
  const reader = new StartReader(machine);
  for (const { target } of start)
    attempt(() => {
      const { ref, property } = machine.target(target, NO_NAMES);
      reader.set.add(`${ref}.${property}`);
    });
  for (const assignment of start) {
    reader.current = assignment;
    attempt(() => reader.evaluate(assignment.value, NO_NAMES));
  }
}
