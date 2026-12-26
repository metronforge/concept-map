import { solvePairs } from "./channel-pairs.js";
import { orderChannels } from "./channel-order.js";
import { sharedBends, linkedGroups } from "./channel-bends.js";

type Group = ReturnType<typeof orderChannels>[number];
type Bend = ReturnType<typeof sharedBends>[number];
type Routes = Parameters<typeof orderChannels>[0];
type Step = Parameters<typeof solvePairs>[3];
export const channelStepLimit = 1_000_000;
const exhausted = Symbol();

function coupled(
  routes: Routes,
  relax: boolean,
  meter?: (steps: number) => void,
) {
  const groups = orderChannels(routes);
  const bends = sharedBends(groups);
  const components = linkedGroups(groups, bends).map((component) => ({
    groups: component,
    orders: componentOrder(component, groups, bends, relax, meter),
  }));
  return { groups, bends, components };
}

function componentOrder(
  component: number[],
  groups: Group[],
  bends: Bend[],
  relax: boolean,
  meter?: (steps: number) => void,
) {
  let steps = 0;
  const step = (count = 1) => {
    steps += count;
    if (steps > channelStepLimit) throw exhausted;
  };
  try {
    const strict = component.some((i) => groups[i].order === null)
      ? null
      : solvePairs(component, groups, bends, step);
    return (
      strict ?? (relax ? relaxedOrders(component, groups, bends, step) : null)
    );
  } catch (error) {
    if (error !== exhausted) throw error;
    return null;
  } finally {
    meter?.(Math.min(steps, channelStepLimit));
  }
}

/** Joint fixed-run orders, without moving routes. */
export function coupleChannels(routes: Routes) {
  return coupled(routes, false);
}

function relaxedOrders(
  component: number[],
  groups: Group[],
  bends: Bend[],
  step: Step,
) {
  step(groups.length);
  const relaxed = groups.map((group) => ({
    ...group,
    constraints: [] as Group["constraints"],
  }));
  let result = solvePairs(component, relaxed, bends, step);
  if (!result) return null;
  const demands = endpointDemands(component, groups, step);
  for (const { index, rule } of demands) {
    relaxed[index].constraints.push(rule);
    const candidate = solvePairs(component, relaxed, bends, step);
    if (candidate) result = candidate;
    else relaxed[index].constraints.pop();
  }
  return result;
}

/** Compatible demands come first in stable low/high order. */
function endpointDemands(component: number[], groups: Group[], step: Step) {
  const compatible: { index: number; rule: Group["constraints"][number] }[] =
    [];
  const opposed: typeof compatible = [];
  const pairs = component.map((index) => {
    const { segments, constraints } = groups[index];
    step(1 + constraints.length);
    return new Set(
      constraints.map((r) => r.before * segments.length + r.after),
    );
  });
  for (const end of ["low", "high"] as const)
    for (const [at, index] of component.entries()) {
      const { segments, constraints } = groups[index];
      step(1 + constraints.length);
      for (const rule of constraints) {
        if (rule.end !== end) continue;
        const target = pairs[at].has(rule.after * segments.length + rule.before)
          ? opposed
          : compatible;
        target.push({ index, rule });
      }
    }
  return compatible.concat(opposed);
}

/** Pure track orders with mandatory shared bends. Opposite endpoint demands
 * are relaxed after compatible demands in stable low/high order.
 * Incompatible bends remain a refusal.
 * No routes are moved, and this is not a geometric clearance guarantee. */
export function consistentChannels(
  routes: Routes,
  meter?: (steps: number) => void,
) {
  return coupled(routes, true, meter);
}
