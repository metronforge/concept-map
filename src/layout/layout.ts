import {
  deferRepair,
  layoutWork,
  narrowWidthEm,
  type DrawingOptions,
  type LayoutPassOptions,
} from "./work.js";
import type { ResolvedMap, SourceMap } from "@metronforge/concept-map";
import { validateReferences } from "../schema/references.js";
import { parseMap } from "./check.js";
import type { Measurer } from "./ports.js";
import { atWidth, needsWidthPass } from "./width.js";
import { asPlacer } from "./legacy.js";
import type { LayoutEngine, LayoutOptions, UnsupportedHint } from "./types.js";
import { asMeasurer } from "./measure.js";
import { mergeUnsupportedHints } from "./hints.js";
import { validateDrawing, resolveSource } from "./resolve-source.js";
import {
  chosenRouting,
  repairFinishedRoutes,
  routesLater,
} from "./route/repair-finished-routes.js";
/** Validate first, then measure and lay out; complete hand geometry is retained.
 * `layout` proposes a drawing; `check` judges it. Success here does not mean
 * the drawing was checked unless `strict` is set. */
export async function layout(
  input: unknown,
  engine: LayoutEngine,
  options: LayoutOptions = {},
): Promise<ResolvedMap> {
  return drawLayout(input, engine, layoutWork(options.signal), options);
}

/** One draw, sharing the caller's budget even on the last narrow pass. */
export async function drawLayout(
  input: unknown,
  engine: LayoutEngine,
  work: ReturnType<typeof layoutWork>,
  options: LayoutPassOptions = {},
) {
  work.check();
  try {
    return await draw(input, engine, options, work);
  } finally {
    // An engine may settle after cancellation, including by rejecting.
    work.check();
  }
}

async function draw(
  input: unknown,
  engine: LayoutEngine,
  options: LayoutPassOptions,
  work: ReturnType<typeof layoutWork>,
) {
  const map = parseMap(input);
  validateReferences(map);
  const { widthEm } = options;
  if (widthEm !== undefined && (!Number.isFinite(widthEm) || widthEm <= 0))
    throw new Error("widthEm must be a finite positive number");
  const { strict, measureLabel } = options;
  const measurer = asMeasurer(measureLabel);
  const resolved =
    "viewBox" in map
      ? map
      : await resolveAtWidth(map, engine, measurer, {
          widthEm,
          [narrowWidthEm]: options[narrowWidthEm],
          [deferRepair]: options[deferRepair],
          ...work,
          intent: options.intent,
          onUnsupportedHints: options.onUnsupportedHints,
        });
  if (!strict) return resolved;
  const { assertDrawing } = await import("./stages/report.js");
  assertDrawing(map, resolved, {
    measureLabel: atWidth(measurer, resolved, widthEm).measure,
  });
  return resolved;
}

async function resolveFreeAtWidth(
  map: SourceMap,
  ...args: [LayoutEngine, Measurer, DrawingOptions]
) {
  const current = await resolveExistingAtWidth(map, ...args);
  const { naturalHints, hints } = current;
  if (!naturalHints || !hints.some(({ kind }) => kind === "free"))
    return current;
  const { restoreNarrowFree } = await import("./place-free.js");
  return restoreNarrowFree(
    map,
    current,
    naturalHints,
    resolveExistingAtWidth,
    args,
  );
}

async function resolveAtWidth(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutPassOptions & ReturnType<typeof layoutWork>,
): Promise<ResolvedMap> {
  const current = await resolveFreeAtWidth(map, engine, measurer, options);
  let { resolved, hints } = current;
  const { routes, sketch } = current;
  if (routes) {
    const placer = asPlacer(engine).name;
    const selected = sketch
      ? (await import("./finish-sketch-request.js")).finishMeasuredSketch(
          routes,
          sketch,
          current,
          measurer,
          options.widthEm,
        )
      : (await import("./finish-routes.js")).finishDrawing(
          routes,
          current,
          placer,
        );
    resolved = selected.resolved;
    hints = mergeUnsupportedHints(hints, selected.hints);
    validateDrawing(map, resolved, placer);
  }
  options.check();
  if (hints.length) options.onUnsupportedHints?.(hints);
  return repairSelectedDrawing(
    map,
    resolved,
    engine,
    measurer,
    options,
    !!sketch,
  );
}

async function repairSelectedDrawing(
  map: SourceMap,
  resolved: ResolvedMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutPassOptions & ReturnType<typeof layoutWork>,
  sketch: boolean,
) {
  const { name } = asPlacer(engine);
  const route = () => chosenRouting(map, resolved, name, measurer, options);
  const first = routesLater(map, options) ? undefined : await route();
  const repair = async () => {
    const routed = first ?? (await route());
    const repaired = await repairFinishedRoutes(map, routed, measurer, options);
    if (sketch && repaired !== resolved) {
      const finish = await import("./finish-sketch-request.js");
      finish.keepSketchSelection(resolved, repaired);
    }
    return repaired;
  };
  const defer = options[deferRepair];
  if (!defer) return repair();
  defer(repair);
  return first ?? resolved;
}

/** Keep the sketch start from the current measured engine pass. */
export async function resolveExistingAtWidth(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: DrawingOptions,
) {
  let hints: readonly UnsupportedHint[] = [];
  const collect = {
    ...options,
    reportHintDefects: !!options.onUnsupportedHints,
    onUnsupportedHints: (items: readonly UnsupportedHint[]) => {
      hints = items;
    },
  };
  let current = await resolveSource(map, engine, measurer, collect);
  let naturalHints: readonly UnsupportedHint[] | undefined;
  const widthEm = options.widthEm;
  if (widthEm !== undefined && needsWidthPass(current.resolved, widthEm)) {
    const { atMeasuredWidth } = await import("./width-identity.js");
    naturalHints = hints;
    hints = [];
    current = await resolveSource(
      map,
      engine,
      atMeasuredWidth(measurer, current.resolved, widthEm),
      collect,
      { measurer, widthEm },
    );
  }
  return { ...current, hints, naturalHints };
}
