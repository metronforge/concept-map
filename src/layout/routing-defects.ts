import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Drawn } from "./stages/drawn.js";
import { contactInputs } from "./stages/contact-inputs.js";
import { contactLists, hardReport } from "./stages/hard-check.js";
import type { CheckOptions, Contact } from "./stages/quality.js";
import { isVisitContact } from "./stages/visit-contacts.js";

/** New hard contacts after routing, identified individually rather than by
 * total count, and existing ones that got deeper: a pair counts again when its
 * gap falls by more than the tolerance plus both measurement allowances.
 * Arrow text that the new drawing shows in the panel is not on the map, so
 * how deep its old contacts went does not matter there.
 * Required constraints are checked separately by the caller. Endpoint boxes
 * use the public route verdicts (attachment and penetration).
 */
export function newRoutingDefects(
  source: SourceMap | ResolvedMap,
  before: ResolvedMap,
  after: ResolvedMap,
  options: CheckOptions = {},
  afterOptions: CheckOptions = options,
): Contact[] {
  const existing = deepest(routingContacts(source, before, options).contacts);
  const tolerance = afterOptions.tolerance ?? 0.1;
  const now = routingContacts(source, after, afterOptions);
  return now.contacts.filter((contact) => {
    const was = existing.get(key(contact));
    if (!was) return true;
    if (now.panel && [contact.a, contact.b].some(isLabel)) return false;
    return worse(was, contact, tolerance);
  });
}

const key = ({ a, b }: Contact) => JSON.stringify([a, b].sort());
const isLabel = (id: string) => id.startsWith("label:");

/** The deepest contact of each pair; gaps are in em, negative when covered. */
function deepest(contacts: Contact[]): Map<string, Contact> {
  const out = new Map<string, Contact>();
  for (const contact of contacts) {
    const known = out.get(key(contact));
    if (!known || contact.gap < known.gap) out.set(key(contact), contact);
  }
  return out;
}

function worse(before: Contact, after: Contact, tolerance: number): boolean {
  const allowance =
    tolerance + (before.uncertainty ?? 0) + (after.uncertainty ?? 0);
  return after.gap < before.gap - allowance;
}

function routingContacts(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options: CheckOptions,
): { contacts: Contact[]; panel: boolean } {
  const input = contactInputs(source, resolved, options);
  distinguishRepeats(input.shapes, resolved);
  const report = hardReport(source, resolved, input);
  // A route comparison judges only what candidates could already be judged
  // on: visit numbers against boxes and other numbers are reported by
  // check(), but they change with the displayed text size, which placement
  // candidates do not yet reserve room for.
  const contacts = contactLists(report)
    .flat()
    .filter((contact) => !isVisitContact(contact));
  contacts.push(
    ...overlapContacts(report, input.size),
    ...routeContacts(report),
  );
  const defects = contacts.filter((contact) => contact.band === "defect");
  // Any arrow-text defect moves the arrow text to the panel, as
  // chooseLabelPresentation() decides for a fixed drawing.
  return {
    contacts: defects,
    panel: defects.some((contact) => [contact.a, contact.b].some(isLabel)),
  };
}

/** Overlapping boxes are hard defects too; a candidate must not add them.
 * Contact gaps are in em, like every other contact. */
function overlapContacts(
  report: ReturnType<typeof hardReport>,
  size: number,
): Contact[] {
  return report.overlaps.map(({ pair, box }) => ({
    a: `node:${pair[0]}`,
    b: `node:${pair[1]}`,
    band: "defect",
    gap: -Math.min(box[2], box[3]) / size,
  }));
}

/** Endpoint attachment and penetration use the public route verdicts. */
function routeContacts(report: ReturnType<typeof hardReport>): Contact[] {
  return report.routes.map((route) => ({
    a:
      route.kind === "penetrates"
        ? `node:${route.node}`
        : `route:${route.kind}${route.kind === "detached" ? `:${route.end}` : ""}`,
    b: `line:${route.edge}`,
    band: "defect",
    gap: route.kind === "penetrates" ? -route.depth : 0,
  }));
}

/** The report names repeats by step; comparison needs each badge's identity. */
function distinguishRepeats(shapes: Drawn, resolved: ResolvedMap): void {
  shapes.steps = shapes.steps.filter((step) => !step.id.startsWith("repeat:"));
  resolved.scenarios.forEach((scenario, i) => {
    scenario.repeatBadges?.forEach((badge, j) => {
      shapes.steps.push({ id: `repeat:${i}:${j}:${badge.step}`, at: badge.at });
    });
  });
}
