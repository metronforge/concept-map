/**
 * Maps with same-rank groups or required pins, and no stated relations, go
 * through the placement state like every other map (ADR 0034), but keep the
 * error kinds they always had: a source contradiction is a same-rank
 * contradiction, an unroutable placement a same-rank routing failure, and
 * any other refusal a rejected engine result.
 */
import {
  ResultRejectedError,
  SameRankContradictionError,
  SameRankRoutingError,
  type SameRankHint,
} from "./errors.js";
import type { LayoutProblem } from "./problem.js";
import type { SourceMap } from "../schema.js";
import { explainSourceExclusion } from "./source-exclusion.js";
import { isStatedRelationsError } from "./stated-errors.js";

function groupHints(problem: LayoutProblem, paths: readonly string[]) {
  return problem.constraints.flatMap((c): SameRankHint[] =>
    c.kind === "sameRank" && c.path !== undefined && paths.includes(c.path)
      ? [{ ...c, nodes: [...c.nodes] }]
      : [],
  );
}

export function asRankError(
  error: unknown,
  map: SourceMap,
  problem: LayoutProblem,
  placer: string,
): unknown {
  if (!isStatedRelationsError(error)) return error;
  const { status, paths, arrows } = error.data;
  if (status === "contradiction") {
    // Name the source rows that contradict each other, as every refusal does.
    const conflicts = explainSourceExclusion(map, problem) ?? paths;
    return new SameRankContradictionError({
      status: "contradictory",
      hints: groupHints(problem, conflicts),
      conflicts: [...conflicts],
      message: `Conflicting same-rank relations: ${conflicts.join(", ")}`,
    });
  }
  if (status === "routing") {
    const context = paths.length
      ? `Cannot route hints ${paths.join(", ")}; `
      : "";
    return new SameRankRoutingError({
      status: "routing-failed",
      hints: groupHints(problem, paths),
      conflicts: [...(arrows ?? [])],
      message: `${context}no routable placement found from the engine drawing: arrows ${(arrows ?? []).join(", ")}`,
    });
  }
  return new ResultRejectedError({
    placer,
    constraint: problem.groups.length ? "lanes" : "sameRank",
    message: `The proposed drawing left no checked same-rank placement: ${error.data.message}`,
  });
}
