import type { ResolvedMap } from "../../schema.js";
import type { LayoutResult } from "../types.js";
import { polylinePath } from "../geometry.js";
import { drawnLines } from "../stages/drawn.js";
import { crossingPairs, lineContacts } from "../stages/contacts.js";
import { boundedPolylines } from "../stages/paths.js";
import { checkThresholds } from "../stages/contact-inputs.js";
import { judgeContacts } from "../stages/uncertainty.js";
import type { HardReport } from "../stages/hard-check.js";
import type { CheckOptions } from "../stages/quality.js";

import { routeDefects } from "../stages/edge-routes.js";
import { routeDefectId } from "./repair-defects.js";

export type RouteScore = [number, number, number];

export function routeRanking(
  map: ResolvedMap,
  id: string,
  before: HardReport,
  options: CheckOptions,
) {
  const { nodes, edges } = drawnLines(map);
  const previous = edges.find((edge) => edge.id === id)!;
  const fixed = edges.filter((edge) => edge.id !== id);
  const { size, margin, tolerance } = checkThresholds(options);
  const judge = judgeContacts({ labels: [] }, size, margin, tolerance);
  const known = priorBoxDefects(before, id);
  const count = crossingPairs({ edges: fixed }).count;
  const ends = routeJudge(map, id, before.routes, size, tolerance);
  const originalCrossings = crossingPairs({ edges }).count;
  const rank = (candidate: LayoutResult) => {
    const points = candidate.edges[id].points;
    const edge = { ...previous, ...boundedPolylines(polylinePath(points)) };
    const hits = lineContacts({ nodes, edges: [edge] }, judge);
    if (hits.some((c) => c.band === "defect" && !known.has(c.a))) return;
    const routes = ends(edge);
    if (!routes) return;
    const length = routeLength(points);
    const crossings =
      count +
      fixed.reduce(
        (sum, other) => sum + crossingPairs({ edges: [edge, other] }).count,
        0,
      );
    const score: RouteScore = [crossings, points.length - 2, length];
    return {
      candidate,
      score,
      routes,
      hits: hits.filter((c) => c.band === "defect").length,
    };
  };
  return { rank, originalCrossings };
}

export function compareScore(a: number[], b: number[]) {
  const i = a.findIndex((value, index) => value !== b[index]);
  return i < 0 ? 0 : a[i] - b[i];
}

/** Floor for the independent check: label placement can change any label,
 * and only the current arrow's route, number and repeats can move. */
export function unchangedDefects(
  before: HardReport,
  edge: string,
  fixed: ReadonlySet<string>,
) {
  const defect = (c: HardReport["lines"]["boxes"][number]) =>
    c.band === "defect";
  const other = (id: string) => id !== edge;
  const outside = before.viewport.filter(
    (id) =>
      !id.startsWith("label:") &&
      id !== `line:${edge}` &&
      ((!id.startsWith("step:") && !id.startsWith("repeat:")) || fixed.has(id)),
  );
  const constraints = before.constraints.filter(
    (c) =>
      c.strength === "required" &&
      c.holds === false &&
      (c.kind !== "side" || other(c.edge)),
  );
  return (
    before.overlaps.length +
    outside.length +
    constraints.length +
    before.routes.filter((c) => other(c.edge)).length +
    before.lines.shared.filter((c) => other(c.a) && other(c.b)).length +
    before.lines.boxes.filter((c) => defect(c) && c.b !== `line:${edge}`)
      .length +
    before.steps.boxes.filter(
      (c) => defect(c) && (fixed.has(c.a) || fixed.has(c.b)),
    ).length +
    before.steps.steps.filter(
      (c) => defect(c) && fixed.has(c.a) && fixed.has(c.b),
    ).length
  );
}

function priorBoxDefects(before: HardReport, id: string) {
  return new Set(
    before.lines.boxes
      .filter((c) => c.b === `line:${id}` && c.band === "defect")
      .map((c) => c.a),
  );
}

function routeJudge(
  map: ResolvedMap,
  id: string,
  prior: HardReport["routes"],
  size: number,
  tolerance: number,
) {
  const fixed = prior.filter((route) => route.edge !== id);
  const known = new Set(
    prior.filter((route) => route.edge === id).map(routeDefectId),
  );
  return (edge: ReturnType<typeof drawnLines>["edges"][number]) => {
    const defects = routeDefects(
      [edge],
      map.nodes,
      size,
      tolerance,
      undefined,
      map.kinds,
    );
    if (defects.some((defect) => !known.has(routeDefectId(defect)))) return;
    return [...fixed, ...defects];
  };
}

function routeLength(points: LayoutResult["edges"][string]["points"]) {
  return points
    .slice(1)
    .reduce(
      (sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]),
      0,
    );
}
