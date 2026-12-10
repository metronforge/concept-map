import { expect, test } from "vitest";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { correspondsRequired } from "../../../src/layout/difference/correspondence.js";
import { appliesToProblem } from "../../../src/layout/difference/correspondence-application.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import {
  fontTableMeasurer,
  measureLabel,
} from "../../../src/layout/measure.js";
import { openMeasuredPlacement } from "../../../src/layout/shadow/request.js";
import { exactSource } from "./exact-source-fixture.js";

test("required edge intent is bound to the measured request, outside its coordinate ledger", () => {
  const source = exactSource(false);
  source.edges.link = { from: "a", to: "z" };
  source.layout!.hints.push(
    { kind: "free", edge: "link", strength: "required" },
    {
      kind: "side",
      edge: "link",
      end: "from",
      side: "right",
      strength: "required",
    },
  );
  const problem = buildProblem(source, measureLabel);
  const authority = openMeasuredPlacement(
    source,
    problem,
    fontTableMeasurer,
    createInvocation().invocation,
    "stated",
  );
  try {
    const { compiled, budget } = authority;
    source.edges.link!.to = "m";
    expect(correspondsRequired(compiled, budget)).toBe(true);
    expect(compiled.model.ledger.groups.map(({ id }) => id)).toEqual([
      "layout.hints[0]",
      "layout.hints[1]",
      "layout.hints[2]",
    ]);
    expect(compiled.applications).toEqual([
      {
        kind: "free",
        path: "layout.hints[3]",
        edge: "link",
        from: "a",
        to: "z",
      },
      {
        kind: "side",
        path: "layout.hints[4]",
        edge: "link",
        from: "a",
        to: "z",
        end: "from",
        side: "right",
      },
    ]);
    expect(compiled.applications.every(Object.isFrozen)).toBe(true);
    expect(appliesToProblem(compiled, problem, budget)).toBe(true);
    expect(
      appliesToProblem(
        compiled,
        {
          ...problem,
          constraints: problem.constraints.filter(
            ({ kind }) => kind !== "side",
          ),
        },
        budget,
      ),
    ).toBe(false);
    expect(
      appliesToProblem(
        compiled,
        {
          ...problem,
          edges: problem.edges.map((edge) => ({ ...edge, to: "m" })),
        },
        budget,
      ),
    ).toBe(false);
  } finally {
    authority.release();
  }
});
