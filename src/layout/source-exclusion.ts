/**
 * Whether the source alone, without any engine row, leaves no placement
 * (ADR 0034): the required hints, pins, same-rank groups and the declared
 * lane order go through the same row compiler as placement, without engine
 * rows, and a contradiction comes back as the source paths of rows that
 * contradict each other with none to spare. This is the explanation of a
 * refusal; it runs only when placement failed.
 */
import type { SourceMap } from "../schema.js";
import { statedHints } from "./hints.js";
import { axisGap } from "./relation-spacing.js";
import { isStatedRelation, type LayoutProblem } from "./problem.js";
import type { StatedHint } from "./types.js";
import { mixedInput } from "./math/mixed-input.js";
import { explainInState } from "./math/state-place.js";
import { axisModel } from "./relations/stated-model.js";
import { statedRows, type Axis } from "./relations/stated-rows.js";
import { supportOf } from "./relations/stated-support.js";
import type { Box, StatedInput } from "./relations/stated-types.js";

type Chosen = (hint: StatedHint) => boolean;

function sourceInput(
  map: SourceMap,
  problem: LayoutProblem,
  hints: readonly StatedHint[],
): StatedInput {
  return {
    boxes: Object.fromEntries(
      problem.nodes.map(({ id, width, height }) => [
        id,
        [0, 0, width, height] as Box,
      ]),
    ),
    direction: map.direction ?? "down",
    lanes: Object.keys(map.lanes).map((id) => ({
      id,
      nodes: problem.nodes.filter((n) => n.lane === id).map((n) => n.id),
      lead: 0,
      trail: 0,
    })),
    pins: hints.flatMap((h) =>
      h.kind === "pin" ? [{ node: h.node, at: h.at, path: h.path }] : [],
    ),
    sameRank: hints.flatMap((h) =>
      h.kind === "sameRank"
        ? [{ nodes: h.nodes, path: h.path, strength: "required" as const }]
        : [],
    ),
    rankGap: axisGap(map, map.direction === "right" ? "x" : "y"),
    crossGap: axisGap(map, map.direction === "right" ? "y" : "x"),
  };
}

/** A lane row names both lanes it orders: `lane:<a>:<u>:<b>:<v>`. */
function sourcePaths(id: string, path: string): string[] {
  if (!id.startsWith("lane:")) return [path];
  const [, first, , second] = id.split(":");
  return [`lanes.${first}`, `lanes.${second}`];
}

function axisExclusion(
  input: StatedInput,
  hints: readonly StatedHint[],
  map: SourceMap,
  axis: Axis,
): string[] | undefined {
  const sizes = new Map(
    Object.entries(input.boxes).map(([id, b]) => [id, [b[2], b[3]] as const]),
  );
  const authored = hints
    .filter(isStatedRelation)
    .flatMap((hint) =>
      statedRows({ ...hint, strength: "required" }, sizes, (a) =>
        axisGap(map, a),
      ),
    );
  const model = axisModel({
    input,
    boxes: input.boxes,
    axis,
    authored,
    released: new Set(Object.keys(input.boxes)),
    deferred: new Set(),
    engine: false,
  });
  // An off-grid pin is a grid question, not a contradiction of the rows.
  if (typeof model === "string") return undefined;
  const { graph, rows } = mixedInput(model.system, model.rows);
  const proof = explainInState(graph, rows);
  if (!proof) return undefined;
  return [
    ...new Set(
      supportOf(model, proof).flatMap(({ id, path }) => sourcePaths(id, path)),
    ),
  ];
}

/** Source paths of required hints and lanes that contradict each other, or
 * undefined when the source alone can be placed. Preferred hints named in
 * `preferred` count as required, to explain a refused preference. */
export function explainSourceExclusion(
  map: SourceMap,
  problem: LayoutProblem,
  preferred: readonly string[] = [],
): readonly string[] | undefined {
  const chosen: Chosen = ({ strength, path }) =>
    strength === "required" || preferred.includes(path);
  const hints = statedHints(map).filter(chosen);
  const input = sourceInput(map, problem, hints);
  for (const axis of ["x", "y"] as const) {
    const found = axisExclusion(input, hints, map, axis);
    if (found) return found;
  }
  return undefined;
}
