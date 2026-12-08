import { expect, test } from "vitest";
import {
  createModel,
  requireModel,
} from "../../../../src/layout/math/ledger.js";
import { coordinateSpace } from "../../../../src/layout/math/values.js";
import { atom, inModel, r, row } from "./denotation.js";

const space = coordinateSpace({
  id: "X",
  frame: "origin",
  coordinates: [{ id: "x", unit: "u" }],
});
const modelInput = { space, revisionLabel: "r", measurement: "m" };
const group = (formula: unknown, id = "g") => ({ id, formula });

test("active groups conjoin while disjunctive rows stay alternatives", () => {
  const model = createModel({
    ...modelInput,
    occurrences: [row("a", 0n), row("b", 2n), row("c", 1n, "le")],
    groups: [
      group({ kind: "or", children: [atom("a"), atom("b")] }),
      group(atom("c"), "limit"),
    ],
  });
  expect([-1n, 0n, 1n, 2n].map((x) => inModel(model, [r(x)]))).toEqual([
    false,
    true,
    false,
    false,
  ]);
  expect(model.ledger.groups[0].formula.kind).toBe("or");
});

test("empty Boolean connectives and contradictory models construct in Q^0", () => {
  const zero = coordinateSpace({ id: "0", frame: "0", coordinates: [] });
  const base = { ...modelInput, space: zero, occurrences: [] };
  expect(inModel(createModel({ ...base, groups: [] }), [])).toBe(true);
  for (const [kind, accepts] of [
    ["and", true],
    ["or", false],
  ] as const) {
    const model = createModel({
      ...base,
      groups: [group({ kind, children: [] })],
    });
    expect(inModel(model, [])).toBe(accepts);
  }
  const contradiction = {
    id: "empty",
    origin: "source",
    row: { coefficients: [], relation: "eq", bound: r(1n) },
  };
  const model = createModel({
    ...base,
    occurrences: [contradiction],
    groups: [group(atom("empty"))],
  });
  expect(inModel(model, [])).toBe(false);
});

test("same contents retain distinct occurrence names, origins and model bindings", () => {
  const input = {
    ...modelInput,
    occurrences: [row("a", 1n), row("b", 1n)],
    groups: [group({ kind: "and", children: [atom("a"), atom("b")] })],
  };
  const first = createModel(input);
  const second = createModel(input);
  const [a, b] = first.ledger.occurrences;
  expect([a.id, b.id, a.origin, b.origin]).toEqual([
    "a",
    "b",
    "source:a",
    "source:b",
  ]);
  expect(a.row).toEqual(b.row);
  expect(a.namespace).toBe(b.namespace);
  expect(a.namespace).not.toBe(second.ledger.occurrences[0].namespace);
  expect(inModel(first, [r(1n)])).toBe(true);
  expect(() =>
    createModel({
      ...input,
      groups: [group({ kind: "atom", occurrence: a })],
    }),
  ).toThrow(/identifier/);
});

test.each([
  ["missing row", [row("a", 1n)], [group(atom("b"))], /Missing/],
  ["unused row", [row("a", 1n)], [group({ kind: "true" })], /Surplus/],
  [
    "duplicate row",
    [row("a", 1n), row("a", 2n)],
    [group(atom("a"))],
    /Duplicate occurrence/,
  ],
  [
    "duplicate group",
    [],
    [group({ kind: "true" }), group({ kind: "false" })],
    /Duplicate group/,
  ],
  [
    "reused name",
    [row("a", 1n)],
    [group({ kind: "or", children: [atom("a"), atom("a")] })],
    /repeated occurrence/,
  ],
  ["malformed node", [], [group({ kind: "not" })], /Invalid formula/],
])("rejects %s", (_label, occurrences, groups, error) => {
  expect(() => createModel({ ...modelInput, occurrences, groups })).toThrow(
    error,
  );
});

test("copies nested inputs without allowing mutation to change the denotation", () => {
  const sourceRow = row("a", 1n);
  const leaf = atom("a");
  const tree = { kind: "and", children: [leaf] };
  const groups = [group(tree)];
  const model = createModel({
    ...modelInput,
    occurrences: [sourceRow],
    groups,
  });
  sourceRow.row.bound.numerator = 2n;
  leaf.occurrence = "another";
  tree.children.length = 0;
  groups.length = 0;
  expect(inModel(model, [r(1n)])).toBe(true);
  expect(inModel(model, [r(2n)])).toBe(false);
  const formula = model.ledger.groups[0].formula;
  expect(formula.kind).toBe("and");
  if (formula.kind !== "and") throw new Error("Expected AND");
  expect(Object.isFrozen(formula.children)).toBe(true);
  expect(Object.isFrozen(formula.children[0])).toBe(true);
});

test("rejects cycles and sparse children without recursion or eager allocation", () => {
  const cyclic: { kind: string; children: unknown[] } = {
    kind: "and",
    children: [],
  };
  cyclic.children.push(cyclic);
  const make = (tree: unknown) =>
    createModel({ ...modelInput, occurrences: [], groups: [group(tree)] });
  expect(() => make(cyclic)).toThrow(/Cyclic formula/);
  expect(() => make({ kind: "or", children: Array(2 ** 31) })).toThrow(
    /data property/,
  );
  let tree: unknown = { kind: "true" };
  for (let level = 0; level < 12_000; level++)
    tree = { kind: "and", children: [tree] };
  expect(make(tree).ledger.groups[0].formula.kind).toBe("and");
});

test("shares row-free subtrees without exponential expansion", () => {
  let tree: unknown = { kind: "true" };
  for (let level = 0; level < 50; level++)
    tree = { kind: "or", children: [tree, tree] };
  const model = createModel({
    ...modelInput,
    occurrences: [],
    groups: [group(tree)],
  });
  const formula = model.ledger.groups[0].formula;
  if (formula.kind !== "or") throw new Error("Expected OR");
  expect(formula.children[0]).toBe(formula.children[1]);

  const sharedAtom = atom("a");
  expect(() =>
    createModel({
      ...modelInput,
      occurrences: [row("a", 1n)],
      groups: [group({ kind: "or", children: [sharedAtom, sharedAtom] })],
    }),
  ).toThrow(/Repeated formula occurrence/);
});

test("rejects an accessor without invoking it", () => {
  let calls = 0;
  const stranger = {
    get kind() {
      calls++;
      return "true";
    },
  };
  expect(() =>
    createModel({
      ...modelInput,
      occurrences: [],
      groups: [group(stranger)],
    }),
  ).toThrow(/data property/);
  expect(calls).toBe(0);
});

test("logical structure and signed rational rows agree with an integer stencil", () => {
  const model = createModel({
    ...modelInput,
    occurrences: [
      {
        id: "a",
        origin: "a",
        row: { coefficients: [r(-3n, 2n)], relation: "le", bound: r(-1n, 2n) },
      },
      row("b", -1n),
      row("limit", 1n, "le"),
    ],
    groups: [
      group({ kind: "or", children: [atom("a"), atom("b")] }),
      group(atom("limit"), "limit"),
    ],
  });
  // For x=k/6: (-3/2)x <= -1/2 iff k>=2; the second branch is k=-6.
  for (let k = -18n; k <= 18n; k++) {
    expect(inModel(model, [r(k, 6n)])).toBe((k >= 2n || k === -6n) && k <= 6n);
  }
});

test("rejects malformed array-length descriptors at every ledger boundary", () => {
  const withLength = (length: number) =>
    new Proxy([], {
      getOwnPropertyDescriptor(target, key) {
        const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
        return key === "length" ? { ...descriptor, value: length } : descriptor;
      },
    });
  const base = { ...modelInput, occurrences: [], groups: [] };
  expect(() => createModel({ ...base, groups: withLength(-1) })).toThrow(
    /Invalid array length/,
  );
  expect(() =>
    createModel({ ...base, occurrences: withLength(Number.NaN) }),
  ).toThrow(/Invalid array length/);
  expect(() =>
    createModel({
      ...base,
      groups: [group({ kind: "or", children: withLength(2 ** 32) })],
    }),
  ).toThrow(/Invalid array length/);
});

test("copies a formula using the captured length data rather than its get trap", () => {
  const children = new Proxy([atom("a")], {
    get(target, key, receiver) {
      return key === "length" ? 0 : Reflect.get(target, key, receiver);
    },
  });
  const model = createModel({
    ...modelInput,
    occurrences: [row("a", 1n)],
    groups: [group({ kind: "and", children })],
  });
  expect(inModel(model, [r(1n)])).toBe(true);
  expect(inModel(model, [r(0n)])).toBe(false);
});

test("the same descriptive revision label can appear on incompatible models and measurements", () => {
  const make = (bound: bigint, measurement: string) =>
    createModel({
      ...modelInput,
      measurement,
      occurrences: [row("a", bound)],
      groups: [group(atom("a"))],
    });
  const first = make(1n, "m");
  const changedRow = make(2n, "m");
  const changedMeasurement = make(1n, "m-next");
  expect(first.revisionLabel).toBe(changedRow.revisionLabel);
  expect(first.revisionLabel).toBe(changedMeasurement.revisionLabel);
  expect(inModel(first, [r(1n)])).toBe(true);
  expect(inModel(changedRow, [r(1n)])).toBe(false);
  expect(changedMeasurement.measurement).not.toBe(first.measurement);
  expect(requireModel(changedMeasurement)).not.toBe(requireModel(first));
  expect(() => requireModel({ ...first })).toThrow(/Unvalidated model/);
});

test("equivalent constraints do not make occurrence provenance interchangeable", () => {
  const make = (origin: string) =>
    createModel({
      ...modelInput,
      occurrences: [{ ...row("same", 1n), origin }],
      groups: [group(atom("same"))],
    });
  const fromA = make("source:a");
  const fromB = make("source:b");
  expect(fromA.ledger.occurrences[0].row).toEqual(
    fromB.ledger.occurrences[0].row,
  );
  expect(fromA.ledger.occurrences[0].origin).not.toBe(
    fromB.ledger.occurrences[0].origin,
  );
  expect(fromA.ledger.occurrences[0].namespace).not.toBe(
    fromB.ledger.occurrences[0].namespace,
  );
  expect(requireModel(fromA)).not.toBe(requireModel(fromB));
});
