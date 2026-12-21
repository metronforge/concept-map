import type { ResolvedMap, SourceMap } from "../schema.js";
import type { CheckOptions, Contact } from "./stages/quality.js";
import type { RouteDefect } from "./stages/edge-routes.js";
import { contactInputs } from "./stages/contact-inputs.js";
import { crossingPairs, lineAttachmentContacts } from "./stages/contacts.js";
import { occupiedExtents, type OccupiedExtent } from "./occupied-extent.js";
import { contactLists, pairReport } from "./stages/hard-check.js";
import { labelsInPanel } from "./stages/presentation.js";
import { reportDistance } from "./stages/report-distance.js";
import { checkConstraints } from "./stages/constraints.js";
import { constraintName } from "./hints.js";

type Kind = "contact" | "overlap" | "route" | "ink";

export interface PairFact {
  id: string;
  kind: Kind;
  /** Original signed depth in em. Positive means covered or detached. */
  depth: number;
  /** The contact today's routing comparison sees, with its original band. */
  contact: Contact;
}

export const pairId = (kind: string, a: string, b: string) =>
  kind + JSON.stringify([a, b].sort());

export function pairFact(
  kind: Kind,
  contact: Contact,
  depth = -contact.gap,
): PairFact {
  return { id: pairId(kind, contact.a, contact.b), kind, contact, depth };
}

function contactFact(c: Contact) {
  const contact = { ...c, gap: reportDistance(c.gap) };
  if (c.uncertainty) contact.uncertainty = reportDistance(c.uncertainty);
  return pairFact("contact", contact, -c.gap);
}

function routeFact(route: RouteDefect) {
  const b = `line:${route.edge}`;
  if (route.kind === "penetrates")
    return pairFact(
      "route",
      {
        a: `node:${route.node}`,
        b,
        band: "defect",
        gap: -reportDistance(route.depth),
      },
      route.depth,
    );
  // A detached end is judged by identity alone today. Keep its actual distance.
  const end = route.kind === "detached" ? `:${route.end}` : "";
  return pairFact(
    "route",
    {
      a: `route:${route.kind}${end}`,
      b,
      band: "defect",
      gap: 0,
    },
    route.kind === "detached" ? route.gap : 0,
  );
}

/** Public reports name repeats by step. Individual passes need distinct ids. */
function repeats(map: ResolvedMap, input: ReturnType<typeof contactInputs>) {
  const { shapes } = input;
  shapes.steps = shapes.steps.filter((s) => !s.id.startsWith("repeat:"));
  map.scenarios.forEach((s, i) => {
    s.repeatBadges?.forEach((b, j) => {
      shapes.steps.push({ id: `repeat:${i}:${j}:${b.step}`, at: b.at });
    });
  });
}

const exact = (em: number) => em;

function constraintFacts(source: SourceMap | ResolvedMap, map: ResolvedMap) {
  return checkConstraints(source, map).map((c) => ({
    verdict: c,
    id: "constraint:" + (c.kind === "lanes" ? c.kind : constraintName(c)),
  }));
}

/** Collect once from the checker's shapes, prior to rounding for the report. */
export function routingFacts(
  source: SourceMap | ResolvedMap,
  map: ResolvedMap,
  options: CheckOptions = {},
  constraints = constraintFacts(source, map),
) {
  const input = contactInputs(source, map, options, exact);
  repeats(map, input);
  const report = pairReport(map, input, [], exact);
  const pairs = contactLists(report).flat().map(contactFact);
  for (const { pair, box } of report.overlaps)
    pairs.push(
      pairFact("overlap", {
        a: `node:${pair[0]}`,
        b: `node:${pair[1]}`,
        band: "defect",
        gap: -Math.min(box[2], box[3]) / input.size,
      }),
    );
  pairs.push(...report.routes.map(routeFact));
  // Only a defect between text and a line could need the panel. Reuse
  // the fixed drawing's presentation choice across references and retries.
  const panelPairs =
    report.labels.lines.some((c) => c.band === "defect") &&
    labelsInPanel(map, report)
      ? new Set(
          input.shapes.labels.map(({ id }) =>
            pairId("contact", `label:${id}`, `line:${id}`),
          ),
        )
      : undefined;
  return { map, input, pairs, constraints, panelPairs };
}
export type DrawingFacts = ReturnType<typeof routingFacts> & {
  crossings?: number;
  crossingReport?: ReturnType<typeof crossingPairs>;
  viewport?: string[];
};

/** Reuse the measured extents on joint sketches. Only the circles
 * matter here, so route inspection needs no node-text measurements. */
export function attachmentContacts({
  map,
  input,
  extents = occupiedExtents(map, input.size),
}: DrawingFacts & { extents?: Record<string, OccupiedExtent> }) {
  return lineAttachmentContacts(input.shapes, input.judge, extents);
}

export function attachmentPairs(facts: DrawingFacts) {
  return attachmentContacts(facts).map((c) => pairFact("contact", c));
}

/** Keep the public report and the route cache free of internal contacts. */
export function routePairs(facts: DrawingFacts) {
  return facts.pairs.concat(attachmentPairs(facts));
}

/** Refinement moves annotations only. Reuse the verdicts and crossing count
 * for the fixed boxes and paths, including a count of zero. */
export function routesWithCrossings(
  source: SourceMap | ResolvedMap,
  map: ResolvedMap,
  options: CheckOptions,
  fixed?: DrawingFacts,
) {
  const facts = routingFacts(source, map, options, fixed?.constraints);
  const crossingReport =
    fixed?.crossingReport ?? crossingPairs(facts.input.shapes);
  return { ...facts, crossings: crossingReport.count, crossingReport };
}

/** Hiding the SVG label group leaves every other measured shape in place.
 * Screen the same geometry without any contacts involving the hidden text. */
export function withoutLabels(facts: DrawingFacts): DrawingFacts {
  const pairs = facts.pairs.filter(
    ({ contact: { a, b } }) =>
      !a.startsWith("label:") && !b.startsWith("label:"),
  );
  return { ...facts, pairs, panelPairs: undefined };
}
