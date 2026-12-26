import { DslScenarioError } from "../errors.js";
import {
  initialize,
  reachedEnd,
  runStep,
  withContext,
} from "../interpreter.js";
import type { State } from "../interpreter/values.js";
import type { FlatScenario, Program } from "../program.js";
import { orderGraph } from "./order-graph.js";
import { OrderMachine, stateKey } from "./order-state.js";

export const ORDER_LIMIT = 50_000;
interface Visit {
  done: bigint;
  state: State;
  parent?: Visit;
  via?: number;
  depth: number;
}
type Failure = { order: number[]; error: DslScenarioError };
type Limit = { remaining: number };
type Result = {
  complete: boolean;
  visited: number;
  ends: Set<string>;
  failure?: Failure;
  after?: { step: number; prerequisite: number };
};

const bit = (index: number) => 1n << BigInt(index);
const includes = (done: bigint, index: number) => (done & bit(index)) !== 0n;

function prefix(last: Visit, next?: number): number[] {
  const order = next === undefined ? [] : [next];
  for (let visit: Visit | undefined = last; visit; visit = visit.parent)
    if (visit.via !== undefined) order.push(visit.via);
  return order.reverse();
}

function finish(
  machine: OrderMachine,
  scenario: FlatScenario,
  visit: Visit,
): string {
  machine.restore(visit.state);
  const end = withContext(scenario, undefined, () =>
    reachedEnd(machine, scenario),
  );
  if (end === undefined)
    throw new DslScenarioError(
      scenario.name,
      undefined,
      "no end state declared",
      scenario.span,
    );
  return end;
}

function expand(
  machine: OrderMachine,
  scenario: FlatScenario,
  visit: Visit,
  index: number,
): Visit {
  machine.restore(visit.state);
  const step = scenario.steps[index]!;
  const next = withContext(scenario, step, () =>
    runStep(machine, step, visit.depth),
  );
  return {
    state: next.state,
    done: visit.done | bit(index),
    depth: visit.depth + 1,
    via: index,
    parent: visit,
  };
}

function visitKey(visit: Visit): string {
  return `${visit.done.toString(16)}:${stateKey(visit.state)}`;
}

function explore(
  machine: OrderMachine,
  scenario: FlatScenario,
  start: State,
  needs: readonly (readonly number[])[],
  limit: Limit,
): Result {
  const root = { done: 0n, state: start, depth: 0 };
  const queue: Visit[] = [root];
  const known = new Set([visitKey(root)]);
  const ends = new Set<string>();
  const result = { complete: false, visited: 0, ends };
  if (limit.remaining === 0) return result;
  result.visited++;
  limit.remaining--;
  for (let position = 0; position < queue.length; position++) {
    const visit = queue[position]!;
    let next: number | undefined;
    try {
      if (visit.depth === needs.length)
        ends.add(finish(machine, scenario, visit));
      else
        for (const index of available(needs, visit, scenario)) {
          next = index;
          const child = expand(machine, scenario, visit, index);
          const key = visitKey(child);
          if (known.has(key)) continue;
          if (limit.remaining === 0) return result;
          limit.remaining--;
          result.visited++;
          known.add(key);
          queue.push(child);
        }
    } catch (error) {
      if (!(error instanceof DslScenarioError)) throw error;
      return { ...result, failure: { order: prefix(visit, next), error } };
    }
  }
  return { ...result, complete: true };
}

function available(
  needs: readonly (readonly number[])[],
  visit: Visit,
  scenario: FlatScenario,
): number[] {
  const ready = needs.flatMap((parents, index) =>
    !includes(visit.done, index) &&
    parents.every((parent) => includes(visit.done, parent))
      ? [index]
      : [],
  );
  if (ready.length) return ready;
  const waiting = scenario.steps.filter(
    (_, index) => !includes(visit.done, index),
  );
  throw new DslScenarioError(
    scenario.name,
    undefined,
    `lanes wait for each other: ${waiting.map((step) => JSON.stringify(step.label)).join(", ")}`,
    waiting[0]?.span,
  );
}

function findAfter(
  machine: OrderMachine,
  scenario: FlatScenario,
  start: State,
  { needs, peers }: ReturnType<typeof orderGraph>,
  order: readonly number[],
  limit: Limit,
): Result["after"] {
  const done = new Set<number>();
  for (const step of order) {
    done.add(step);
    for (const prerequisite of peers(step)) {
      if (limit.remaining === 0) return undefined;
      if (done.has(prerequisite)) continue;
      const trial = needs.map((parents, index) =>
        index === step ? [...parents, prerequisite] : parents,
      );
      if (explore(machine, scenario, start, trial, limit).complete)
        return { step, prerequisite };
    }
  }
}

export function allOrders(
  program: Program,
  scenario: FlatScenario,
  budget = ORDER_LIMIT,
): Result {
  const machine = new OrderMachine(program);
  const start = withContext(scenario, undefined, () =>
    initialize(machine, scenario),
  );
  const graph = orderGraph(scenario);
  const limit = { remaining: budget };
  const result = explore(machine, scenario, start, graph.needs, limit);
  return result.failure
    ? {
        ...result,
        after: findAfter(
          machine,
          scenario,
          start,
          graph,
          result.failure.order,
          limit,
        ),
      }
    : result;
}
