import { orderChannels } from "../../../src/layout/route/channel-order.js";
import {
  sharedBends,
  linkedGroups,
} from "../../../src/layout/route/channel-bends.js";

type Group = ReturnType<typeof orderChannels>[number];
type Bend = ReturnType<typeof sharedBends>[number];
type Rule = { before: number; after: number };

function rulesFor(
  index: number,
  groups: Group[],
  bends: Bend[],
  assigned: Map<number, number[]>,
) {
  const rules: Rule[] = [...groups[index].constraints];
  for (const bend of bends) {
    const sides = [bend.horizontal, bend.vertical];
    const own = sides.find((side) => side.group === index);
    if (!own) continue;
    const other = sides.find((side) => side !== own)!;
    const order = assigned.get(other.group);
    if (!order) continue;
    const [a, b] = other.segments;
    const forward = order.indexOf(a) < order.indexOf(b) === bend.sameOrder;
    const [before, after] = forward
      ? own.segments
      : [...own.segments].reverse();
    rules.push({ before, after });
  }
  return rules;
}

function* orders(
  remaining: number[],
  rules: Rule[],
  prefix: number[] = [],
): Generator<number[]> {
  if (!remaining.length) {
    yield prefix;
    return;
  }
  for (const at of remaining) {
    if (rules.some((r) => r.after === at && remaining.includes(r.before)))
      continue;
    yield* orders(
      remaining.filter((i) => i !== at),
      rules,
      [...prefix, at],
    );
  }
}

function solve(
  component: number[],
  groups: Group[],
  bends: Bend[],
  assigned = new Map<number, number[]>(),
): number[][] | null {
  const index = component[assigned.size];
  if (index === undefined) return component.map((i) => assigned.get(i)!);
  const group = groups[index];
  const rules = rulesFor(index, groups, bends, assigned);
  for (const order of orders(
    group.segments.map((_, i) => i),
    rules,
  )) {
    assigned.set(index, order);
    const result = solve(component, groups, bends, assigned);
    if (result) return result;
    assigned.delete(index);
  }
  return null;
}

/** Joint fixed-run orders, without moving routes. */
export function coupleChannels(routes: Parameters<typeof orderChannels>[0]) {
  const groups = orderChannels(routes),
    bends = sharedBends(groups);
  const components = linkedGroups(groups, bends).map((component) => ({
    groups: component,
    orders: component.some((i) => groups[i].order === null)
      ? null
      : solve(component, groups, bends),
  }));
  return { groups, bends, components };
}

function relaxedOrders(component: number[], groups: Group[], bends: Bend[]) {
  const relaxed = groups.map((group) => ({
    ...group,
    constraints: [] as Group["constraints"],
  }));
  let result = solve(component, relaxed, bends);
  if (!result) return null;
  // Compatible endpoint demands come first. Otherwise an opposite join can
  // consume the only feasible order and discard an unrelated safe branch.
  const demands = (["low", "high"] as const).flatMap((end) =>
    component.flatMap((index) =>
      groups[index].constraints
        .filter((r) => r.end === end)
        .map((rule) => ({
          index,
          rule,
          opposed: groups[index].constraints.some(
            (r) => r.before === rule.after && r.after === rule.before,
          ),
        })),
    ),
  );
  demands.sort((a, b) => Number(a.opposed) - Number(b.opposed));
  for (const { index, rule } of demands) {
    relaxed[index].constraints.push(rule);
    const candidate = solve(component, relaxed, bends);
    if (candidate) result = candidate;
    else relaxed[index].constraints.pop();
  }
  return result;
}

/** Pure track orders with mandatory shared bends. Opposite endpoint demands
 * are relaxed after compatible demands in stable low/high order.
 * Incompatible bends remain a refusal.
 * No routes are moved, and this is not a geometric clearance guarantee. */
export function consistentChannels(
  routes: Parameters<typeof orderChannels>[0],
) {
  const result = coupleChannels(routes);
  return {
    ...result,
    components: result.components.map((component) => ({
      ...component,
      orders:
        component.orders ??
        relaxedOrders(component.groups, result.groups, result.bends),
    })),
  };
}
