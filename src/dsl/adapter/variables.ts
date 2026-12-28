import type { Trace } from "../interpreter.js";
import type { Program } from "../program.js";
import { propertyType } from "../presentation.js";
import { type Builder } from "./builder.js";
import { formatValue } from "./format-value.js";

export interface Variable {
  readonly instance: string;
  readonly property: string;
  readonly name: string;
}

const segment = (id: string) => (/^[A-Za-z]/.test(id) ? id : `s-${id}`);
const variable = (instance: string, property: string): Variable => ({
  instance,
  property,
  name: `${segment(instance)}.${segment(property)}`,
});

export function variables(trace: Trace): {
  selected: Variable[];
  omitted: number;
} {
  if (trace.show)
    return {
      selected: trace.show.map(({ names }) => variable(names[0]!, names[1]!)),
      omitted: 0,
    };
  const changes = new Map<string, Variable>();
  for (const step of trace.steps) {
    for (const change of step.changes) {
      const v = variable(change.entity, change.property);
      if (!changes.has(v.name)) changes.set(v.name, v);
    }
  }
  const limit = 8;
  return {
    selected: [...changes.values()].slice(0, limit),
    omitted: Math.max(0, changes.size - limit),
  };
}

export function variableValue(
  program: Program,
  builder: Builder,
  traceState: Trace["start"],
  entry: Variable,
) {
  const { instance, property } = entry;
  const type = propertyType(program, instance, property);
  const value = builder.stateValue(traceState, instance, property);
  if (typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) {
    const def =
      type?.kind === "named" &&
      program.values.find(({ name }) => name === type.name)?.def;
    return def && def.kind === "number" && def.unit !== undefined
      ? `${value} ${def.unit}`
      : value;
  }
  return formatValue(value, builder.labelOf);
}
