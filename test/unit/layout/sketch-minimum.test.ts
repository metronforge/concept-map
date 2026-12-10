import {
  measuredObjectiveInput,
  openMeasuredPlacement,
} from "../../../src/layout/shadow/request.js";
import { expect, test } from "vitest";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import { expectProof } from "../../../src/layout/math/proof-context.js";
import { claimEvidenceState, verify } from "../../../src/layout/math/proof.js";
import type { CheckedClaim } from "../../../src/layout/math/proof-receipt.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { prepareSketchMinimum } from "../../../src/layout/relations/check-sketch-minimum.js";
import { jointSketchObjective } from "../../../src/layout/relations/joint-objective.js";
import { normalizeRelations } from "../../../src/layout/relations/normalize.js";
import type { RelationSystem } from "../../../src/layout/relations/types.js";
import { prepareStatedSource } from "../../../src/layout/stated-source-authority.js";
import { SourceMapSchema } from "../../../src/schema.js";

test("independently bound weighted L1 checks the actual routed coordinates and dual signs", () => {
  const source = SourceMapSchema.parse({
    format: 3,
    id: "weighted",
    title: "Weighted",
    direction: "right",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      b: { label: "B", layer: "main" },
    },
    edges: { e: { from: "a", to: "b" } },
    layout: {
      hints: ["a", "b"].map((node) => ({
        kind: "pin",
        node,
        at: [230, 128],
        strength: "preferred",
      })),
    },
    scenarios: [
      { id: "s", label: "S", steps: [{ id: "p", title: "P", text: "" }] },
    ],
  });
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const authority = prepareStatedSource(source, problem, fontTableMeasurer)!;
  const system: RelationSystem = {
    variables: ["x.$rank-origin", "x.a", "x.b", "y.a", "y.b"].map((id) => ({
      id,
      size: id.includes("$") ? 0 : id.startsWith("x") ? 60 : 36,
    })),
    anchors: [{ id: "x.rank-origin", variable: "x.$rank-origin", position: 0 }],
    relations: [
      {
        id: "conditional-gap",
        kind: "minimum",
        from: "x.a",
        to: "x.b",
        gap: 124,
      },
    ],
  };
  const graph = normalizeRelations(system);
  const terms = jointSketchObjective(problem, graph, { pin: 1, arrow: 1 });
  const initial = { nodes: {}, lanes: {}, edges: {} };
  const program = { system, graph, terms, initial };
  const bind = prepareSketchMinimum(
    authority,
    problem,
    { start: initial },
    program,
  );
  const baseline = authority.budget.snapshot().storage.live;
  const optimum = { a: [76, 110, 60, 36], b: [200, 110, 60, 36] } as const;
  const point = { a: [...optimum.a], b: [...optimum.b] } satisfies Parameters<
    typeof bind
  >[0];
  // x_b - x_a >= 124. Both pin distances total at least 124 by
  // the triangle inequality, so the total is at least 3*124*64.
  const certificate = { slopes: [-2, -1, 1, 0, 0, 0], flows: [0, 0, 3] };
  try {
    expect(bind(point, certificate)).toBe(true);
    const anotherStart = { ...initial };
    expect(
      prepareSketchMinimum(
        authority,
        problem,
        { start: anotherStart },
        program,
      )(point, certificate),
    ).toBe(false);
    for (const changed of ["width", "pin"] as const) {
      const stale = structuredClone(source);
      if (changed === "width")
        stale.nodes.b.label = "A considerably wider node";
      else {
        const hint = stale.layout!.hints[0]!;
        if (hint.kind !== "pin") throw new Error("Expected preferred pin");
        hint.at = [242, 128];
      }
      const currentProblem = buildProblem(stale, fontTableMeasurer.measure);
      const current = prepareStatedSource(
        stale,
        currentProblem,
        fontTableMeasurer,
      )!;
      try {
        const width = current.compiled.measurement.nodes.find(
          ({ id }) => id === "b",
        )!.attachment[0];
        const checked = prepareSketchMinimum(
          current,
          currentProblem,
          { start: initial },
          program,
        );
        const substituted = prepareSketchMinimum(
          current,
          problem,
          { start: initial },
          program,
        );
        expect(
          substituted({ ...point, b: [200, 110, width, 36] }, certificate),
        ).toBe(false);
        expect(
          checked({ ...point, b: [200, 110, width, 36] }, certificate),
        ).toBe(false);
      } finally {
        current.release();
      }
    }
    const preferred = problem.constraints.find((entry) => entry.kind === "pin");
    if (!preferred || preferred.kind !== "pin")
      throw new Error("Expected compiled pin");
    preferred.position = [244, 128];
    const alteredProgram = {
      ...program,
      terms: jointSketchObjective(problem, graph, { pin: 1, arrow: 1 }),
    };
    expect(
      prepareSketchMinimum(
        authority,
        problem,
        { start: initial },
        alteredProgram,
      )(point, certificate),
    ).toBe(false);
    expect(
      prepareSketchMinimum(
        authority,
        problem,
        { start: initial },
        program,
      )(point, certificate),
    ).toBe(true);
    expect(bind(point, { ...certificate, slopes: [-3, -1, 1, 0, 0, 0] })).toBe(
      false,
    );
    expect(bind(point, { ...certificate, flows: [0, 0, 2] })).toBe(false);
    expect(bind({ ...point, b: [201, 110, 60, 36] }, certificate)).toBe(false);
    expect(bind({ ...point, b: [200, 110, 61, 36] }, certificate)).toBe(false);
    expect(authority.budget.snapshot().storage.live).toBe(baseline);
    expect(measuredObjectiveInput(authority.request, problem)).toBeDefined();
    const { invocation, cancel } = createInvocation();
    const freshProblem = buildProblem(source, fontTableMeasurer.measure);
    const request = openMeasuredPlacement(
      source,
      freshProblem,
      fontTableMeasurer,
      invocation,
      "stated",
    );
    try {
      let historical: CheckedClaim | undefined;
      const cancelled = prepareSketchMinimum(
        {
          ...authority,
          ...request,
          request,
          membership(scope) {
            const witness = request.compiled.measurement.nodes.flatMap(
              ({ id }) =>
                point[id as keyof typeof point]
                  .slice(0, 2)
                  .map((coordinate) => ({
                    numerator: BigInt(coordinate * 64),
                    denominator: 1n,
                  })),
            );
            const checked = verify(
              expectProof(scope, "nonempty"),
              { scope, rule: "membership", point: witness },
              request.budget,
            );
            if (checked.kind !== "checked") throw new Error(checked.kind);
            historical = checked.claim;
            expect(claimEvidenceState(historical)?.kind).toBe("live");
            cancel();
            return historical;
          },
        },
        freshProblem,
        { start: initial },
        program,
      );
      const before = request.budget.snapshot();
      expect(cancelled(point, certificate)).toBe(false);
      const after = request.budget.snapshot();
      expect(after.closed).toBe(false);
      expect(after.settledSpent.work).toBeGreaterThan(before.settledSpent.work);
      expect(after.storage.live).toBe(before.storage.live);
      expect(claimEvidenceState(historical!)).toMatchObject({
        kind: "unavailable",
        reason: "released",
      });
      expect(measuredObjectiveInput(request, freshProblem)).toBeDefined();
      expect(cancelled(point, certificate)).toBe(false);
      expect(request.budget.snapshot().settledSpent).toEqual(
        after.settledSpent,
      );
    } finally {
      request.release();
    }
    const interrupted = prepareSketchMinimum(
      {
        ...authority,
        membership(scope, boxes) {
          const claim = authority.membership(scope, boxes);
          authority.request.owner.release();
          return claim;
        },
      },
      problem,
      { start: initial },
      program,
    );
    expect(interrupted(point, certificate)).toBe(false);
    // The budget is open here, but the objective lease has already ended.
    expect(authority.budget.snapshot()).toMatchObject({
      closed: false,
      storage: { live: 0 },
    });
    expect(measuredObjectiveInput(authority.request, problem)).toBeUndefined();
    expect(bind(point, certificate)).toBe(false);
    authority.request.owner.release();
    expect(authority.budget.snapshot().storage.live).toBe(0);
  } finally {
    authority.release();
  }
  expect(bind(point, certificate)).toBe(false);
});
