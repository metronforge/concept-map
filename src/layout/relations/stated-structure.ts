import { EMPTY_LANE_EXTENT } from "../lane-policy.js";
import type { RowOrigin } from "./stated-rows.js";
import type { ModelOptions, Parts } from "./stated-parts.js";
import { add } from "./stated-parts.js";
import { rankAxisOf } from "./stated-types.js";
import { gridUp } from "../math/space.js";

const structural = (
  o: ModelOptions,
  path: string,
  role: RowOrigin["role"],
): RowOrigin => ({
  path,
  axis: o.axis,
  role,
  origin: "structural",
  tier: "contractual",
  strength: "required",
});

/** Same-rank groups keep equal leading edges on the rank axis. */
function addSameRank(parts: Parts, o: ModelOptions): void {
  for (const group of o.input.sameRank) {
    if (!o.engine && !o.authoredSelection && group.strength !== "required")
      continue;
    group.nodes.slice(1).forEach((node, k) =>
      add(
        parts,
        {
          id: `${group.path}#${k}`,
          from: group.nodes[0],
          to: node,
          kind: "equal",
          gap: 0,
        },
        {
          path: group.path,
          axis: o.axis,
          role: "same-rank",
          origin: "authored",
          strength: group.strength,
          tier: group.strength === "required" ? "contractual" : "conditional",
        },
      ),
    );
  }
}

/** Source lanes cannot overlap; engine padding is a conditional choice. */
function addLanePair(
  parts: Parts,
  o: ModelOptions,
  lane: ModelOptions["input"]["lanes"][number],
  next: ModelOptions["input"]["lanes"][number],
  empty: ModelOptions["input"]["lanes"],
): void {
  const minimum = empty.length * EMPTY_LANE_EXTENT;
  const path = `lanes.${empty.at(-1)?.id ?? next.id}`;
  const margin = gridUp(lane.trail + next.lead);
  const padded = o.engine && margin > minimum;
  for (const u of lane.nodes)
    for (const v of next.nodes) {
      const id = `lane:${lane.id}:${u}:${next.id}:${v}`;
      const insertion = laneBoundMode(o, id, padded);
      if (insertion === undefined) continue;
      const gap = insertion === "padded" ? margin : minimum;
      add(
        parts,
        {
          id,
          from: u,
          to: v,
          kind: "minimum",
          gap,
          size: u,
        },
        insertion !== "legacy"
          ? {
              ...structural(o, path, "separation"),
              origin: "engine",
              strength: "preferred",
              tier: "conditional",
            }
          : structural(o, path, "separation"),
      );
    }
}

/** A legacy lane proposal is candidate-local once its true source rows
 * are already supplied by the original ledger. */
function laneBoundMode(o: ModelOptions, id: string, padded: boolean) {
  if (o.deferred.has(id)) return o.input.projected ? undefined : "legacy";
  return padded ? "padded" : o.input.projected ? "proposal" : "legacy";
}

export function addProjectedLaneConditions(
  parts: Parts,
  o: ModelOptions,
): void {
  if (o.engine && o.axis === rankAxisOf(o.input)) addLanes(parts, o);
}

function addLanes(parts: Parts, o: ModelOptions): void {
  o.input.lanes.forEach((lane, l) => {
    o.input.lanes.slice(l + 1).forEach((next, k) =>
      addLanePair(
        parts,
        o,
        lane,
        next,
        o.input.lanes
          .slice(l + 1, l + 1 + k)
          .filter((band) => !band.nodes.length),
      ),
    );
  });
}

export function addStructure(parts: Parts, o: ModelOptions): void {
  // Lanes are bands ordered along the rank axis, like same-rank groups.
  if (o.axis !== rankAxisOf(o.input)) return;
  addSameRank(parts, o);
  addLanes(parts, o);
}
