import assert from "node:assert/strict";
import { channelInput } from "../../dist/layout/route/channel-input.js";
import { jointPorts } from "../../dist/layout/route/joint-ports.js";
import { turnJointPorts } from "../../dist/layout/route/joint-turns.js";
import { orderJointPorts } from "../../dist/layout/route/joint-port-order.js";
import {
  routeBounds,
  routeChannelLayout,
} from "../../dist/layout/route/channel-layout.js";
import { channelGrid } from "../../dist/layout/route/channel-grid.js";
import { shortestChannel } from "../../dist/layout/route/channel-search.js";
import { orderChannels } from "../../dist/layout/route/channel-order.js";
import { crossings } from "../../dist/layout/stages/plane.js";

// Replay the joint input policy and assert its final result against production.
// Independent shortest paths are a diagnostic view, never a routing proposal.
export function patternRoutes(graph, problem, original, placement, result) {
  const nodes = placement.nodes;
  const ports = jointPorts(graph, original);
  const input = channelInput(graph, ports, nodes);
  assert.ok(input);
  for (const edge of input.edges) {
    const points = ports.edges[edge.id].points;
    for (const [terminal, point] of [
      [edge.from, points[0]],
      [edge.to, points.at(-1)],
    ]) {
      const before = original.nodes[terminal.id],
        after = nodes[terminal.id];
      for (const axis of [0, 1]) {
        if (point[axis] === before[axis]) terminal.point[axis] = after[axis];
        else if (point[axis] === before[axis] + before[axis + 2])
          terminal.point[axis] = after[axis] + after[axis + 2];
      }
    }
  }
  turnJointPorts(input, original, nodes, problem.constraints);
  orderJointPorts(input, nodes);
  const bounds = routeBounds(nodes);
  assert.deepEqual(
    routeChannelLayout(graph, original, nodes, bounds, input),
    result,
  );
  const unspaced = input.edges.map((edge) => ({
    id: edge.id,
    points: shortestChannel(channelGrid(input.nodes, edge, bounds), edge),
  }));
  assert.ok(unspaced.every((route) => route.points));
  const groups = orderChannels(unspaced);
  const channels = groups.map((group, index) => {
    const across = 1 - group.axis;
    let low = 0,
      high = bounds[across];
    for (const { box } of input.nodes) {
      if (
        box[group.axis] > group.end ||
        box[group.axis] + box[group.axis + 2] < group.start
      )
        continue;
      if (box[across] + box[across + 2] <= group.coordinate)
        low = Math.max(low, box[across] + box[across + 2]);
      if (box[across] >= group.coordinate) high = Math.min(high, box[across]);
    }
    const opposite = group.constraints.filter((a) =>
      group.constraints.some(
        (b) => a.before === b.after && a.after === b.before && a.end !== b.end,
      ),
    );
    return {
      index,
      axis: group.axis,
      coordinate: group.coordinate,
      start: group.start,
      end: group.end,
      widthTicks: (high - low) * 64,
      edges: [...new Set(group.segments.map((s) => s.edge))],
      oppositePairs: [
        ...new Set(
          opposite.map((a) =>
            [group.segments[a.before].edge, group.segments[a.after].edge]
              .sort()
              .join(" / "),
          ),
        ),
      ],
    };
  });
  const pairs = [];
  for (const [i, a] of unspaced.entries())
    for (const b of unspaced.slice(i + 1)) {
      const before = crossings(a.points, b.points);
      const after = crossings(
        result.edges[a.id].points,
        result.edges[b.id].points,
      );
      if (!before.length && !after.length) continue;
      const key = [a.id, b.id].sort().join(" / ");
      const opposite = channels.filter((c) => c.oppositePairs.includes(key));
      pairs.push({
        edges: [a.id, b.id],
        before,
        after,
        kind: opposite.length
          ? "opposite-demand pair (join location unverified)"
          : "independent paths",
        channels: opposite.map((c) => c.index),
      });
    }
  return { input, unspaced, channels, pairs };
}
