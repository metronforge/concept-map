import assert from "node:assert/strict";
import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import {
  corresponds,
  correspondsRequired,
} from "../../../src/layout/difference/correspondence.js";
import { createBudget } from "../../../src/layout/math/budget.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import {
  fontTableMeasurer,
  measureLabel,
} from "../../../src/layout/measure.js";
import { compileMeasuredSource } from "../../../src/layout/shadow/compile.js";
import { unsupportedPaths } from "../../../src/layout/shadow/rows.js";
import { freezeMeasurement } from "../../../src/layout/shadow/snapshot.js";
import { storage } from "../../../src/layout/shadow/work.js";
import { SourceMapSchema } from "../../../src/schema.js";
import { exactSource } from "./exact-source-fixture.js";

function fixture(direction: "down" | "right") {
  const label = (id: string) => ({ label: id, layer: "main" });
  const source = SourceMapSchema.parse({
    ...exactSource(false),
    direction,
    layout: { hints: [] },
    lanes: {
      first: label("1"),
      gap1: label("2"),
      gap2: label("3"),
      last: label("4"),
      trailing: label("5"),
    },
  });
  source.nodes.a!.lane = "first";
  source.nodes.m!.lane = "last";
  source.nodes.z!.lane = "last";
  return source;
}

test.each(["down", "right"] as const)(
  "declared lane rows on %s retain frozen memberships and complete pair bounds",
  (direction) => {
    const source = fixture(direction);
    const budget = createBudget(
      {
        maxBits: 128,
        maxDimension: 24,
        storage: 12000,
        counters: { work: 45000, allocatedSlots: 32000 },
      },
      createInvocation().invocation,
    );
    const owner = storage(budget);
    try {
      const problem = buildProblem(source, measureLabel);
      const measured = freezeMeasurement(
        source,
        problem,
        fontTableMeasurer,
        "declared",
        undefined,
        owner,
      );
      source.nodes.a!.lane = "last";
      delete source.lanes.gap1;
      const compiled = compileMeasuredSource(measured, owner);
      expect(correspondsRequired(compiled, budget)).toBe(true);
      expect(corresponds(compiled, budget)).toBe(false);
      expect(unsupportedPaths(source)).toContain("lanes");
      const [lane] = compiled.model.ledger.groups;
      assert.equal(lane?.formula.kind, "and");
      expect(lane.formula.children).toHaveLength(2);
      const axis = direction === "right" ? 0 : 1;
      // Node a's frozen attachment plus two 32-unit intervening lanes.
      const extent =
        axis === 0 ? problem.nodes[0]!.width : problem.nodes[0]!.height;
      const bound = BigInt(-(extent + 64) * 64);
      for (const [i, child] of lane.formula.children.entries()) {
        assert.equal(child.kind, "atom");
        const { row } = child.occurrence;
        expect(row.relation).toBe("le");
        expect(row.bound).toEqual({ numerator: bound, denominator: 1n });
        expect(row.coefficients.map(({ numerator }) => numerator)).toEqual(
          Array.from({ length: 6 }, (_, j) =>
            j === axis ? 1n : j === 2 * (i + 1) + axis ? -1n : 0n,
          ),
        );
      }
    } finally {
      owner.release();
    }
  },
);
