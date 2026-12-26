import { isEnum, isSet, type Trace } from "../interpreter/values.js";
import type { Program } from "../program.js";

export function enumObservations(
  program: Program,
  traces: readonly Trace[],
): ReadonlyMap<string, ReadonlySet<string>> {
  const observed = new Map(
    program.values
      .filter(({ def }) => def.kind === "enum")
      .map(({ name }) => [name, new Set<string>()]),
  );
  const properties = program.instances.flatMap(
    ({ name, type }) =>
      program.entities
        .find((entity) => entity.name === type)
        ?.properties.flatMap(({ name: property, type }) => {
          const enumName =
            type.kind === "named"
              ? type.name
              : type.kind === "set"
                ? type.of
                : "";
          const hits = observed.get(enumName);
          return hits ? [{ instance: name, property, hits }] : [];
        }) ?? [],
  );
  for (const trace of traces) {
    for (const state of [
      trace.start,
      ...trace.steps.map((step) => step.state),
    ]) {
      for (const { instance, property, hits } of properties) {
        const value = state[instance]?.[property];
        if (value === undefined) continue;
        for (const item of isSet(value) ? value.set : [value])
          if (isEnum(item)) hits.add(item.enum);
      }
    }
  }
  return observed;
}
