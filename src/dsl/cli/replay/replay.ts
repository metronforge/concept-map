import type { RunFile } from "../../../schema/playwright-run.js";
import type { ReplayLinks } from "../../../schema/playwright-links.js";
import { flattenScenario } from "../../lanes.js";
import { parse } from "../../parser.js";
import { print } from "../../print/index.js";
import { scenario as printScenario } from "../../print/scenario.js";
import type { Program } from "../../program.js";
import { dslText, escapedText } from "../draft/names.js";
import { checkReplay } from "./check.js";
import { planReplay } from "./plan.js";

function template(program: Program, name?: string) {
  const chosen =
    name === undefined
      ? program.scenarios.length === 1
        ? program.scenarios[0]
        : undefined
      : program.scenarios.find((scenario) => scenario.name === name);
  if (chosen) return chosen;
  const names = program.scenarios
    .map((scenario) => JSON.stringify(scenario.name))
    .join(", ");
  if (!names) throw new Error("the process has no scenarios");
  const problem =
    name === undefined
      ? "choose a scenario with --scenario"
      : `unknown scenario ${JSON.stringify(name)}`;
  throw new Error(`${problem}. Available scenarios: ${names}`);
}

function scenarioSource(
  selected: ReturnType<typeof template>,
  plan: ReturnType<typeof planReplay>,
  title: string,
  use: string,
) {
  const ends = plan.stopped
    ? [
        {
          label: `Stopped at ${plan.stopped.label}`,
          conditions: [{ kind: "boolean" as const, value: true, text: "true" }],
          span: { ...selected.span },
        },
      ]
    : selected.ends;
  return print(
    parse(
      `use ${dslText(use)}\n\n${printScenario({
        ...selected,
        name: escapedText(`Run: ${title}`),
        items: plan.steps.map(({ step }) => step),
        ends,
        span: { ...selected.span },
      })}\n`,
    ),
  );
}

export function makeReplay(
  program: Program,
  run: RunFile,
  links: ReplayLinks,
  use: string,
  name?: string,
) {
  const selected = template(program, name);
  const plan = planReplay(program, selected, run, links);
  const unused = plan.unused
    ? [`Skipped ${plan.unused} unused ${plan.unused === 1 ? "rule" : "rules"}.`]
    : [];
  if (plan.report.length)
    return { ok: false, report: [...plan.report, ...unused] };
  const source = scenarioSource(selected, plan, run.title, use);
  const replay = flattenScenario(parse(source, "<replay>").scenarios[0]!);
  const result = checkReplay(program, replay, plan.steps, selected.span);
  if ("error" in result)
    return {
      source,
      ok: false,
      report: [
        `FAIL  ${result.error}`,
        ...(plan.stopped
          ? [`Test failed at ${plan.stopped.description}.`]
          : []),
        ...unused,
      ],
    };
  const count = plan.steps.length;
  const summary = `ok    ${count} ${count === 1 ? "step" : "steps"} -> ${result.end} (${plan.hidden} ${plan.hidden === 1 ? "event" : "events"} hidden)`;
  const report = [summary];
  if (plan.stopped)
    report.push(
      `Test failed at ${plan.stopped.description}. The process allowed everything before it.`,
    );
  return { source, ok: true, report: [...report, ...unused] };
}
