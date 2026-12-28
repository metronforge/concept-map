import type { Span } from "../../ast.js";
import {
  diagnosticDetails,
  isDslError,
  type DslError,
  type ErrorContext,
} from "../../errors.js";
import {
  initialize,
  reachedEnd,
  runStep,
  withContext,
} from "../../interpreter.js";
import { Machine } from "../../interpreter/evaluation.js";
import type { FlatScenario, Program } from "../../program.js";
import { validate } from "../../validation.js";
import { eventDescription, type LinkedStep } from "./linked-step.js";

const location = (span: Span) => `${span.file}:${span.line}:${span.column}`;

function describe(error: DslError, fallback: Span, generated: string) {
  const span = (error.data as ErrorContext).span;
  const { message } = diagnosticDetails(error);
  if (/\bdeclared at [^\n]+:\d+:\d+\b/.test(message)) return message;
  return `${message}, ${location(span?.file !== undefined && span.file !== generated ? span : fallback)}`;
}

function failure(
  error: unknown,
  program: Program,
  scenario: FlatScenario,
  original: Span,
  link?: LinkedStep,
) {
  if (!isDslError(error)) throw error;
  if (!link) return describe(error, original, scenario.span.file);
  const op = program.ops.find(({ name }) => name === link.step.op);
  const description = describe(error, op?.span ?? original, scenario.span.file);
  const from =
    link.rule === undefined
      ? "automatic link"
      : `step ${JSON.stringify(link.rule)}`;
  return `${eventDescription(link.event, link.number)} (${from}): ${description}`;
}

function validateReplay(
  program: Program,
  scenario: FlatScenario,
  links: LinkedStep[],
  original: Span,
) {
  try {
    validate({ ...program, scenarios: [scenario] });
  } catch (error) {
    if (!isDslError(error)) throw error;
    const span = (error.data as ErrorContext).span;
    const index = span
      ? scenario.steps.findLastIndex(
          (step) => step.span.file === span.file && step.span.line <= span.line,
        )
      : -1;
    return {
      index,
      error: failure(error, program, scenario, original, links[index]),
    };
  }
}

export function checkReplay(
  program: Program,
  scenario: FlatScenario,
  links: LinkedStep[],
  original: Span,
) {
  const validation = validateReplay(program, scenario, links, original);
  if (validation) return validation;
  const machine = new Machine(program);
  try {
    withContext(scenario, undefined, () => initialize(machine, scenario));
  } catch (error) {
    return {
      index: -1,
      error: `at the start: ${failure(error, program, scenario, original)}`,
    };
  }
  for (const [index, step] of scenario.steps.entries()) {
    try {
      withContext(scenario, step, () => runStep(machine, step, index));
    } catch (error) {
      return {
        index,
        error: failure(error, program, scenario, original, links[index]),
      };
    }
  }
  return checkEnd(machine, program, scenario, original);
}

function checkEnd(
  machine: Machine,
  program: Program,
  scenario: FlatScenario,
  original: Span,
) {
  try {
    const end = withContext(scenario, undefined, () =>
      reachedEnd(machine, scenario),
    );
    if (end !== undefined) return { end };
    return {
      error: `the test finished, but the process did not declare an end, ${location(original)}`,
    };
  } catch (error) {
    return {
      error: `the test finished, but the process did not: ${failure(error, program, scenario, original)}`,
    };
  }
}
