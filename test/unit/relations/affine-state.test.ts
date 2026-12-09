import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  emptyState,
  equalityRows,
  fixedByEqualities,
  insertRow,
} from "../../../src/layout/relations/affine-state.js";
import type {
  AffineState,
  Combination,
  EqualityRow,
} from "../../../src/layout/relations/affine-state.js";
import { solveLinearEqualities } from "../../../src/layout/relations/linear.js";
import { exactOperations } from "../../../src/layout/relations/rational-operations.js";
import { ratio } from "../../../src/layout/relations/rational.js";

// Independent arithmetic: numerator/denominator pairs, no shared helpers.
type Q = [bigint, bigint];
const q = (r: { numerator: bigint; denominator: bigint }): Q => [
  r.numerator,
  r.denominator,
];
const sum = (values: Q[]): Q =>
  values.reduce(([a, b], [c, d]) => [a * d + c * b, b * d], [0n, 1n]);
const isZero = ([n]: Q) => n === 0n;
const times = ([a, b]: Q, k: bigint): Q => [a * k, b];
const mul = ([a, b]: Q, [c, d]: Q): Q => [a * c, b * d];

const rowValue = (row: bigint[], point: Q[]) =>
  sum(row.map((a, i) => times(point[i], a)));

interface System {
  size: number;
  rows: { cells: bigint[]; constant: bigint }[];
}

const systems = fc.integer({ min: 1, max: 5 }).chain((size) =>
  fc.record({
    size: fc.constant(size),
    rows: fc.array(
      fc.record({
        cells: fc.array(fc.bigInt({ min: -3n, max: 3n }), {
          minLength: size,
          maxLength: size,
        }),
        constant: fc.bigInt({ min: -5n, max: 5n }),
      }),
      { maxLength: 7 },
    ),
  }),
);

const asRow = (
  { cells, constant }: System["rows"][number],
  id: number,
): EqualityRow => ({
  id,
  cells: cells.map((c) => ratio(c)),
  constant: ratio(constant),
});

/** Insert every row; stop at the first contradiction. */
function run(system: System) {
  let state: AffineState = emptyState(system.size);
  for (const [id, source] of system.rows.entries()) {
    const step = insertRow(state, asRow(source, id));
    if (step.kind === "contradictory") return { id, step, state };
    state = step.state;
  }
  return { state };
}

/** Σ weight·a_i over the combination equals the given row and constant. */
function reproduces(
  system: System,
  combination: Combination,
  row: System["rows"][number],
) {
  const cells = row.cells.map((_, column) =>
    sum(
      combination.map(({ row: id, weight }) =>
        times(q(weight), system.rows[id].cells[column]),
      ),
    ),
  );
  const constant = sum(
    combination.map(({ row: id, weight }) =>
      times(q(weight), system.rows[id].constant),
    ),
  );
  return {
    cells: cells.every((value, i) => isZero(sum([value, [-row.cells[i], 1n]]))),
    constant: isZero(sum([constant, [-row.constant, 1n]])),
  };
}

describe("exact affine state of equality rows", () => {
  it("agrees with Gaussian elimination and carries checkable certificates", () => {
    fc.assert(
      fc.property(systems, (system) => {
        const variables = Array.from(
          { length: system.size },
          (_, i) => `v${i}`,
        );
        const reference = solveLinearEqualities(
          variables,
          system.rows.map(({ cells, constant }) => ({
            kind: "linear" as const,
            terms: cells.map((coefficient, i) => ({
              variable: variables[i],
              coefficient,
            })),
            constant,
          })),
        );
        const result = run(system);
        if ("step" in result) {
          expect(reference.status).toBe("contradictory");
          const { step, id } = result;
          // The rejected row's left side is the combination, its right side is not.
          const check = reproduces(system, step.combination, system.rows[id]);
          expect(check.cells).toBe(true);
          expect(check.constant).toBe(false);
          // The combination uses only rows accepted before the rejected one.
          for (const { row } of step.combination) expect(row).toBeLessThan(id);
          return;
        }
        expect(reference.status).not.toBe("contradictory");
        const { state } = result;
        const point = state.point.map(q);
        for (const row of system.rows)
          expect(
            isZero(sum([rowValue(row.cells, point), [-row.constant, 1n]])),
          ).toBe(true);
        for (const direction of state.kernel)
          for (const row of system.rows)
            expect(isZero(rowValue(row.cells, direction.map(q)))).toBe(true);
        const nullity =
          reference.status === "determined" ? 0 : reference.basis.length;
        expect(state.kernel.length).toBe(nullity);
        expect(state.rows.length).toBe(system.size - nullity);
      }),
      { numRuns: 400, seed: 2612 },
    );
  });

  it("names the accepted rows that reproduce a redundant row", () => {
    fc.assert(
      fc.property(systems, (system) => {
        let state = emptyState(system.size);
        for (const [id, source] of system.rows.entries()) {
          const step = insertRow(state, asRow(source, id));
          if (step.kind === "contradictory") return;
          if (step.kind === "redundant") {
            const check = reproduces(system, step.combination, source);
            expect(check.cells && check.constant).toBe(true);
          }
          state = step.state;
        }
      }),
      { numRuns: 400, seed: 7 },
    );
  });

  it("keeps a dual vector for every accepted row", () => {
    fc.assert(
      fc.property(systems, (system) => {
        const { state } = run(system);
        state.rows.forEach((row, i) =>
          state.rows.forEach((other, k) => {
            const value = sum(
              other.cells.map((a, c) => mul(q(a), q(state.duals[i][c]))),
            );
            expect(isZero(sum([value, i === k ? [-1n, 1n] : [0n, 1n]]))).toBe(
              true,
            );
          }),
        );
      }),
      { numRuns: 200, seed: 11 },
    );
  });

  it("finds the coordinates the equalities fix, with their certificates", () => {
    fc.assert(
      fc.property(systems, (system) => {
        const variables = Array.from(
          { length: system.size },
          (_, i) => `v${i}`,
        );
        const relations = system.rows.map(({ cells, constant }) => ({
          kind: "linear" as const,
          terms: cells.map((coefficient, i) => ({
            variable: variables[i],
            coefficient,
          })),
          constant,
        }));
        const reference = solveLinearEqualities(variables, relations);
        if (reference.status === "contradictory") return;
        let state = emptyState(system.size);
        for (const row of equalityRows(variables, relations)) {
          const step = insertRow(state, row);
          if (step.kind === "contradictory") throw new Error("unexpected");
          state = step.state;
        }
        for (let c = 0; c < system.size; c++) {
          const fixed = fixedByEqualities(state, c);
          const expected =
            reference.status === "determined" ||
            reference.basis.every((v) => v[c].numerator === 0n);
          expect(fixed !== null).toBe(expected);
          if (!fixed) continue;
          const value =
            reference.status === "determined"
              ? reference.values[c]
              : reference.particular[c];
          expect(isZero(sum([q(fixed.value), times(q(value), -1n)]))).toBe(
            true,
          );
          // Σ w·a_i = e_c and Σ w·β_i = value.
          const unit = system.rows[0]?.cells.map((_, i) => (i === c ? 1n : 0n));
          const check = reproduces(system, fixed.combination, {
            cells: unit ?? [],
            constant: 0n,
          });
          if (unit) expect(check.cells).toBe(true);
          const constant = sum(
            fixed.combination.map(({ row, weight }) =>
              times(q(weight), system.rows[row].constant),
            ),
          );
          expect(isZero(sum([constant, times(q(fixed.value), -1n)]))).toBe(
            true,
          );
        }
      }),
      { numRuns: 400, seed: 5 },
    );
  });

  it("never changes a state it inserts into", () => {
    const before = emptyState(2);
    const snapshot = JSON.stringify(before, (_, v: unknown) =>
      typeof v === "bigint" ? v.toString() : v,
    );
    insertRow(before, asRow({ cells: [1n, -1n], constant: 3n }, 0));
    expect(
      JSON.stringify(before, (_, v: unknown) =>
        typeof v === "bigint" ? v.toString() : v,
      ),
    ).toBe(snapshot);
  });

  it("refuses a row of the wrong width", () => {
    expect(() =>
      insertRow(emptyState(2), asRow({ cells: [1n], constant: 0n }, 0)),
    ).toThrow(RangeError);
  });
});

it("omitting an unused redundancy proof preserves default and contradiction proofs", () => {
  const system = {
    size: 2,
    rows: [
      { cells: [2n, 0n], constant: 3n },
      { cells: [0n, 3n], constant: -1n },
      { cells: [1n, -1n], constant: 2n },
    ],
  };
  const first = run({ ...system, rows: system.rows.slice(0, 2) });
  const before = first.state;
  const equal = {
    id: 2,
    cells: [ratio(1n), ratio(-1n)],
    constant: ratio(11n, 6n),
  };
  const exact = insertRow(before, equal);
  expect(exact).toEqual({
    kind: "redundant",
    state: before,
    combination: [
      { row: 0, weight: ratio(1n, 2n) },
      { row: 1, weight: ratio(-1n, 3n) },
    ],
  });
  const lean = insertRow(
    before,
    equal,
    exactOperations,
    "omit-redundancy-proof",
  );
  expect(lean).toEqual({ kind: "redundant", state: before });
  if (lean.kind !== "redundant") throw Error("expected redundant");
  expect(lean.state).toBe(before);
  const invalid = asRow(system.rows[2]!, 2);
  const conflict = insertRow(
    before,
    invalid,
    exactOperations,
    "omit-redundancy-proof",
  );
  expect(conflict).toEqual(insertRow(before, invalid));
  if (conflict.kind !== "contradictory") throw Error("expected contradictory");
  expect(conflict.residual).toEqual(ratio(1n, 6n));
  expect(reproduces(system, conflict.combination, system.rows[2]!)).toEqual({
    cells: true,
    constant: false,
  });
});
