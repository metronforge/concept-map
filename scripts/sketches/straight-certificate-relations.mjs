import { jointPorts } from "../../dist/layout/route/joint-ports.js";
import { polylines } from "../../dist/layout/stages/paths.js";
import { bendCount } from "../../dist/layout/sketch-bends.js";

const bends = (points) => bendCount({ edges: { edge: { points } } });

// Test a specified set, not a search over alternative sets of straight arrows.
export function straightEqualities(graph, original, existing) {
  const ports = jointPorts(graph, original);
  const relations = [],
    unsupported = [];
  for (const { id, from, to } of graph.edges) {
    const lines = polylines(existing.edges[id].path);
    if (lines.length !== 1 || lines[0].length < 2 || bends(lines[0])) continue;
    const start = lines[0][0],
      end = lines[0].at(-1);
    const axis = [0, 1].find((a) => Math.abs(start[a] - end[a]) < 1e-7);
    if (axis === undefined || from === to) {
      unsupported.push({ id, reason: "not a non-loop axis-aligned arrow" });
      continue;
    }
    const points = ports.edges[id].points;
    const offset =
      points[0][axis] -
      original.nodes[from][axis] -
      (points.at(-1)[axis] - original.nodes[to][axis]);
    const ticks = Math.round(offset * 64);
    // Remove floating-point roundoff only; never silently approximate ports.
    if (Math.abs(ticks / 64 - offset) > 1e-7) {
      unsupported.push({
        id,
        reason: "port difference outside the solver grid",
        offset,
      });
      continue;
    }
    const prefix = axis === 0 ? "x" : "y";
    relations.push({
      id: `straight.${id}`,
      from: `${prefix}.${from}`,
      to: `${prefix}.${to}`,
      kind: "equal",
      gap: ticks / 64,
    });
  }
  return { relations, unsupported };
}
