import type { ResolvedMap, SourceMap } from "../schema.js";
import type { Measurer } from "./ports.js";
import { routingFacts, pairFact, pairId } from "./route-facts.js";
import { checkConstraints } from "./stages/constraints.js";
import { crossingPairs } from "./stages/contacts.js";
import { sharedSegments } from "./stages/shared-segments.js";
import { occupiedExtents } from "./occupied-extent.js";
import { nodeTextContacts } from "./node-text-contacts.js";
import { nodeTextVariants } from "./node-text-variants.js";
import { positionedNodeText } from "./stages/positioned-node-text.js";
import { TEXT } from "./stages/drawn.js";
import { viewportFromExtents } from "./stages/viewport-check.js";

/** Fixed nodes keep their ink across annotation refinement. Keep one
 * positioned measurement for each nonempty variant used by checkNodeText. */
function scenarioText(map: ResolvedMap, measurer: Measurer) {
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

/** Complete the routing facts only where joint proposals also need text
 * and crossings. Reuse the checker shapes for every contact. */
export function drawingFacts(
  source: SourceMap | ResolvedMap,
  map: ResolvedMap,
  measurer: Measurer,
  text = scenarioText(map, measurer),
) {
  const facts = routingFacts(
    source,
    map,
    { measureLabel: measurer },
    checkConstraints,
  );
  const { shapes, judge } = facts.input;
  const extents = occupiedExtents(map, TEXT, text);
  for (const c of nodeTextContacts(shapes, judge, extents))
    facts.pairs.push(pairFact("ink", c));
  return {
    ...facts,
    text,
    measurer,
    shared: sharedSegments(map, TEXT, facts.input.tolerance).map((s) => ({
      ...s,
      id: pairId("shared", s.a, s.b),
    })),
    viewport: viewportFromExtents(map, shapes, extents).filter((id) =>
      id.startsWith("node-text:"),
    ),
    crossings: crossingPairs(shapes).count,
  };
}
