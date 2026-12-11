import { useBudget } from "../math/affine-account.js";
import type { ObjectiveInput } from "../shadow/objective-input.js";
import type { StatedSourceAuthority } from "../stated-source-authority.js";
import { jointSketchObjective } from "./joint-objective.js";
import { arrowObjective, type ArrowTerm } from "./objective.js";
import type { SketchProgram } from "./sketch-program.js";
import { ticksUp } from "../math/space.js";

export function matchesDeclaration(
  authority: StatedSourceAuthority,
  problem: ObjectiveInput,
  { graph, terms, axis }: SketchProgram,
) {
  const measurements = authority.compiled.measurement.nodes;
  useBudget(() =>
    authority.budget.charge({
      work:
        measurements.length +
        problem.edges.length * 2 +
        problem.constraints.length * 2,
    }),
  );
  const sizes = new Map(
    measurements.map(({ id, attachment }) => [id, attachment]),
  );
  if (
    !graph.variables.every((name, index) => {
      const measured = sizes.get(axis === undefined ? name.slice(2) : name);
      return measured === undefined
        ? graph.sizes[index] === 0
        : graph.sizes[index] ===
            ticksUp(measured[axis ?? (name[0] === "x" ? 0 : 1)]);
    })
  )
    return false;
  const expected =
    axis === undefined
      ? jointSketchObjective(problem, graph, { pin: 1, arrow: 1 })
      : arrowObjective(problem, graph);
  return (
    expected.length === terms.length &&
    expected.every((term, i) => sameTerm(term, terms[i]!))
  );
}

function sameTerm(a: ArrowTerm, b: ArrowTerm) {
  return (
    a.from === b.from &&
    a.to === b.to &&
    a.offset === b.offset &&
    a.weight === b.weight
  );
}
