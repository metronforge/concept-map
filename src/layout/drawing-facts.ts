import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { routesWithCrossings, pairFact, pairId } from "./route-facts.js";
import { sharedSegments } from "./stages/shared-segments.js";
import { occupiedExtents } from "./occupied-extent.js";
import { nodeTextContacts } from "./node-text-contacts.js";
import { nodeTextVariants } from "./node-text-variants.js";
import { positionedNodeText } from "./stages/positioned-node-text.js";
import { TEXT } from "./stages/drawn.js";
import { lineAttachmentContacts } from "./stages/contacts.js";
import { boxOverlaps } from "./stages/node-overlaps.js";
import { viewportFromExtents } from "./stages/viewport-check.js";

/** Fixed nodes keep their ink across annotation refinement. Keep one
 * positioned measurement for each nonempty variant used by checkNodeText. */
export function scenarioText(map: ResolvedMap, measurer: Measurer) {
  const measure = measurer.measure.bind(measurer);
  const bounds = new Map(
    Object.keys(map.nodes).map((node) => [
      node,
      nodeTextVariants(map, node).map((variant) => ({
        ...positionedNodeText(map, variant, TEXT, measure),
        ...variant,
        id: "text" + JSON.stringify([node, variant.scenario, variant.kind]),
      })),
    ]),
  );
  return (node: string) => bounds.get(node)!;
}

/** Complete the routing facts where joint proposals also need text.
 * Reuse the checker shapes for every contact. */
export function jointFacts(
  source: SourceMap | ResolvedMap,
  map: ResolvedMap,
  measurer: Measurer,
  text = scenarioText(map, measurer),
) {
  const facts = routesWithCrossings(source, map, { measureLabel: measurer });
  const { shapes, judge } = facts.input;
  const extents = occupiedExtents(map, TEXT, text);
  const occupied = Object.entries(extents).map(([id, { box }]) => ({
    id,
    box,
  }));
  for (const c of nodeTextContacts(shapes, judge, occupied))
    facts.pairs.push(pairFact("ink", c));
  return {
    ...facts,
    text,
    measurer,
    occupied,
    extents,
    viewport: viewportFromExtents(map, shapes, extents).filter((id) =>
      id.startsWith("node-text:"),
    ),
  };
}

/** Diagnostics share the inputs of the joint screen but are not scored. */
export function drawingFacts(...args: Parameters<typeof jointFacts>) {
  const facts = jointFacts(...args);
  const { map } = facts;
  return {
    ...facts,
    // Keep the extra pair scan off the path that only screens candidates.
    get occupiedOverlaps() {
      return boxOverlaps(facts.occupied);
    },
    lineAttachments: lineAttachmentContacts(
      facts.input.shapes,
      facts.input.judge,
      facts.extents,
    ).map((c) => pairFact("contact", c)),
    shared: sharedSegments(map, TEXT, facts.input.tolerance).map((s) => ({
      ...s,
      id: pairId("shared", s.a, s.b),
    })),
  };
}
