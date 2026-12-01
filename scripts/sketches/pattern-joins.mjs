import assert from "node:assert/strict";
import { orderChannels } from "../../dist/layout/route/channel-order.js";

function assertTopology(unspaced, result) {
  for (const route of unspaced) {
    const after = result.edges[route.id].points;
    assert.equal(after.length, route.points.length);
    for (let i = 1; i < after.length; i++) {
      const axis = route.points[i][0] === route.points[i - 1][0] ? 1 : 0;
      assert.equal(after[i][1 - axis], after[i - 1][1 - axis]);
      assert.ok(
        (after[i][axis] - after[i - 1][axis]) *
          (route.points[i][axis] - route.points[i - 1][axis]) >
          0,
      );
    }
  }
}

const inside = (point, [a, b]) =>
  [0, 1].every(
    (axis) =>
      point[axis] >= Math.min(a[axis], b[axis]) - 1e-7 &&
      point[axis] <= Math.max(a[axis], b[axis]) + 1e-7,
  );

function joinWitness(group, rule, track, branch, unspaced, result, point) {
  const old = unspaced.find((r) => r.id === branch.edge).points;
  const at = [branch.segment, branch.segment + 1].find(
    (i) => old[i][group.axis] === rule.at,
  );
  if (at === undefined) return null;
  const index = at === branch.segment ? branch.segment - 1 : branch.segment + 1;
  const points = result.edges[branch.edge].points;
  if (index < 0 || index + 1 >= points.length) return null;
  const segment = points.slice(index, index + 2);
  const run = result.edges[track.edge].points.slice(
    track.segment,
    track.segment + 2,
  );
  if (!inside(point, segment) || !inside(point, run)) return null;
  assert.equal(segment[0][group.axis], segment[1][group.axis]);
  assert.equal(run[0][1 - group.axis], run[1][1 - group.axis]);
  return {
    axis: group.axis,
    coordinate: group.coordinate,
    overlap: [
      Math.max(track.start, branch.start),
      Math.min(track.end, branch.end),
    ],
    join: rule.end,
    originalJoin: rule.at,
    demand: [group.segments[rule.before].edge, group.segments[rule.after].edge],
    track: { edge: track.edge, segment: track.segment, points: run },
    branch: { edge: branch.edge, segment: index, points: segment },
  };
}

// Locate a crossing on a shared track and the other path's adjacent join
// branch. An opposite demand elsewhere in the channel is not sufficient.
export function crossingJoins(unspaced, result, pair) {
  assertTopology(unspaced, result);
  const groups = orderChannels(unspaced);
  return pair.after.map((point) => {
    const witnesses = [];
    for (const [channel, group] of groups.entries()) {
      for (const rule of group.constraints) {
        const a = group.segments[rule.before];
        const b = group.segments[rule.after];
        if (
          !pair.edges.includes(a.edge) ||
          !pair.edges.includes(b.edge) ||
          a.edge === b.edge ||
          !group.constraints.some(
            (r) =>
              r.before === rule.after &&
              r.after === rule.before &&
              r.end !== rule.end,
          )
        )
          continue;
        for (const [track, branch] of [
          [a, b],
          [b, a],
        ]) {
          const witness = joinWitness(
            group,
            rule,
            track,
            branch,
            unspaced,
            result,
            point,
          );
          if (witness) witnesses.push({ channel, ...witness });
        }
      }
    }
    return { point, witnesses };
  });
}
