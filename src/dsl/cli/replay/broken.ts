import type { Step } from "../../ast.js";
import { escapedText } from "../draft/names.js";
import type { LinkedStep } from "./linked-step.js";
import type { planReplay } from "./plan.js";

function refused({ step, state }: LinkedStep): Step {
  const { outcome, ...call } = step;
  const actual =
    step.actual ??
    (outcome ? `outcome ${outcome}` : (state ?? "The run did this step"));
  return { ...call, refused: true, actual: escapedText(actual) };
}

export function brokenSource(
  { steps, missing }: ReturnType<typeof planReplay>,
  index: number | undefined,
  checked: (items: Step[], label: string) => string | undefined,
) {
  if (index === -1) return; // The scenario failed at its start.
  const prefix = steps.slice(0, index).map((link) => link.step);
  const broken = index === undefined ? undefined : steps[index];
  if (broken && !broken.step.refused) {
    const source = checked(
      [...prefix, refused(broken)],
      `Refused: ${broken.step.label}`,
    );
    if (source) return source;
  }
  if (!broken && missing?.expected) {
    const source = checked(
      [...prefix, missing.expected],
      "The process has no such step",
    );
    if (source) return source;
  }
  const title = broken?.step.label ?? missing?.title;
  return checked(
    prefix,
    title === undefined
      ? "The test finished, but the process did not"
      : `Stopped before ${title}`,
  );
}
