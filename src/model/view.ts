/** All lengths here are pixels of the drawing at its natural size. */
export interface Size {
  width: number;
  height: number;
}
export interface Region extends Size {
  x: number;
  y: number;
}

/** A drawing that needs no more than this reduction is shown whole. */
const WHOLE = 0.8;
/** Text in a step never gets smaller than this part of its natural size. */
const SMALLEST = 0.6;

/** The bounds of some boxes with a margin, limited to the drawing. */
export function boundsOf(
  boxes: Region[],
  margin: number,
  drawing: Size,
): Region | undefined {
  if (!boxes.length) return;
  const x = Math.max(0, Math.min(...boxes.map((b) => b.x)) - margin);
  const y = Math.max(0, Math.min(...boxes.map((b) => b.y)) - margin);
  const right = Math.max(...boxes.map((b) => b.x + b.width)) + margin;
  const bottom = Math.max(...boxes.map((b) => b.y + b.height)) + margin;
  return {
    x,
    y,
    width: Math.max(0, Math.min(drawing.width, right) - x),
    height: Math.max(0, Math.min(drawing.height, bottom) - y),
  };
}

const ratio = (frame: Size, size: Size) =>
  Math.min(1, frame.width / size.width, frame.height / size.height);

/** The scale of the drawing. Without regions the whole drawing is shown.
 * All steps of a scenario share one scale, so that neither the text nor the
 * height of the frame changes between them. A step that cannot fit does not
 * make the others smaller. */
export function viewScale(drawing: Size, frame: Size, regions?: Size[]) {
  const whole = ratio(frame, drawing);
  if (!regions || whole >= WHOLE) return whole;
  const scales = regions
    .map((region) => ratio(frame, region))
    .filter((scale) => scale >= SMALLEST);
  return scales.length ? Math.min(...scales) : SMALLEST;
}

interface Axis {
  start: number;
  size: number;
}

/** The scroll offset on one axis, in the pixels of the scaled drawing.
 * A region that is already visible does not move. A region that cannot fit
 * gives way to the first current node. */
export function viewOffset(
  region: Axis,
  node: Axis,
  offset: number,
  frame: number,
  drawing: number,
) {
  const fits = region.size <= frame + 0.5;
  if (
    fits &&
    region.start >= offset - 0.5 &&
    region.start + region.size <= offset + frame + 0.5
  )
    return offset;
  const target = fits ? region : node;
  const centred = target.start + (target.size - frame) / 2;
  return Math.max(0, Math.min(drawing - frame, centred));
}
