import type { Step } from "../../ast.js";
import { brokenSource } from "./broken.js";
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
  items: Step[],
  title: string,
  use: string,
  label?: string,
) {
  const ends = label
    ? [
        {
          label,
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
        items,
        ends,
        span: { ...selected.span },
      })}\n`,
    ),
  );
}

function replayFile(
  program: Program,
  selected: ReturnType<typeof template>,
  plan: ReturnType<typeof planReplay>,
  title: string,
  use: string,
) {
  const check = (items: Step[], label?: string) => {
    const view = items.length
      ? selected
      : {
          ...selected,
          view: "states" as const,
          viewOf: selected.viewOf ?? program.instances.map((i) => i.name),
        };
    const source = scenarioSource(view, items, title, use, label);
    const scenario = flattenScenario(parse(source, "<replay>").scenarios[0]!);
    return {
      source,
      ...checkReplay(program, scenario, plan.steps, selected.span),
    };
  };
  const stop = plan.stopped;
  const result = check(
    plan.steps.map((link) => link.step),
    stop && `Stopped ${stop.after ? "after" : "at"} ${stop.label}`,
  );
  if (!plan.missing && !("error" in result)) return result;
  const index = "index" in result ? result.index : undefined;
  const source = brokenSource(plan, index, (items, label) => {
    const candidate = check(items, label);
    return "error" in candidate ? undefined : candidate.source;
  });
  return { ...result, source };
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
  if (plan.report.length && !plan.missing)
    return { ok: false, report: [...plan.report, ...unused] };
  const result = replayFile(program, selected, plan, run.title, use);
  const { source } = result;
  if (plan.missing) return { source, ok: false, report: plan.report };
  const stop = plan.stopped;
  const failure =
    stop &&
    (stop.after
      ? `Test failed after ${stop.description}. The failure itself was not recorded.`
      : `Test failed at ${stop.description}.`);
  if ("error" in result)
    return {
      source,
      ok: false,
      report: [
        `FAIL  ${result.error}`,
        ...(failure ? [failure] : []),
        ...unused,
      ],
    };
  const count = plan.steps.length;
  const summary = `ok    ${count} ${count === 1 ? "step" : "steps"} -> ${result.end} (${plan.hidden} ${plan.hidden === 1 ? "event" : "events"} hidden)`;
  const report = [summary];
  if (failure)
    report.push(`${failure} The process allowed everything before it.`);
  return { source, ok: true, report: [...report, ...unused] };
}
