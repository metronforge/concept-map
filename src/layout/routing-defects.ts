import type { ResolvedMap, SourceMap } from "../schema.js";
import type { CheckOptions, Contact } from "./stages/quality.js";
import { routePairs, routingFacts, type DrawingFacts } from "./route-facts.js";
import { screenDrawing, routingPolicy, type Policy } from "./screen-drawing.js";

type Prepared = [
  policy: Policy,
  before: Parameters<typeof screenDrawing>[1],
  after: DrawingFacts,
];
type Maps = [
  source: SourceMap | ResolvedMap,
  before: ResolvedMap,
  after: ResolvedMap,
  options?: CheckOptions,
  afterOptions?: CheckOptions,
];

function prepared(input: Prepared | Maps): input is Prepared {
  return "pairs" in input[2];
}

/** Inspectors reuse the engine facts across retries and take the whole
 * decision. The map form preserves the original contact-only diagnostics. */
export function newRoutingDefects(
  ...input: Prepared
): ReturnType<typeof screenDrawing>;
export function newRoutingDefects(...input: Maps): Contact[];
export function newRoutingDefects(...input: Prepared | Maps) {
  if (prepared(input)) {
    const [policy, before, after] = input;
    return screenDrawing(after, before, policy);
  }
  const [source, before, after, options = {}, afterOptions = options] = input;
  const reference = routingFacts(source, before, options);
  return screenDrawing(routingFacts(source, after, afterOptions), [reference], {
    ...routingPolicy,
    pairs: routePairs,
    tolerance: afterOptions.tolerance ?? 0.1,
  }).contacts;
}
