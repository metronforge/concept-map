import type { SourceMap } from "../../schema.js";
import { EMPTY_LANE_EXTENT } from "../lane-policy.js";
import { exactTicks } from "../relations/space.js";
import type { Row } from "./rows.js";
import type { ShadowStorage } from "./work.js";

export const laneGroupId = "declared-lane-order";
type Size = ReadonlyMap<string, readonly [number, number]>;
interface Band {
  readonly nodes: string[];
  readonly precedingEmpty: number;
  readonly id: string;
}

function bands(source: SourceMap, owner: ShadowStorage): Band[] {
  const ids = Object.keys(source.lanes);
  owner.reserve(4 * ids.length + Object.keys(source.nodes).length);
  const byLane = new Map(ids.map((id) => [id, [] as string[]]));
  for (const [id, node] of Object.entries(source.nodes))
    if (node.lane) byLane.get(node.lane)!.push(id);
  const result: Band[] = [];
  let precedingEmpty = 0;
  for (const [id, nodes] of byLane) {
    if (!nodes.length) {
      precedingEmpty++;
    } else {
      result.push({ id, nodes, precedingEmpty });
    }
  }
  return result;
}

function reservePairs(
  bands: readonly Band[],
  width: number,
  owner: ShadowStorage,
) {
  let rows = 0n;
  let prior = 0n;
  for (const { nodes } of bands) {
    rows += prior * BigInt(nodes.length);
    prior += BigInt(nodes.length);
  }
  const slots = rows * (2n * BigInt(width) + 8n) + 2n;
  if (slots > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError("Declared lane constraints exceed allocated slots");
  owner.reserve(Number(slots));
}

/** Only declared members and frozen attachment widths enter this layer. */
export function declaredLaneRows(
  source: SourceMap,
  sizes: Size,
  width: number,
  owner: ShadowStorage,
) {
  const occupied = bands(source, owner);
  reservePairs(occupied, width, owner);
  const axis = source.direction === "right" ? "x" : "y";
  const rank = axis === "x" ? 0 : 1;
  const rows: Row[] = [];
  for (const [j, later] of occupied.entries())
    for (const earlier of occupied.slice(0, j))
      for (const from of earlier.nodes)
        for (const to of later.nodes) {
          const extent = exactTicks(sizes.get(from)![rank]);
          if (extent === undefined)
            throw new RangeError("Off-grid lane extent");
          const empty = BigInt(later.precedingEmpty - earlier.precedingEmpty);
          rows.push({
            axis,
            role: `lane-separation:${JSON.stringify([earlier.id, later.id])}`,
            relation: "le",
            terms: [
              [from, 1n],
              [to, -1n],
            ],
            bound: -extent - empty * BigInt(64 * EMPTY_LANE_EXTENT),
          });
        }
  return rows;
}
