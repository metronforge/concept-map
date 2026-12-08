import type { Budget } from "./budget.js";
import { array, arrayLength, field, record } from "./input.js";
import { replayLinear } from "./proof-linear.js";
import type { Evidence, Retain } from "./proof-receipt.js";
import { admit } from "./proof-work.js";
import { allowed } from "./resource-values.js";
import {
  branchScopeSlots,
  locateConjunct,
  withAlternative,
  type LocatedConjunct,
  type Scope,
} from "./scope.js";

interface CaseFrame {
  readonly scope: Scope;
  readonly location: LocatedConjunct;
  readonly input: readonly unknown[];
  readonly count: number;
  readonly checked: { scope: Scope; evidence: Evidence }[];
}

interface Task {
  readonly scope: Scope;
  readonly raw: unknown;
}

interface Replay {
  readonly budget: Budget;
  readonly retain: Retain;
  readonly stack: CaseFrame[];
}

function openCase(state: Replay, task: Task): CaseFrame | Evidence | undefined {
  const { budget, retain } = state;
  admit(() => budget.charge({ proofSteps: 1 }));
  const proof = record(task.raw);
  const kind = field(proof, "kind");
  if (kind === "linear")
    return replayLinear(budget, task.scope, field(proof, "terms"), retain);
  if (kind !== "false" && kind !== "split") return undefined;
  retain(1);
  const address = field(proof, "address");
  const found = locateConjunct(task.scope, address, () =>
    allowed(admit(() => budget.charge({ booleanNodes: 1, work: 1 }))),
  );
  if (found.kind !== "allowed" || !found.value) return undefined;
  const location = found.value;
  if (kind === "false")
    return location.node.kind === "false"
      ? Object.freeze({ kind: "false", premise: location.node })
      : undefined;
  if (location.node.kind !== "or") return undefined;
  const input = array(field(proof, "cases"));
  const count = arrayLength(input);
  if (count !== location.node.children.length) return undefined;
  return { scope: task.scope, location, input, count, checked: [] };
}

function nextCase(state: Replay, frame: CaseFrame): Task {
  admit(() => state.budget.charge({ branchVisits: 1, proofSteps: 1 }));
  state.retain(branchScopeSlots + 1);
  const index = frame.checked.length;
  return {
    scope: withAlternative(frame.location, index),
    raw: field(frame.input, index),
  };
}

function covering(frame: CaseFrame): Evidence {
  return Object.freeze({
    kind: "logical-cover",
    disjunction: frame.location.node,
    cases: Object.freeze(frame.checked),
  });
}

function complete(
  state: Replay,
  scope: Scope,
  evidence: Evidence,
): Task | Evidence {
  while (state.stack.length > 0) {
    const parent = state.stack.at(-1)!;
    parent.checked.push(Object.freeze({ scope, evidence }));
    if (parent.checked.length < parent.count) return nextCase(state, parent);
    state.stack.pop();
    evidence = covering(parent);
    // The next parent must retain the scope on which this cover was replayed.
    scope = parent.scope;
  }
  return evidence;
}

/** Check an addressed positive case tree against the expected original scope. */
export function replayLogical(
  budget: Budget,
  scope: Scope,
  raw: unknown,
  retain: Retain,
): Evidence | undefined {
  const state: Replay = { budget, retain, stack: [] };
  let task: Task = { scope, raw };
  for (;;) {
    const current = openCase(state, task);
    if (!current) return undefined;
    let evidence: Evidence;
    if (!("input" in current)) {
      evidence = current;
    } else if (current.count === 0) {
      evidence = covering(current);
    } else {
      state.stack.push(current);
      task = nextCase(state, current);
      continue;
    }
    const following = complete(state, task.scope, evidence);
    if (!("raw" in following)) return following;
    task = following;
  }
}
