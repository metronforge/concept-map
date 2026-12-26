import type { ResolvedMap } from "@metronforge/concept-map";
import { viewport } from "../schema/viewport.js";
import { drawLayout } from "./layout.js";
import {
  deferRepair,
  layoutWork,
  narrowWidthEm,
  type LayoutPassOptions,
  type RouteRepair,
} from "./work.js";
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
  let repair: RouteRepair | undefined;
  const draw = (pass: LayoutPassOptions = {}) =>
    drawLayout(input, engine, work, {
      ...pass,
      [deferRepair]: (last) => (repair = last),
    });
  const resize = async (previous: ResolvedMap) => {
    // Give resize events a turn before starting another synchronous solve.
    await new Promise<void>((resume) => setTimeout(resume, 0));
    return draw({
      measureLabel: atWidth(fontTableMeasurer, previous, widthEm),
      [narrowWidthEm]: widthEm,
    });
  };
  const finish = async (drawing: ResolvedMap) => {
    const finished = (await repair?.()) ?? drawing;
    work.check();
    return finished;
  };
  return converge(await draw(), widthEm, resize, finish);
}

/** The previous viewport determines the next draw's text floor. Only a drawing
 * at a stable size is finished; if finishing changes that size, go on. */
export async function converge(
  natural: ResolvedMap,
  widthEm: number,
  draw: (previous: ResolvedMap) => Promise<ResolvedMap>,
  finish = async (drawing: ResolvedMap) => drawing,
): Promise<ResolvedMap | undefined> {
  const size = (drawing: ResolvedMap) => viewport(drawing.viewBox)[2] / widthEm;
  const start = size(natural);
  let previous = natural;
  if (start <= 10.5) {
    previous = await finish(natural);
    if (size(previous) <= 10.5) return previous;
  }
  for (let step = 0; step < 6; step++) {
    const current = size(previous);
    const stable = (drawing: ResolvedMap) =>
      Math.abs(size(drawing) - current) / current < 0.02;
    previous = await draw(previous);
    if (size(previous) > 1.5 * start) return undefined;
    if (!stable(previous)) continue;
    previous = await finish(previous);
    if (stable(previous)) return previous;
  }
  return undefined;
}
