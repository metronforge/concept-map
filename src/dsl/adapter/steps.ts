import type { StepTrace } from "../interpreter.js";
import { slug, unique, type Builder, type MapStep } from "./builder.js";

/** Step text allows `code`, *em* and **strong**; escape those marks in user text. */
function escapeInline(text: string): string {
  return text.replace(/[\\*`]/g, (c) => `\\${c}`);
}

function stepText(
  builder: Builder,
  step: StepTrace,
  isLast: boolean,
  end: string | undefined,
): string {
  const parts: string[] = [];
  if (step.changes.length === 0) parts.push("Nothing changes.");
  else
    parts.push(
      `${escapeInline(step.changes.map((c) => builder.describe(c)).join("; "))}.`,
    );
  if (step.outcome !== undefined)
    parts.push(`Outcome: *${escapeInline(step.outcome)}*.`);
  if (step.actual !== undefined) {
    parts.push(
      `**Expected:** ${escapeInline(step.outcome ?? step.op)}. **Actual:** ${escapeInline(step.actual)}.`,
    );
  }
  if (step.note !== undefined) parts.push(`*${escapeInline(step.note)}*`);
  if (isLast && end !== undefined)
    parts.push(`Reached **${escapeInline(end)}**.`);
  return parts.join(" ");
}

export function edgeLabel(step: StepTrace): string {
  return step.outcome === undefined ? step.op : `${step.op} / ${step.outcome}`;
}

export function baseStep(
  builder: Builder,
  step: StepTrace,
  ids: Set<string>,
  isLast: boolean,
  end?: string,
): MapStep {
  return {
    id: unique(slug(step.label), ids),
    title: step.label,
    text: stepText(builder, step, isLast, end),
    show: [],
    current: [],
    edges: [],
    log: step.changes.map((c) => builder.describe(c)),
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
