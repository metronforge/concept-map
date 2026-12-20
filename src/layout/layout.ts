import { layoutWork, type DrawingOptions } from "./work.js";
import type { ResolvedMap, SourceMap } from "../schema.js";
import { validateReferences } from "../schema/references.js";
import { parseMap } from "./check.js";
import type { Measurer } from "./ports.js";
import { refineMeasuredAnnotations } from "./refine-measured-annotations.js";
import { atWidth, needsWidthPass } from "./width.js";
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
  return drawLayout(input, engine, layoutWork(options.signal), options);
}

/** One draw, sharing the caller's budget even on the last narrow pass. */
export async function drawLayout(
  input: unknown,
  engine: LayoutEngine,
  work: ReturnType<typeof layoutWork>,
  options: LayoutOptions = {},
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
  options: LayoutOptions,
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

async function resolveAtWidth(
  map: SourceMap,
  engine: LayoutEngine,
  measurer: Measurer,
  options: LayoutOptions & ReturnType<typeof layoutWork>,
): Promise<ResolvedMap> {
  const existing = await resolveExistingAtWidth(map, engine, measurer, options);
  let { resolved, hints, routes } = existing;
  if (existing.naturalHints && hints.some(({ kind }) => kind === "free")) {
    const { restoreNarrowFree } = await import("./place-free.js");
    ({ resolved, hints, routes } = await restoreNarrowFree(
      map,
      existing,
      existing.naturalHints,
      resolveExistingAtWidth,
      [engine, measurer, options],
    ));
  }
  if (routes) {
    const { sketch } = existing;
    const selected = sketch
      ? (await import("./finish-sketch-request.js")).finishDrawing(
          routes,
          resolved,
          measurer,
          options.widthEm,
          sketch,
        )
      : (await import("./finish-routes.js")).finishDrawing(routes, resolved);
    resolved = selected.resolved;
    hints = mergeUnsupportedHints(hints, selected.hints);
    validateDrawing(map, resolved, asPlacer(engine).name);
  }
  options.check();
  if (hints.length) options.onUnsupportedHints?.(hints);
  return resolved;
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
    onUnsupportedHints: (items: readonly UnsupportedHint[]) => {
      hints = items;
    },
  };
  let current = await resolveSource(map, engine, measurer, collect);
  let resolved = current.resolved;
  let naturalHints: readonly UnsupportedHint[] | undefined;
  const widthEm = options.widthEm;
  if (widthEm !== undefined && needsWidthPass(resolved, widthEm)) {
    const { atMeasuredWidth } = await import("./width-identity.js");
    naturalHints = hints;
    hints = [];
    current = await resolveSource(
      map,
      engine,
      atMeasuredWidth(measurer, resolved, widthEm),
      collect,
      { measurer, widthEm },
    );
    resolved = refineMeasuredAnnotations(
      current.resolved,
      atWidth(measurer, current.resolved, widthEm),
    );
  }
  return { ...current, resolved, hints, naturalHints };
}
