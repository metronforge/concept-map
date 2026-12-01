import assert from "node:assert/strict";
import { table } from "./pattern-report.mjs";

const inside = (point, a, b) => {
  const axis = a[0] === b[0] ? 1 : 0;
  return (
    Math.abs(point[1 - axis] - a[1 - axis]) < 1e-7 &&
    point[axis] >= Math.min(a[axis], b[axis]) - 1e-7 &&
    point[axis] <= Math.max(a[axis], b[axis]) + 1e-7
  );
};

function segmentsAt(points, point) {
  return points
    .slice(1)
    .flatMap((end, index) =>
      inside(point, points[index], end) ? [index] : [],
    );
}

// Segment indices survive spacing (asserted by crossingJoins). A crossing is
// retained only with a before-intersection on the same two indexed segments.
export function crossingAudit(row, trace, result, pairs) {
  const intersections = [];
  const paths = [];
  for (const pair of pairs) {
    const before = pair.edges.map(
      (id) => trace.unspaced.find((route) => route.id === id).points,
    );
    const after = pair.edges.map((id) => result.edges[id].points);
    paths.push([
      pair.edges.join(" / "),
      JSON.stringify(before),
      JSON.stringify(after),
    ]);
    for (const crossing of pair.crossings) {
      const segments = after.map((points) =>
        segmentsAt(points, crossing.point),
      );
      assert.ok(segments.every((indices) => indices.length));
      const retained = pair.before.filter((point) =>
        before.every((points, axis) =>
          segments[axis].some((i) => inside(point, points[i], points[i + 1])),
        ),
      );
      intersections.push({
        edges: pair.edges,
        point: crossing.point,
        segments,
        retained,
        classification: retained.length
          ? "retained segment intersection"
          : crossing.witnesses.length
            ? "new opposite-demand join"
            : "unresolved new intersection",
        witnesses: crossing.witnesses,
      });
    }
  }
  assert.equal(intersections.length, row.after);
  const count = (kind) =>
    intersections.filter((r) => r.classification === kind).length;
  const summary = {
    engine: row.engine,
    width: row.width,
    id: row.id,
    before: row.before,
    after: row.after,
    retained: count("retained segment intersection"),
    newOppositeJoin: count("new opposite-demand join"),
    unresolvedNew: count("unresolved new intersection"),
    maximumPerPairJoin: row.maximumPerPairJoin,
  };
  return {
    summary,
    report: [
      `# ${row.id}: ${row.engine}, ${row.width}`,
      "",
      `Independent → spaced crossings: ${row.before} → ${row.after}. Retained: ${summary.retained}; new opposite-demand joins: ${summary.newOppositeJoin}; unresolved new intersections: ${summary.unresolvedNew}.`,
      "",
      "## Crossing locations",
      "",
      ...table(
        [
          "Arrows",
          "Spaced point",
          "Segment indices",
          "Classification",
          "Before points on same segments",
          "Local join witnesses",
        ],
        intersections.map((r) => [
          r.edges.join(" / "),
          JSON.stringify(r.point),
          JSON.stringify(r.segments),
          r.classification,
          JSON.stringify(r.retained),
          JSON.stringify(r.witnesses),
        ]),
      ),
      "## Complete paths for crossing pairs",
      "",
      ...table(["Arrows", "Unspaced paths", "Spaced paths"], paths),
      "## Shared channels",
      "",
      ...table(
        [
          "Channel",
          "Axis",
          "Coordinate",
          "Range",
          "Width in ticks",
          "Arrows",
          "Opposite pairs",
        ],
        trace.channels.map((c) => [
          c.index,
          c.axis,
          c.coordinate,
          `${c.start}..${c.end}`,
          c.widthTicks,
          c.edges.join(", "),
          c.oppositePairs.join("; ") || "none",
        ]),
      ),
    ].join("\n"),
  };
}
