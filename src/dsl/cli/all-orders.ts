import { DslScenarioError } from "../errors.js";
import {
  reachedEnd,
  runStep,
  scenarioFault,
  withContext,
} from "../interpreter.js";
import { RuleFault } from "../interpreter/rules.js";
import type { State } from "../interpreter/values.js";
import type { FlatScenario, Program } from "../program.js";
import { afterCandidates, available, orderGraph } from "./order-graph.js";
import { OrderMachine, startState, stateKey } from "./order-state.js";

export const ORDER_LIMIT = 50_000;
interface Visit {
  done: bigint;
  state: State;
  parent?: Visit;
  via?: number;
  depth: number;
}
type Failure = { order: number[]; error: DslScenarioError; step?: number };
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

function failedVisit(
  visit: Visit,
  step: number | undefined,
  error: unknown,
): Failure {
  if (!(error instanceof DslScenarioError)) throw error;
  const order = step === undefined ? [] : [step];
  for (let node: Visit | undefined = visit; node; node = node.parent)
    if (node.via !== undefined) order.push(node.via);
  return { order: order.reverse(), error, step };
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
      { code: "no-end" },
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

function nextSteps(
  machine: OrderMachine,
  scenario: FlatScenario,
  visit: Visit,
  needs: readonly (readonly number[])[],
  ends: Set<string>,
): number[] {
  if (visit.depth !== needs.length)
    return available(needs, (index) => includes(visit.done, index), scenario);
  ends.add(finish(machine, scenario, visit));
  return [];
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
      for (const index of nextSteps(machine, scenario, visit, needs, ends)) {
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
      return { ...result, failure: failedVisit(visit, next, error) };
    }
  }
  return { ...result, complete: true };
}

function findAfter(
  machine: OrderMachine,
  scenario: FlatScenario,
  start: State,
  graph: ReturnType<typeof orderGraph>,
  failure: Failure,
  limit: Limit,
): Result["after"] {
  for (const candidate of afterCandidates(
    scenario,
    graph,
    failure.order,
    failure.step,
  )) {
    if (limit.remaining === 0) return undefined;
    const { step, prerequisite } = candidate;
    const trial = graph.needs.map((parents, index) =>
      index === step ? [...parents, prerequisite] : parents,
    );
    if (explore(machine, scenario, start, trial, limit).complete)
      return candidate;
  }
}

export function allOrders(
  program: Program,
  scenario: FlatScenario,
  budget = ORDER_LIMIT,
): Result {
  const machine = new OrderMachine(program);
  const start = withContext(scenario, undefined, () =>
    startState(machine, scenario),
  );
  if (start instanceof RuleFault)
    return {
      complete: false,
      visited: 1,
      ends: new Set(),
      failure: { order: [], error: scenarioFault(scenario, undefined, start) },
    };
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
          result.failure,
          limit,
        ),
      }
    : result;
}
