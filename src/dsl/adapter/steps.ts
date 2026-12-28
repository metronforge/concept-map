import type { StepTrace } from "../interpreter.js";
import { operationLabel } from "../presentation.js";
import { slug, unique, type Builder, type MapStep } from "./builder.js";

/** Step text allows `code`, *em* and **strong**; escape those marks in user text. */
function escapeInline(text: string): string {
  return text.replace(/[\\*`]/g, (c) => `\\${c}`);
}

function stepText(
  builder: Builder,
  step: StepTrace,
  changes: readonly string[],
  isLast: boolean,
  end: string | undefined,
): string {
  const parts = [
    changes.length === 0
      ? "Nothing changes."
      : `${escapeInline(changes.join("; "))}.`,
  ];
  if (step.refused !== undefined) {
    const reason = escapeInline(builder.refusalReason(step));
    parts.unshift(`Refused: ${reason}${reason.endsWith("…") ? "" : "."}`);
  }
  if (step.outcome !== undefined)
    parts.push(`Outcome: *${escapeInline(step.outcome)}*.`);
  if (step.actual !== undefined) {
    const expected =
      step.refused === undefined
        ? operationLabel(builder.program, step.op)
        : "refused";
    parts.push(
      `**Expected:** ${escapeInline(step.outcome ?? expected)}. **Actual:** ${escapeInline(step.actual)}.`,
    );
  }
  if (step.note !== undefined) parts.push(`*${escapeInline(step.note)}*`);
  if (isLast && end !== undefined)
    parts.push(`Reached **${escapeInline(end)}**.`);
  return parts.join(" ");
}

export function edgeLabel(step: StepTrace): string {
  if (step.refused !== undefined) return `${step.op} refused`;
  return step.outcome === undefined ? step.op : `${step.op} / ${step.outcome}`;
}

export function baseStep(
  builder: Builder,
  step: StepTrace,
  ids: Set<string>,
  isLast: boolean,
  end?: string,
): MapStep {
  const changes = builder.describe(step.changes);
  return {
    id: unique(slug(step.label), ids),
    title: step.label,
    text: stepText(builder, step, changes, isLast, end),
    show: [],
    current: [],
    edges: [],
    log: changes,
    ...(step.details !== undefined
      ? { deeper: [{ title: step.details, href: `#${slug(step.details)}` }] }
      : {}),
  };
}

/** The player numbers the first use of each arrow automatically. */
export function repeatBadges(steps: readonly MapStep[]) {
  const seen = new Set<string>();
  const badges: { edge: string; step: string }[] = [];
  for (const step of steps) {
    for (const edge of new Set(step.edges)) {
      if (seen.has(edge)) badges.push({ edge, step: step.id });
      else seen.add(edge);
    }
  }
  return badges;
}
