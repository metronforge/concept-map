import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Drawn } from "./stages/drawn.js";
import { contactInputs } from "./stages/contact-inputs.js";
import { contactLists, hardReport } from "./stages/hard-check.js";
import type { CheckOptions, Contact } from "./stages/quality.js";
import { isVisitContact } from "./stages/visit-contacts.js";

/** New hard contacts after routing, identified individually rather than by
 * total count. Required constraints are checked separately by the caller.
 * Endpoint boxes use the public route verdicts (attachment and penetration).
 */
export function newRoutingDefects(
  source: SourceMap | ResolvedMap,
  before: ResolvedMap,
  after: ResolvedMap,
  options: CheckOptions = {},
  afterOptions: CheckOptions = options,
): Contact[] {
  const existing = new Set(routingContacts(source, before, options).map(key));
  return routingContacts(source, after, afterOptions).filter(
    (contact) => !existing.has(key(contact)),
  );
}

const key = ({ a, b }: Contact) => JSON.stringify([a, b].sort());

function routingContacts(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options: CheckOptions,
): Contact[] {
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
  // Overlapping boxes are hard defects too; a candidate must not add them.
  for (const { pair, box } of report.overlaps)
    contacts.push({
      a: `node:${pair[0]}`,
      b: `node:${pair[1]}`,
      band: "defect",
      // Contact gaps are in em, like every other contact.
      gap: -Math.min(box[2], box[3]) / input.size,
    });
  // Endpoint attachment and penetration use the public route verdicts.
  for (const route of report.routes)
    contacts.push({
      a:
        route.kind === "penetrates"
          ? `node:${route.node}`
          : `route:${route.kind}${route.kind === "detached" ? `:${route.end}` : ""}`,
      b: `line:${route.edge}`,
      band: "defect",
      gap: route.kind === "penetrates" ? -route.depth : 0,
    });
  return contacts.filter((contact) => contact.band === "defect");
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
