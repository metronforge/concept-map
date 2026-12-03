import type { RowOrigin } from "./stated-rows.js";
import type { ModelOptions, Parts } from "./stated-parts.js";
import { add } from "./stated-parts.js";
import { rankAxisOf } from "./stated-types.js";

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
    if (!o.engine && group.strength !== "required") continue;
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
): void {
  for (const u of lane.nodes)
    for (const v of next.nodes) {
      const id = `lane:${lane.id}:${u}:${next.id}:${v}`;
      const padded = o.engine && !o.deferred.has(id);
      add(
        parts,
        {
          id,
          from: u,
          to: v,
          kind: "minimum",
          gap: padded ? Math.ceil((lane.trail + next.lead) * 64) / 64 : 0,
          size: u,
        },
        padded
          ? {
              ...structural(o, `lanes.${next.id}`, "separation"),
              origin: "engine",
              strength: "preferred",
              tier: "conditional",
            }
          : structural(o, `lanes.${next.id}`, "separation"),
      );
    }
}

function addLanes(parts: Parts, o: ModelOptions): void {
  o.input.lanes.forEach((lane, l) => {
    for (const next of o.input.lanes.slice(l + 1))
      addLanePair(parts, o, lane, next);
  });
}

export function addStructure(parts: Parts, o: ModelOptions): void {
  // Lanes are bands ordered along the rank axis, like same-rank groups.
  if (o.axis !== rankAxisOf(o.input)) return;
  addSameRank(parts, o);
  addLanes(parts, o);
}
