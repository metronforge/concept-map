import type { Values } from "./record.js";

type Value = Values[string];

function scalar(value: unknown) {
  return (
    typeof value === "string" ||
    typeof value === "boolean" ||
    Number.isFinite(value)
  );
}

/** Copy at the call, before a caller can change an array or reuse a record. */
export function snapshot(values: Values, hop: number): Values {
  const fields = Object.entries(values);
  for (const field of fields) {
    const [name, value] = field;
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name))
      throw new Error(`Hop ${hop}: invalid variable name "${name}"`);
    if (Array.isArray(value)) {
      if (value.length > 12)
        throw new Error(`Hop ${hop}: "${name}" has more than 12 items`);
      const list = [...value];
      if (list.every(scalar)) {
        field[1] = list;
        continue;
      }
    } else if (scalar(value)) continue;
    throw new Error(`Hop ${hop}: invalid value for "${name}"`);
  }
  return Object.fromEntries(fields);
}

function same(a: Value | undefined, b: Value) {
  if (!Array.isArray(a) || !Array.isArray(b)) return a === b;
  return a.length === b.length && a.every((item, i) => item === b[i]);
}

/** The state belongs to this one reading of the run. So do the returned lists. */
export function changes(state: Map<string, Value>, values: Values) {
  const set = Object.entries(values).filter(
    ([name, value]) => !same(state.get(name), value),
  );
  if (!set.length) return;
  for (const field of set) {
    const [name, value] = field;
    state.set(name, value);
    if (Array.isArray(value)) field[1] = [...value];
  }
  return Object.fromEntries(set);
}
