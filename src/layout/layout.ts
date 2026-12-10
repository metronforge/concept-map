import type { ResolvedMap, SourceMap } from "../schema.js";
import { validateReferences } from "../schema/references.js";
import { parseMap } from "./check.js";
import type { Measurer } from "./ports.js";
import { refineMeasuredAnnotations } from "./refine-measured-annotations.js";
import { atWidth, needsWidthPass } from "./width.js";
import type { ObserveSourceMeasurement } from "./build-problem.js";
import { asPlacer } from "./legacy.js";
import type { LayoutEngine, LayoutOptions, UnsupportedHint } from "./types.js";
import { asMeasurer } from "./measure.js";
import { mergeUnsupportedHints } from "./hints.js";
import { validateDrawing, resolveSource } from "./resolve-source.js";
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
    const { finishMeasuredSketch } = await import("./finish-sketch-request.js");
    const selected = await finishMeasuredSketch(
      map,
      existing.sketch,
      resolved,
      measurer,
      options.widthEm,
      existing.naturalHints !== undefined,
    );
    resolved = selected.resolved;
    hints = mergeUnsupportedHints(hints, selected.hints);
    validateDrawing(map, resolved, asPlacer(engine).name);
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
    const { atMeasuredWidth } = await import("./width-identity.js");
    naturalHints = hints;
    hints = [];
    resolved = (
      await resolveSource(
        map,
        engine,
        atMeasuredWidth(measurer, resolved, widthEm),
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
