import { byDrawing } from "./drawing-cache.js";
import { nodeTextId, type NodeTextMeasurer } from "./occupied-extent.js";
import { pairFact, type DrawingFacts, type PairFact } from "./route-facts.js";
import {
  brokenConstraints,
  screenDrawing,
  type Policy,
} from "./screen-drawing.js";
import { lineGap } from "./stages/contacts.js";
import { rectGap } from "./stages/plane.js";
import type { Contact } from "./stages/quality.js";

/** Use the same variant ids as the viewport. The arrow's own ports are
 * allowed through its endpoint's extent, just as in channel routing. */
function sketchPairs(
  { shapes, judge }: DrawingFacts["input"],
  text: NodeTextMeasurer,
) {
  const contacts: Contact[] = [];
  for (const { id } of shapes.nodes)
    text(id).forEach(({ box }, i) => {
      const a = nodeTextId(id, i);
      for (const n of shapes.nodes)
        if (n.id !== id)
          judge(contacts, a, `node:${n.id}`, rectGap(box, n.box));
      for (const edge of shapes.edges)
        if (edge.from !== id && edge.to !== id)
          judge(contacts, a, `line:${edge.id}`, lineGap(edge, box));
    });
  return contacts.map((c) => pairFact("contact", c));
}

interface SketchDrawing {
  raw: DrawingFacts;
  refined: () => DrawingFacts;
  text: NodeTextMeasurer;
}

/** Boxes, node text and routes are fixed across annotation refinement.
 * Keep these pairs local to sketches. Other stages can share the route cache. */
export function sketchScreen<T extends object>(
  original: T,
  draw: (item: T) => SketchDrawing,
  base: Policy,
  annotations?: Policy,
) {
  const pairs = new WeakMap<DrawingFacts["map"], PairFact[]>();
  const policy = { ...base, sketchPairs: pairs };
  const refinement = annotations && { ...annotations, sketchPairs: pairs };
  const read = byDrawing((item: T) => {
    const { raw, refined, text } = draw(item);
    const fixed = sketchPairs(raw.input, text);
    const add = (facts: DrawingFacts) => {
      pairs.set(facts.map, fixed);
      return facts;
    };
    let final: DrawingFacts;
    return { raw: add(raw), refined: () => (final ??= add(refined())) };
  });
  const engine = read(original);
  const safe = (incumbent: T, candidate: T) => {
    const before = read(incumbent);
    const after = read(candidate);
    return (
      screenDrawing(after.raw, [before.raw, engine.raw], policy).safe &&
      (!refinement ||
        screenDrawing(
          after.refined(),
          [before.refined(), engine.refined()],
          refinement,
        ).safe)
    );
  };
  safe.feasible = (item: T) =>
    !brokenConstraints(read(item).raw, policy).length;
  return safe;
}
