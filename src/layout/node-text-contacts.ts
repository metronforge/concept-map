import type { occupiedExtents } from "./occupied-extent.js";
import {
  labelContacts,
  numberBoxContacts,
  type Judge,
} from "./stages/contacts.js";
import type { Drawn } from "./stages/drawn.js";

/** Only the node boxes differ here. Avoid judging the paths and all other
 * annotation pairs again. Keep the attachment rectangles intact for routes. */
export function nodeTextContacts(
  shapes: Drawn,
  judge: Judge,
  extents: ReturnType<typeof occupiedExtents>,
) {
  const occupied = {
    ...shapes,
    nodes: Object.entries(extents).map(([id, extent]) => ({
      id,
      box: extent.box,
    })),
  };
  return [
    ...labelContacts(occupied, judge, true).boxes,
    ...numberBoxContacts(occupied, judge),
  ];
}
