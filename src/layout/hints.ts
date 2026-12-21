import type { SourceMap, ResolvedMap } from "../schema.js";
import type { Constraint, LayoutProblem } from "./problem.js";
import { isStatedRelation } from "./problem.js";
import type { LayoutOptions, StatedHint, UnsupportedHint } from "./types.js";
import type { CrossingRefusal } from "./same-rank-outcome.js";

export const hintPaths = Symbol();
type HintSource = SourceMap & { [hintPaths]?: readonly string[] };

export function statedHints(map: HintSource | ResolvedMap) {
  return (map.layout?.hints ?? []).map((hint, i) => ({
    ...hint,
    origin: "stated" as const,
    path: (map as HintSource)[hintPaths]?.[i] ?? `layout.hints[${i}]`,
  }));
}

/** Name source hints in capability refusals without losing their references. */
export function constraintName(constraint: Constraint | StatedHint): string {
  if (!constraint.path) return constraint.kind;
  const ids =
    constraint.kind === "side"
      ? `${constraint.edge}, ${constraint.end}, ${constraint.side}`
      : constraint.kind === "pin"
        ? constraint.node
        : constraint.kind === "relation"
          ? `${constraint.node} ${constraint.side} of ${constraint.of}`
          : constraint.kind === "between"
            ? `${constraint.node} between ${constraint.of.join(", ")}`
            : "edge" in constraint
              ? constraint.edge
              : "nodes" in constraint
                ? constraint.nodes.join(", ")
                : "";
  return `${constraint.path}: ${constraint.kind} (${ids})`;
}

export function reportUnsupportedHints(
  constraints: readonly Constraint[],
  notify: LayoutOptions["onUnsupportedHints"],
  dropped: readonly (UnsupportedHint & CrossingRefusal)[] = [],
): void {
  const hints = constraints.flatMap((c): UnsupportedHint[] => {
    if (c.origin !== "stated" || c.path === undefined) return [];
    const origin = {
      origin: "stated" as const,
      path: c.path,
      reason: "unsupported" as const,
    };
    if (c.kind === "sameRank")
      return [{ ...c, ...origin, nodes: [...c.nodes] }];
    if (c.kind === "pin")
      return [
        {
          kind: "pin",
          node: c.node,
          at: [c.position[0], c.position[1]],
          strength: c.strength,
          ...origin,
        },
      ];
    return c.kind === "side" || c.kind === "free" || isStatedRelation(c)
      ? [{ ...c, ...origin }]
      : [];
  });
  for (const { crossing, ...hint } of dropped)
    hints.push({ ...hint, ...crossing });
  if (hints.length) notify?.(hints);
}

/** Cycles have no distinguished first relation. Keep the first witness in its
 * original order while suppressing equivalent rotations from another solver. */
export function mergeUnsupportedHints(
  ...groups: (readonly UnsupportedHint[])[]
): UnsupportedHint[] {
  const seen = new Set<string>();
  return groups.flat().filter((hint) => {
    const cycle = hint.conflicts ?? [];
    const rotations = cycle.map((_, i) =>
      JSON.stringify([...cycle.slice(i), ...cycle.slice(0, i)]),
    );
    const key = JSON.stringify([hint.path, hint.reason, rotations.sort()[0]]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const stated = (kind: string, strength?: string) => (c: Constraint) =>
  c.origin === "stated" &&
  c.kind === kind &&
  (strength === undefined || c.strength === strength);
export const has = (problem: LayoutProblem, test: (c: Constraint) => boolean) =>
  problem.constraints.some(test);
