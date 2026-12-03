type Sizes = Record<string, readonly [number, number]>;

/** Measurements are rounded up to the grid, as the relation solver does. */
export const ticks = (value: number): number => {
  const rounded = Math.ceil(value * 64);
  if (!Number.isSafeInteger(rounded))
    throw new RangeError("Relation measurements must fit the exact 1/64 grid");
  return rounded;
};

/** Keep both dimensions, including the one not used on the proof axis. */
export function measuredSizes(
  boxes: Readonly<Record<string, readonly number[]>>,
): Sizes {
  return Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => [
      id,
      [ticks(box[2]), ticks(box[3])],
    ]),
  );
}

export function checkMeasurements(
  boxes: Readonly<Record<string, readonly number[]>>,
  sizes: Sizes,
): boolean {
  if (!sizes || Object.keys(sizes).length !== Object.keys(boxes).length)
    return false;
  return Object.entries(boxes).every(([id, box]) => {
    const size = sizes[id];
    return (
      Array.isArray(size) &&
      size.length === 2 &&
      size[0] === ticks(box[2]) &&
      size[1] === ticks(box[3])
    );
  });
}
