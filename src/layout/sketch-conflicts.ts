import type { LayoutProblem } from "./problem.js";
import type { UnsupportedHint } from "./types.js";
import { sketchRanks } from "./relations/sketch-ranks.js";
import { hintRelations } from "./relations/rank.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";

/** Attribute checked proposal cycles to pin and lane paths. */
function conflictPaths(
  problem: LayoutProblem,
  pins: ReadonlyMap<string, { path?: string }>,
) {
  const pairs = new Map<string, readonly string[]>();
  for (const from of pins.keys())
    for (const to of pins.keys()) pairs.set(`sketch.${from}:${to}`, [from, to]);
  const direction = problem.constraints.find(
    (hint) => hint.kind === "direction",
  );
  for (const relation of hintRelations(
    sketchRanks(problem, direction?.direction === "right" ? 0 : 1),
  ))
    pairs.set(relation.id, [relation.from, relation.to]);
  const paths = new Map(
    [...pairs].map(([id, nodes]) => [
      id,
      nodes.map((node) => pins.get(node)!.path!),
    ]),
  );
  for (const node of problem.nodes) {
    if (!node.lane) continue;
    paths.set(`lane.start.${node.id}`, [`lanes.${node.lane}`]);
    paths.set(`lane.end.${node.id}`, [`lanes.${node.lane}`]);
  }
  return paths;
}

export function sketchConflicts(problem: LayoutProblem) {
  const pins = new Map(
    problem.constraints.flatMap((hint) =>
      hint.kind === "pin" && hint.strength === "preferred" && hint.path
        ? [[hint.node, hint] as const]
        : [],
    ),
  );
  const paths = conflictPaths(problem, pins);
  const hints: UnsupportedHint[] = [];
  const seen = new Set<string>();
  const record: RecordSketchConflict = (relation, cycle) => {
    const conflicts = cycle.flatMap((id) => paths.get(id) ?? [id]);
    for (const node of [relation.from, relation.to]) {
      const pin = pins.get(node);
      if (!pin) continue;
      const hint: UnsupportedHint = {
        kind: "pin",
        node,
        at: [...pin.position],
        strength: pin.strength,
        origin: "stated",
        path: pin.path!,
        reason: "unsupported",
        message: "the preferred pin conflicts with this sketch proposal",
        conflicts,
      };
      const key = JSON.stringify(hint);
      if (seen.has(key)) continue;
      seen.add(key);
      hints.push(hint);
    }
  };
  return { hints, record };
}
