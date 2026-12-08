import { array, arrayLength, field, identifier, record } from "./input.js";
import type { AffineRow } from "./values.js";

/** The local ID names a source occurrence only within its issued namespace. */
export interface Occurrence {
  readonly id: string;
  readonly origin: string;
  readonly namespace: symbol;
  readonly row: AffineRow;
}

export type Formula =
  | Readonly<{ kind: "true" | "false" }>
  | Readonly<{ kind: "atom"; occurrence: Occurrence }>
  | Readonly<{ kind: "and" | "or"; children: readonly Formula[] }>;

type Copied = { formula: Formula; usesRows: boolean };
interface Frame {
  input: object;
  kind: "and" | "or";
  children: readonly unknown[];
  length: number;
  result: Formula[];
  usesRows: boolean;
}

function takeRow(rows: Map<string, Occurrence>, value: unknown): Occurrence {
  const name = identifier(value);
  const row = rows.get(name);
  if (!row) throw new TypeError(`Missing or repeated occurrence ${name}`);
  rows.delete(name);
  return row;
}

interface Walk {
  rows: Map<string, Occurrence>;
  copied: WeakMap<object, Copied>;
  active: Set<object>;
}

function readNode(walk: Walk, input: object): Copied | Frame {
  if (walk.active.has(input)) throw new TypeError("Cyclic formula");
  const prior = walk.copied.get(input);
  if (prior) {
    if (prior.usesRows) throw new TypeError("Repeated formula occurrence");
    return prior;
  }
  const kind = field(input, "kind");
  if (kind === "and" || kind === "or") {
    const children = array(field(input, "children"));
    walk.active.add(input);
    return {
      input,
      kind,
      children,
      length: arrayLength(children),
      result: [],
      usesRows: false,
    };
  }
  if (kind === "atom")
    return {
      formula: Object.freeze({
        kind,
        occurrence: takeRow(walk.rows, field(input, "occurrence")),
      }),
      usesRows: true,
    };
  if (kind !== "true" && kind !== "false")
    throw new TypeError("Invalid formula kind");
  return { formula: Object.freeze({ kind }), usesRows: false };
}

function finishFrame(walk: Walk, frame: Frame): Copied {
  walk.active.delete(frame.input);
  return {
    formula: Object.freeze({
      kind: frame.kind,
      children: Object.freeze(frame.result),
    }),
    usesRows: frame.usesRows,
  };
}

/** Copy without recursive descent or eager child allocation. */
function readFormula(walk: Walk, raw: unknown): Formula {
  let input = record(raw);
  let item = readNode(walk, input);
  const stack: Frame[] = [];
  for (;;) {
    if ("children" in item) {
      if (item.result.length < item.length) {
        input = record(field(item.children, item.result.length));
        stack.push(item);
        item = readNode(walk, input);
        continue;
      }
      input = item.input;
      item = finishFrame(walk, item);
    }
    walk.copied.set(input, item);
    const parent = stack.pop();
    if (!parent) return item.formula;
    parent.result.push(item.formula);
    parent.usesRows ||= item.usesRows;
    item = parent;
  }
}

export function formulaReader(rows: Map<string, Occurrence>) {
  const walk: Walk = { rows, copied: new WeakMap(), active: new Set() };
  return (raw: unknown) => readFormula(walk, raw);
}
