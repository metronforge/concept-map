/**
 * Whether the source alone, without any engine row, leaves no placement
 * (ADR 0034): the required hints and the declared lane order become rows of
 * the placement state on each axis, and a contradiction comes back as the
 * source paths of rows that contradict each other with none to spare. This
 * is the explanation of a refusal; it runs only when placement failed.
 */
import type { SourceMap } from "../schema.js";
import { statedHints } from "./hints.js";
import { exactTicks } from "./math/space.js";
import {
  createPlacementState,
  insertGroup,
  type Explanation,
  type PlacementRow,
  type PlacementState,
  type RowGroup,
} from "./math/placement-state.js";
import { solve } from "./math/placement-solve.js";
import { minimalExplanation } from "./math/placement-explanation.js";
import { placementGroups } from "./placement-rows.js";
import type { LayoutProblem } from "./problem.js";

type Sizes = ReadonlyMap<string, readonly [number, number]>;

/** Members of an earlier lane end before members of a later lane begin. */
function laneGroups(map: SourceMap, sizes: Sizes): RowGroup[] {
  const rank = map.direction === "right" ? 0 : 1;
  const lanes = Object.keys(map.lanes).flatMap((lane) => {
    const nodes = Object.entries(map.nodes)
      .filter(([, node]) => node.lane === lane)
      .map(([id]) => id);
    return nodes.length ? [{ lane, nodes }] : [];
  });
  return lanes.flatMap((later, j) =>
    lanes.slice(0, j).map((earlier) => ({
      id: `lanes.${earlier.lane}|lanes.${later.lane}`,
      strength: "required" as const,
      rows: earlier.nodes.flatMap((from) =>
        later.nodes.map((to): PlacementRow => ({
          id: `lanes.${earlier.lane}|lanes.${later.lane}#${from}:${to}`,
          relation: "ge",
          terms: [
            [to, 1n],
            [from, -1n],
          ],
          bound: exactTicks(sizes.get(from)![rank]) ?? 0n,
        })),
      ),
    })),
  );
}

const paths = (explanation: Explanation) => [
  ...new Set(explanation.flatMap(({ row }) => row.split("#")[0]!.split("|"))),
];

function contradiction(
  coordinates: readonly string[],
  groups: readonly RowGroup[],
): string[] | undefined {
  let state: PlacementState = createPlacementState(coordinates);
  const rows = groups.flatMap(({ rows }) => rows);
  for (const group of groups) {
    const step = insertGroup(state, group);
    if (step.kind === "contradiction")
      return paths(minimalExplanation(coordinates, rows, step.explanation));
    state = step.state;
  }
  const solution = solve(state);
  return solution.kind === "contradiction"
    ? paths(minimalExplanation(coordinates, rows, solution.explanation))
    : undefined;
}

/** Source paths of required hints and lanes that contradict each other, or
 * undefined when the source alone can be placed. Preferred hints named in
 * `preferred` count as required, to explain a refused preference. */
export function explainSourceExclusion(
  map: SourceMap,
  problem: LayoutProblem,
  preferred: readonly string[] = [],
): readonly string[] | undefined {
  const sizes: Sizes = new Map(
    problem.nodes.map(({ id, width, height }) => [id, [width, height]]),
  );
  const required = statedHints(map).filter(
    ({ strength, path }) => strength === "required" || preferred.includes(path),
  );
  const groups = placementGroups(map, required, sizes);
  const rank = map.direction === "right" ? "x" : "y";
  const coordinates = problem.nodes.map(({ id }) => id);
  for (const axis of ["x", "y"] as const) {
    const found = contradiction(coordinates, [
      ...groups[axis],
      ...(axis === rank ? laneGroups(map, sizes) : []),
    ]);
    if (found) return found;
  }
  return undefined;
}
