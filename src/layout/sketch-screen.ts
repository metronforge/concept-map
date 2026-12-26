import { byDrawing } from "./drawing-cache.js";
import { nodeTextId, type NodeTextMeasurer } from "./occupied-extent.js";
import {
  attachmentContacts,
  pairFact,
  type DrawingFacts,
  type PairFact,
} from "./route-facts.js";
import {
  brokenConstraints,
  screenDrawing,
  type Policy,
} from "./screen-drawing.js";
import { lineGap } from "./stages/contacts.js";
import { rectGap } from "./stages/plane.js";

/** Use the same variant ids as the viewport. The arrow's own ports are
 * allowed through its endpoint's extent, just as in channel routing. */
function sketchPairs(raw: DrawingFacts, text: NodeTextMeasurer) {
  const { shapes, judge } = raw.input;
  const contacts = attachmentContacts(raw);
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

/** Refinement moves arrow annotations only. Measure contacts against
 * node text and attachments once for both passes over the same paths. */
export function sketchScreen<T extends object>(
  original: T,
  draw: (item: T) => SketchDrawing,
  base: Policy,
  annotations?: Policy,
) {
  const { fixed, pairs, read } = sketchFacts(draw);
  const policy = { ...base, pairs };
  const refinement = annotations && { ...annotations, pairs };
  const engine = read(original);
  const safe = (incumbent: T, candidate: T, hardReference?: T) => {
    const before = read(incumbent);
    const after = read(candidate);
    const hard = hardReference && read(hardReference);
    const raw = passes(after.raw, before.raw, engine.raw, policy, hard?.raw);
    return (
      raw &&
      (!refinement ||
        passes(
          after.refined(),
          before.refined(),
          engine.refined(),
          refinement,
          hard?.refined(),
        ))
    );
  };
  safe.fixed = (item: T) => fixed.get(read(item).raw.map)!;
  safe.feasible = (item: T) =>
    !brokenConstraints(read(item).raw, policy).length;
  return safe;
}

function passes(
  after: DrawingFacts,
  before: DrawingFacts,
  engine: DrawingFacts,
  policy: Policy,
  hardReference?: DrawingFacts,
) {
  return screenDrawing(
    after,
    [before, engine],
    hardReference ? { ...policy, hardReference } : policy,
  ).safe;
}

function sketchFacts<T extends object>(draw: (item: T) => SketchDrawing) {
  const fixed = new WeakMap<DrawingFacts["map"], PairFact[]>();
  const pairs = (facts: DrawingFacts) =>
    facts.pairs.concat(fixed.get(facts.map)!);
  const read = byDrawing((item: T) => {
    const { raw, refined, text } = draw(item);
    const extra = sketchPairs(raw, text);
    const add = (facts: DrawingFacts) => {
      fixed.set(facts.map, extra);
      return facts;
    };
    let final: DrawingFacts;
    return { raw: add(raw), refined: () => (final ??= add(refined())) };
  });
  return { fixed, pairs, read };
}
