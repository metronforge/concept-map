import type { InstanceDecl, OpDecl, Step } from "../../ast.js";
import type { Program } from "../../program.js";
import type { RunEvent } from "../../../schema/playwright-run.js";
import {
  eventKey,
  eventLabel,
  eventTitle,
  isPageRequest,
} from "../draft/events.js";
import { capitalized, readable } from "../draft/names.js";
import { httpOutcome } from "../draft/notes.js";

interface Candidate {
  target: InstanceDecl;
  op: OpDecl;
  actor: InstanceDecl;
}

/** The draft appends the target type on collision, then an ordinal if needed. */
function matchesOperation(
  action: RunEvent["action"],
  type: string,
  name: string,
) {
  const base = readable(action);
  const suffixed = base + capitalized(type.toLowerCase());
  return (
    name === base ||
    name === suffixed ||
    (name.startsWith(suffixed) && /^[0-9]+$/.test(name.slice(suffixed.length)))
  );
}

function candidates(
  program: Program,
  event: RunEvent,
  page?: InstanceDecl,
): Candidate[] {
  const labels = new Set(
    event.action === "call"
      ? [eventLabel(event), eventKey(event)]
      : [eventLabel(event)],
  );
  const targets = program.instances.filter(({ name, label }) =>
    labels.has(label ?? name),
  );
  return targets.flatMap((target) => forTarget(program, target, event, page));
}

function forTarget(
  program: Program,
  target: InstanceDecl,
  event: RunEvent,
  page?: InstanceDecl,
) {
  return program.ops.flatMap((op): Candidate[] => {
    if (
      op.params.length !== 1 ||
      !matchesOperation(event.action, target.type, op.name)
    )
      return [];
    const type = op.params[0]!.type;
    const performer = op.performer?.type;
    if (
      type.kind !== "named" ||
      type.name !== target.type ||
      performer?.kind !== "named"
    )
      return [];
    const actors =
      isPageRequest(event) && page
        ? [page].filter(({ type }) => type === performer.name)
        : program.instances.filter(
            ({ type }) =>
              type === performer.name &&
              (!isPageRequest(event) || type === "Page"),
          );
    return actors.map((actor) => ({ target, op, actor }));
  });
}

function choosesStatus(op: OpDecl) {
  return (
    op.outcomes.some(({ name }) => name === "ok") &&
    op.outcomes.some(({ name }) => name === "failed")
  );
}

export function automaticLink(
  program: Program,
  event: RunEvent,
  page?: InstanceDecl,
): { step: Step } | { ambiguous: boolean } {
  const matches = candidates(program, event, page);
  if (matches.length !== 1) return { ambiguous: matches.length > 1 };
  const { target, op, actor } = matches[0]!;
  const outcome = choosesStatus(op) ? httpOutcome(event) : undefined;
  return {
    step: {
      kind: "step",
      label: eventTitle(event),
      op: op.name,
      args: [{ kind: "name", name: target.name, text: target.name }],
      by: actor.name,
      ...(outcome && { outcome }),
      span: op.span,
    },
  };
}

export function openedPage(program: Program, events: RunEvent[], step: Step) {
  const event = events.findLast(({ action }) => action === "open");
  if (!event) return;
  if (
    events.length === 1 &&
    step.args.length === 1 &&
    step.args[0]?.kind === "name"
  ) {
    const name = step.args[0].name;
    return program.instances.find((instance) => instance.name === name);
  }
  const pages = program.instances.filter(
    ({ name, label }) => (label ?? name) === eventLabel(event),
  );
  if (pages.length === 1) return pages[0];
}
