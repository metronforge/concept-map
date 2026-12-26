import type { Drawn } from "./drawn.js";
import type { Judge } from "./contacts.js";
import { reportDistance } from "./report-distance.js";

/** Only call a measured contact clear or defective if its entire interval is. */
export function judgeContacts(
  shapes: Pick<Drawn, "labels">,
  size: number,
  margin: number,
  tolerance: number,
  distance = reportDistance,
): Judge {
  const errors = new Map(
    shapes.labels.map((label) => [`label:${label.id}`, label.uncertainty]),
  );
  return (list, a, b, gap) => {
    const uncertainty = (errors.get(a) ?? 0) + (errors.get(b) ?? 0);
    // +Infinity is the gap to an empty shape (a path with no segment): clear.
    if (Number.isNaN(gap) || gap === -Infinity || !Number.isFinite(uncertainty))
      throw new RangeError(`check: contact of ${a} and ${b} is not finite`);
    if (gap - uncertainty >= margin) return;
    list.push({
      a,
      b,
      band: gap + uncertainty < -tolerance ? "defect" : "tight",
      gap: distance(gap / size),
      ...(uncertainty ? { uncertainty: distance(uncertainty / size) } : {}),
    });
  };
}
