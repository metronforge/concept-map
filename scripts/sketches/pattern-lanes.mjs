import assert from "node:assert/strict";

// Positive-length overlap with the open rectangle, excluding boundary runs.
export function laneSegments(points, box) {
  return points.slice(1).flatMap((b, index) => {
    const a = points[index];
    assert.ok(a[0] === b[0] || a[1] === b[1]);
    const axis = a[0] === b[0] ? 1 : 0;
    const cross = 1 - axis;
    const length =
      Math.min(Math.max(a[axis], b[axis]), box[axis] + box[axis + 2]) -
      Math.max(Math.min(a[axis], b[axis]), box[axis]);
    return a[cross] > box[cross] &&
      a[cross] < box[cross] + box[cross + 2] &&
      length > 0
      ? [index]
      : [];
  });
}

export function intermediateLanes(source, lanes, edge, points) {
  const endpoints = [
    source.nodes[edge.from]?.lane,
    source.nodes[edge.to]?.lane,
  ];
  return Object.entries(lanes).flatMap(([id, box]) => {
    if (endpoints.includes(id)) return [];
    const segments = laneSegments(points, box);
    return segments.length ? [{ lane: id, segments }] : [];
  });
}
