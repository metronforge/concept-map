import type { ResolvedMap } from "../schema.js";
import { occupiedExtents, type NodeTextMeasurer } from "./occupied-extent.js";
import { labelContacts, stepContacts, type Judge } from "./stages/contacts.js";
import { TEXT, type Drawn } from "./stages/drawn.js";
import { isVisitContact } from "./stages/visit-contacts.js";

/** Annotation contacts with the same occupied nodes used by placement.
 * Keep attachment boxes intact for route and public hard-report checks. */
export function nodeTextContacts(
  map: ResolvedMap,
  shapes: Drawn,
  judge: Judge,
  text: NodeTextMeasurer,
) {
  const occupied = {
    ...shapes,
    nodes: Object.entries(occupiedExtents(map, TEXT, text)).map(
      ([id, extent]) => ({ id, box: extent.box }),
    ),
  };
  return [
    ...labelContacts(occupied, judge).boxes,
    ...stepContacts(occupied, judge).boxes,
  ].filter((contact) => contact.band === "defect" && !isVisitContact(contact));
}
