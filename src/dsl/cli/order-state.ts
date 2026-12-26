/// <reference types="node" />
import { initialize } from "../interpreter.js";
import { RuleFault } from "../interpreter/rules.js";
import type { FlatScenario } from "../program.js";
import { Machine } from "../interpreter/evaluation.js";
import { isSet, type State, type Val } from "../interpreter/values.js";

export class OrderMachine extends Machine {
  restore(state: State): void {
    this.state = structuredClone(state);
  }
}

function keyValue(value: Val): string {
  if (typeof value === "number")
    return `number ${Object.is(value, -0) ? "-0" : String(value)}`;
  if (isSet(value)) return JSON.stringify(value.set.map(keyValue).sort());
  return JSON.stringify(value);
}

export function stateKey(state: State): string {
  return JSON.stringify(
    Object.keys(state)
      .sort()
      .map((name) => [
        name,
        Object.keys(state[name]!)
          .sort()
          .map((property) => [property, keyValue(state[name]![property]!)]),
      ]),
  );
}

export function startState(machine: OrderMachine, scenario: FlatScenario) {
  try {
    return initialize(machine, scenario);
  } catch (error) {
    if (error instanceof RuleFault) return error;
    throw error;
  }
}
