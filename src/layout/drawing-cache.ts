/** A single measurement pass may revisit the same engine or winning drawing.
 * Keep the cache local to that pass, so another width measures afresh. */
export function byDrawing<T extends object, U extends object>(
  read: (drawing: T) => U,
) {
  const cache = new WeakMap<T, U>();
  return (drawing: T) => {
    let entry = cache.get(drawing);
    if (!entry) cache.set(drawing, (entry = read(drawing)));
    return entry;
  };
}
