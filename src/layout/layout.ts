import type { ResolvedMap, SourceMap } from "../schema.js";
import { validateReferences } from "../schema/references.js";
import { parseMap } from "./check.js";
import { asMeasurer } from "./measure.js";
import type { Measurer } from "./ports.js";
import { atWidth, needsWidthPass } from "./width.js";
import { refineMeasuredAnnotations } from "./refine-measured-annotations.js";
import {
  measuredSourceProblem,
  problemGraph,
  type ObserveSourceMeasurement,
} from "./build-problem.js";
import { reportUnsupportedHints, mergeUnsupportedHints } from "./hints.js";
import { asPlacer } from "./legacy.js";
import { placeWithHints } from "./place-with-hints.js";
import { checkConstraints } from "./stages/constraints.js";
import { resolveMeasured } from "./resolve-measured.js";
import { placedNodeText } from "./measured-node-text.js";
import type { RouteRefinement } from "./inspect-routes.js";
import type { LayoutEngine, LayoutOptions, UnsupportedHint } from "./types.js";
import {
  EngineFailedError,
  LayoutDefectsError,
  ResultRejectedError,
  UnsupportedConstraintsError,
} from "./errors.js";
import { placeMeasuredAnnotations } from "./place-measured-annotations.js";
/** Validate first, then measure and lay out; complete hand geometry is retained.
 * `layout` proposes a drawing; `check` judges it. Success here does not mean
 * the drawing was checked unless `strict` is set. */
export async function layout(
  input: unknown,
  engine: LayoutEngine,
  options: LayoutOptions = {},
): Promise<ResolvedMap> {
  const map = parseMap(input);
  validateReferences(map);
  if (
    options.widthEm !== undefined &&
    (!Number.isFinite(options.widthEm) || options.widthEm <= 0)
  )
    throw new Error("widthEm must be a finite positive number");
  const measurer = asMeasurer(options.measureLabel);
  const resolved =
    "viewBox" in map
      ? map
      : await resolveAtWidth(map, engine, measurer, options);
  if (!options.strict) return resolved;
  const { check, describeDefects } = await import("./stages/report.js");
  const report = check(map, resolved, {
    measureLabel: atWidth(measurer, resolved, options.widthEm).measure,
  });
  if (!report.hard) return resolved;
  throw new LayoutDefectsError(
    report,
    `The layout has hard defects:\n${describeDefects(report).join("\n")}`,
  );
}

async function resolveAtWidth(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutOptions,
): Promise<ResolvedMap> {
  const existing = await resolveExistingAtWidth(map, engine, measurer, options);
  let { resolved, hints } = existing;
  if (existing.naturalHints && hints.some(({ kind }) => kind === "free")) {
    const { restoreNarrowFree } = await import("./place-free.js");
    ({ resolved, hints } = await restoreNarrowFree(
      map,
      existing,
      existing.naturalHints,
      resolveExistingAtWidth,
      [engine, measurer, options],
    ));
  }
  if (existing.sketch) {
    const { finishSketch } = await import("./finish-sketch.js");
    const selected = finishSketch(
      map,
      existing.sketch,
      resolved,
      measurer,
      options.widthEm,
      hints,
    );
    resolved = selected.resolved;
    hints = mergeUnsupportedHints(hints, selected.hints);
    checkRequired(map, resolved, asPlacer(engine).name);
    validateReferences(resolved);
  }
  if (hints.length) options.onUnsupportedHints?.(hints);
  return resolved;
}

/** Existing placement and width passes, before guarded joint selection.
 * Keep the natural engine start even when the final width needs another pass. */
export async function resolveExistingAtWidth(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutOptions,
  observe?: ObserveSourceMeasurement,
) {
  let hints: readonly UnsupportedHint[] = [];
  const collect = {
    ...options,
    observe,
    onUnsupportedHints: (items: readonly UnsupportedHint[]) => {
      hints = items;
    },
  };
  const natural = await resolveSource(map, engine, measurer, collect);
  let resolved = natural.resolved;
  let naturalHints: readonly UnsupportedHint[] | undefined;
  const widthEm = options.widthEm;
  if (widthEm !== undefined && needsWidthPass(resolved, widthEm)) {
    naturalHints = hints;
    hints = [];
    resolved = (
      await resolveSource(
        map,
        engine,
        atWidth(measurer, resolved, widthEm),
        collect,
        { measurer, widthEm },
      )
    ).resolved;
    resolved = refineMeasuredAnnotations(
      resolved,
      atWidth(measurer, resolved, widthEm),
    );
  }
  return { resolved, hints, sketch: natural.sketch, naturalHints };
}

async function resolveSource(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutOptions & { observe?: ObserveSourceMeasurement },
  refinement?: RouteRefinement,
) {
  const { intent, observe } = options;
  const width = refinement?.widthEm;
  const problem = measuredSourceProblem(map, measurer, intent, width, observe);
  const graph = problemGraph(problem);
  const placer = asPlacer(engine);
  const outcome = await placeWithHints(
    map,
    problem,
    placer,
    measurer,
    refinement,
    refinement ? undefined : options.widthEm,
  );
  if (outcome.kind === "engine-failed") throw new EngineFailedError(outcome);
  if (outcome.kind === "unsupported-constraints")
    throw new UnsupportedConstraintsError(outcome);
  reportUnsupportedHints(
    outcome.unsupported,
    options.onUnsupportedHints,
    outcome.dropped,
  );
  const { result } = outcome;
  const text = placedNodeText(map, result.nodes, measurer);
  const resolved = resolveMeasured(map, graph, result, measurer, text);
  checkRequired(map, resolved, placer.name);
  validateReferences(resolved);
  return {
    resolved: placeMeasuredAnnotations(resolved, measurer),
    sketch: outcome.sketch,
  };
}

function checkRequired(map: SourceMap, resolved: ResolvedMap, placer: string) {
  const rejected = checkConstraints(map, resolved).find(
    (c) => c.strength === "required" && c.holds === false,
  );
  if (rejected)
    throw new ResultRejectedError({
      placer,
      constraint: rejected.kind,
      message: rejected.message,
    });
}
