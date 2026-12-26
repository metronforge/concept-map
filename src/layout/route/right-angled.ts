import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import { narrowWidthEm, type DrawingOptions } from "../work.js";
import { drawingSize } from "../width.js";
import { lineEpsilon, orthogonal } from "../stages/orthogonal.js";
import { polylines } from "../stages/paths.js";
import { routingRoom } from "./route-room-gaps.js";
import { expandedDrawing } from "./right-angle-expand.js";
import {
  displayMeasure,
  routeTrials,
  tryChannels,
} from "./right-angle-attempts.js";
import { rightAngleScreen } from "./right-angle-screen.js";

type Expansion = readonly [number, number];
const both = (growth: number): Expansion => {
  const side = Math.sqrt(1 + growth) - 1;
  return [side, side];
};

function orthogonalDrawing(map: ResolvedMap) {
  return Object.values(map.edges).every(({ path }) => {
    const [line, extra] = polylines(path, true);
    return line && !extra && orthogonal(line, lineEpsilon);
  });
}

export async function rightAngledDrawing(
  source: SourceMap,
  drawing: ResolvedMap,
  placer: string,
  measure: Measurer,
  work: DrawingOptions,
) {
  const original = displayMeasure(drawing, measure, work);
  if (orthogonalDrawing(drawing)) {
    const { problems } = routingRoom(drawing, drawingSize(original) / 10.5);
    if (
      !problems.length ||
      (placer === "elk" && !problems.includes("pairedGap"))
    )
      return drawing;
  }

  const accepts = await rightAngleScreen(source, drawing, original);
  // The optional search must return control even if every grid has a route
  // but no complete proposal passes the drawing checks.
  let visits = 120_000;
  const visit = () => visits-- > 0;
  const search = (forms: readonly Expansion[]) =>
    firstRoom(source, drawing, measure, work, forms, accepts, visit);
  const scale = (growth: number): Expansion =>
    work[narrowWidthEm] === undefined ? both(growth) : [0, growth];
  const usual = await search([[0, 0], scale(0.075), scale(0.15)]);
  if (usual) return usual;
  return (await search([scale(0.25), scale(0.35)])) ?? drawing;
}

async function firstRoom(
  source: SourceMap,
  ordinary: ResolvedMap,
  measure: Measurer,
  work: DrawingOptions,
  forms: readonly Expansion[],
  accepts: Awaited<ReturnType<typeof rightAngleScreen>>,
  visit: () => boolean,
) {
  let longer: ResolvedMap | undefined;
  for (const form of forms) {
    const originalPlaces = !form.some(Boolean);
    const background = originalPlaces
      ? ordinary
      : expandedDrawing(source, ordinary, form);
    const trial = routeTrials(source, background, measure, work, visit);
    if (!trial) continue;
    // Use the all-arrow strategies only for small drawings. The room search
    // has a separate queue budget for larger grids.
    const attempts =
      originalPlaces && source.edges && Object.keys(source.edges).length <= 40
        ? [trial.ordinary(), ...trial.room]
        : trial.room;
    for (const attempt of attempts) {
      if (!visit()) return longer;
      const channels = tryChannels(attempt);
      const proposed = channels && (await trial.propose(channels));
      if (!proposed || !orthogonalDrawing(proposed.paths)) continue;
      const problems = routingRoom(proposed.paths, trial.scale).problems;
      if (problems.some((problem) => problem !== "detour")) continue;
      if (accepts.crosses(proposed.paths)) continue;
      const result = proposed.publish();
      if (!accepts(result, trial.display)) continue;
      if (!problems.length) return result;
      longer ??= result;
    }
  }
  return longer;
}
