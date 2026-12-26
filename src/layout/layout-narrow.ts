import type { ResolvedMap } from "@metronforge/concept-map";
import { viewport } from "../schema/viewport.js";
import { drawLayout } from "./layout.js";
import { layoutWork, narrowWidthEm } from "./work.js";
import { fontTableMeasurer } from "./measure.js";
import type { LayoutEngine, LayoutOptions } from "./types.js";
import { atWidth } from "./width.js";

// Available in both Node and browsers. The core does not require DOM types.
declare function setTimeout(callback: () => void, delay: number): unknown;

/** Try at most six resizes and return only a drawing measured at a stable
 * text size. A failed convergence test leaves the natural layout available. */
export async function layoutNarrow(
  input: unknown,
  engine: LayoutEngine,
  widthEm: number,
  options: Pick<LayoutOptions, "signal"> = {},
): Promise<ResolvedMap | undefined> {
  const work = layoutWork(options.signal);
  work.check();
  if (!Number.isFinite(widthEm) || widthEm <= 0)
    throw new Error("widthEm must be a finite positive number");
  const natural = await drawLayout(input, engine, work);
  return converge(natural, widthEm, async (previous) => {
    // Give resize events a turn before starting another synchronous solve.
    await new Promise<void>((resume) => setTimeout(resume, 0));
    return drawLayout(input, engine, work, {
      measureLabel: atWidth(fontTableMeasurer, previous, widthEm),
      [narrowWidthEm]: widthEm,
    });
  });
}

/** The previous viewport determines the next draw's text floor. */
export async function converge(
  natural: ResolvedMap,
  widthEm: number,
  draw: (previous: ResolvedMap) => Promise<ResolvedMap>,
): Promise<ResolvedMap | undefined> {
  const size = (drawing: ResolvedMap) => viewport(drawing.viewBox)[2] / widthEm;
  const start = size(natural);
  if (start <= 10.5) return natural;
  let previous = natural;
  for (let step = 0; step < 6; step++) {
    const current = size(previous);
    const drawing = await draw(previous);
    const next = size(drawing);
    if (next > 1.5 * start) return undefined;
    if (Math.abs(next - current) / current < 0.02) return drawing;
    previous = drawing;
  }
  return undefined;
}
