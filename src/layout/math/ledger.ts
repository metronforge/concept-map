import { formulaReader, type Formula, type Occurrence } from "./formula.js";
import { array, copyArray, field, identifier, record } from "./input.js";
import {
  affineRow,
  requireCoordinateSpace,
  type CoordinateSpace,
} from "./values.js";

interface Group {
  readonly id: string;
  readonly formula: Formula;
}

export interface Ledger {
  readonly groups: readonly Group[];
  readonly occurrences: readonly Occurrence[];
}

/**
 * The issued object is the runtime model identity. The revision label and
 * measurement reference describe its source context, without authenticating it.
 */
export interface Model {
  readonly revisionLabel: string;
  readonly measurement: string;
  readonly space: CoordinateSpace;
  readonly ledger: Ledger;
}

const models = new WeakSet<Model>();

function occurrenceReader(space: CoordinateSpace, input: unknown) {
  const namespace = Symbol("occurrence namespace");
  const remaining = new Map<string, Occurrence>();
  const occurrences = copyArray(array(input), (source) => {
    const value = record(source);
    const id = identifier(field(value, "id"));
    if (remaining.has(id)) throw new TypeError(`Duplicate occurrence ${id}`);
    const item = Object.freeze({
      id,
      namespace,
      origin: identifier(field(value, "origin")),
      row: affineRow(space, field(value, "row")),
    });
    remaining.set(id, item);
    return item;
  });
  return { occurrences, remaining, formula: formulaReader(remaining) };
}

function requireNoSurplus(remaining: Map<string, Occurrence>) {
  if (remaining.size > 0) throw new TypeError("Surplus ledger occurrences");
}

/** Active groups are conjoined. Their trees are the sole formula authority. */
export function createModel(input: unknown): Model {
  const value = record(input);
  const space = requireCoordinateSpace(field(value, "space"));
  const rows = occurrenceReader(space, field(value, "occurrences"));
  const ids = new Set<string>();
  const groups = copyArray(array(field(value, "groups")), (source) => {
    const group = record(source);
    const id = identifier(field(group, "id"));
    if (ids.has(id)) throw new TypeError(`Duplicate group ${id}`);
    ids.add(id);
    return Object.freeze({
      id,
      formula: rows.formula(field(group, "formula")),
    });
  });
  requireNoSurplus(rows.remaining);
  const model = Object.freeze({
    revisionLabel: identifier(field(value, "revisionLabel")),
    measurement: identifier(field(value, "measurement")),
    space,
    ledger: Object.freeze({ groups, occurrences: rows.occurrences }),
  });
  models.add(model);
  return model;
}

export function requireModel(input: unknown): Model {
  const model = record(input) as Model;
  if (!models.has(model)) throw new TypeError("Unvalidated model");
  return model;
}

/** A scope predicate gets its own namespace, independent of the active ledger. */
export function scopePredicate(
  space: CoordinateSpace,
  input: unknown,
): Formula {
  requireCoordinateSpace(space);
  if (input === undefined) return Object.freeze({ kind: "true" });
  const value = record(input);
  const rows = occurrenceReader(space, field(value, "occurrences"));
  const formula = rows.formula(field(value, "formula"));
  requireNoSurplus(rows.remaining);
  return formula;
}
