import type { RunFile } from "../../../schema/playwright-run.js";
import type { DraftRules } from "../../../schema/playwright-rules.js";
import { parse } from "../../parser.js";
import { lex } from "../../parser/tokens.js";
import { print } from "../../print/index.js";
import { capitalized, dslText, nameStem } from "./names.js";
import { stateSteps, type StateStep } from "./states.js";

/** Gives every arrow of the drawing its own operation. */
class Operations {
  private readonly names = new Map<string, string>();
  private readonly taken = new Set(["page", "target", "next"]);

  name(arrow: string) {
    const known = this.names.get(arrow);
    if (known) return known;
    let stem = nameStem(arrow.replace(" +", " and "), "action");
    if (lex(stem).tokens[0]?.kind !== "name") stem = `do${capitalized(stem)}`;
    let name = stem;
    for (let i = 2; this.taken.has(name); i++) name = stem + i;
    this.taken.add(name);
    this.names.set(arrow, name);
    return name;
  }

  declarations() {
    return [...this.names].flatMap(([arrow, name]) => [
      `arrow ${name} ${dslText(arrow)}`,
      `op ${name}(target: Page, next: text) { effect target.shows := next }`,
    ]);
  }
}

export function overlaps(steps: StateStep[]) {
  const count = steps.reduce((total, step) => total + (step.beside ?? 0), 0);
  const text =
    count && `${count} check${count === 1 ? "" : "s"} ran beside an action`;
  return { count, text };
}

function comments(run: RunFile, steps: StateStep[]) {
  const { count, text } = overlaps(steps);
  return [
    `// Playwright test ${dslText(run.title)} (${run.status}). A box is what the test checks, an arrow is what it does before.`,
    steps.some((step) => step.uncertain) &&
      "// Boxes with a number in brackets can be the same state. The test does not say so.",
    text &&
      `// ${text}. Is an await missing? The ${count === 1 ? "note names it" : "notes name them"}.`,
    steps.some(({ state }) => /^After: /.test(state)) &&
      "// The test does not check a box that begins with After.",
    !run.pageRequests &&
      "// Page requests were not recorded. Enable the recordRequests fixture to include them.",
    run.unrecorded &&
      `// The run also has ${run.unrecorded} mouse ${run.unrecorded === 1 ? "gesture" : "gestures"} without a target.`,
  ].filter(Boolean);
}

const stepSource = (step: StateStep, operation: string) =>
  [
    `step ${dslText(step.title)}: ${operation}(page, ${dslText(step.state)})`,
    step.actual && `actual ${dslText(step.actual)}`,
    step.note && `note ${dslText(step.note)}`,
  ]
    .filter(Boolean)
    .join(" ");

export function makeDraft(run: RunFile, rules: DraftRules = {}): string {
  return drawSteps(run, stateSteps(run.events, rules));
}

export function drawSteps(run: RunFile, steps: StateStep[]) {
  if (!steps.length)
    return [...comments(run, steps), "// No test events to draw.", ""].join(
      "\n",
    );
  const operations = new Operations();
  const body = steps.map((step) =>
    stepSource(step, operations.name(step.arrow)),
  );
  const { state } = steps.at(-1)!;
  const end = run.status === "passed" ? state : `Expected: ${state}`;
  return print(
    parse(
      [
        ...comments(run, steps),
        "entity Page { shows: text }",
        "look Page shape rounded",
        "page: Page",
        ...operations.declarations(),
        `scenario ${dslText(run.title)} {`,
        "view states page",
        "show none",
        ...body,
        `end ${dslText(end)} { page.shows == ${dslText(state)} }`,
        "}",
        "",
      ].join("\n"),
    ),
  );
}
