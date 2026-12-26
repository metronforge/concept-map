import type { ScenarioDecl, ScenarioItem, Step } from "./ast.js";
import { DslModelError, DslScenarioError } from "./errors.js";

/** @beta @experimental */
export interface FlatStep extends Step {
  readonly lane?: string;
}

/** Numbers index the scenario's steps. Each parallel block has its own label scope.
 * @beta
 * @experimental
 */
export type OrderItem = number | { readonly lanes: readonly Order[] };
/** @beta @experimental */
export type Order = readonly OrderItem[];

/** @beta @experimental */
export interface FlatScenario extends Omit<ScenarioDecl, "items"> {
  readonly steps: readonly FlatStep[];
  /** Only scenarios with waits need to keep lane boundaries until execution. */
  readonly order?: Order;
}

function invalidWait(scenario: string, step: Step, message: string): never {
  throw new DslModelError(
    message,
    step.span,
    { scenario, step: step.label },
    { code: "invalid-wait" },
  );
}

function validateWaits(
  scenario: string,
  lanes: readonly Order[],
  steps: readonly FlatStep[],
): void {
  // Only referenced labels must be unique. Null marks an ambiguous target.
  const labels = new Map<string, FlatStep | null>();
  const waits: { step: FlatStep; label: string }[] = [];
  for (const lane of lanes) {
    for (const item of lane) {
      if (typeof item !== "number") continue;
      const step = steps[item]!;
      labels.set(step.label, labels.has(step.label) ? null : step);
      for (const label of step.after ?? []) waits.push({ step, label });
    }
  }
  for (const { step, label } of waits)
    checkWait(scenario, step, label, labels.get(label));
}

function checkWait(
  scenario: string,
  step: FlatStep,
  label: string,
  target: FlatStep | null | undefined,
): void {
  if (target === undefined) {
    invalidWait(
      scenario,
      step,
      `after refers to unknown step label "${label}" in this parallel block`,
    );
  }
  if (target === null) {
    invalidWait(
      scenario,
      step,
      `after "${label}" requires a unique label in this parallel block`,
    );
  }
  if (target.lane === step.lane) {
    invalidWait(
      scenario,
      step,
      `after "${label}" must name a step in another lane`,
    );
  }
}

function expand(
  scenario: string,
  items: readonly ScenarioItem[],
  steps: FlatStep[],
  lane?: string,
): Order {
  const order: OrderItem[] = [];
  for (const item of items) {
    switch (item.kind) {
      case "step":
        if (item.after && lane === undefined) {
          invalidWait(scenario, item, "after is only allowed inside a lane");
        }
        order.push(steps.length);
        steps.push(lane === undefined ? item : { ...item, lane });
        break;
      case "repeat":
        for (let i = 0; i < item.times; i++)
          order.push(...expand(scenario, item.items, steps, lane));
        break;
      case "parallel": {
        const lanes = item.lanes.map((lane) =>
          expand(scenario, lane.items, steps, lane.actor),
        );
        validateWaits(scenario, lanes, steps);
        order.push({ lanes });
        break;
      }
    }
  }
  return order;
}

export function flattenScenario(
  s: ScenarioDecl,
  retainOrder?: true,
): FlatScenario {
  const { items, ...rest } = s;
  const steps: FlatStep[] = [];
  const order = expand(s.name, items, steps);
  if (order.every((item) => typeof item === "number"))
    return { ...rest, steps };
  const scenario = { ...rest, steps, order };
  if (retainOrder || steps.some((step) => step.after)) return scenario;
  // Keep the existing flat representation when the order is unconditional.
  return { ...rest, steps: [...executionOrder(scenario)] };
}

/** Yield one step or one wait per turn. A wait leaves the lane at the same step. */
function* laneSteps(
  s: FlatScenario,
  order: Order,
  done: Set<string>,
): Generator<FlatStep | { waiting: FlatStep }> {
  for (const item of order) {
    if (typeof item !== "number") {
      yield* interleave(s, item.lanes);
      continue;
    }
    const step = s.steps[item]!;
    while (step.after?.some((label) => !done.has(label)))
      yield { waiting: step };
    done.add(step.label);
    yield step;
  }
}

function* interleave(
  s: FlatScenario,
  lanes: readonly Order[],
): Generator<FlatStep> {
  const done = new Set<string>();
  const queues = lanes.map((lane) => laneSteps(s, lane, done));
  while (true) {
    let moved = false;
    const waiting: FlatStep[] = [];
    for (const queue of queues) {
      const next = queue.next();
      if (next.done) continue;
      if ("waiting" in next.value) waiting.push(next.value.waiting);
      else {
        yield next.value;
        moved = true;
      }
    }
    if (moved) continue;
    if (!waiting.length) return;
    const labels = waiting.map((step) => `"${step.label}"`).join(", ");
    throw new DslScenarioError(
      s.name,
      undefined,
      `lanes wait for each other: ${labels}`,
      waiting[0]!.span,
      { code: "lane-deadlock" },
    );
  }
}

export function* executionOrder(s: FlatScenario): Generator<FlatStep> {
  if (!s.order) {
    yield* s.steps;
    return;
  }
  for (const item of s.order) {
    if (typeof item === "number") yield s.steps[item]!;
    else yield* interleave(s, item.lanes);
  }
}
