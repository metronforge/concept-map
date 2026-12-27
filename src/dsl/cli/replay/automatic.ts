import type { InstanceDecl, OpDecl, Step } from "../../ast.js";
import type { Program } from "../../program.js";
import type { RunEvent } from "../../../schema/playwright-run.js";
import {
  eventKey,
  eventLabel,
  eventTitle,
  isPageRequest,
} from "../draft/events.js";
import { capitalized, nameStem } from "../draft/names.js";
import { httpOutcome } from "../draft/notes.js";

interface Candidate {
  target: InstanceDecl;
  op: OpDecl;
  actor: InstanceDecl;
}

/** The draft appends the target type on collision, then an ordinal if needed. */
function matchesOperation(action: string, type: string, name: string) {
  const base = nameStem(action, type.toLowerCase());
  const suffixed = base + capitalized(type.toLowerCase());
  return (
    name === base ||
    name === suffixed ||
    (name.startsWith(suffixed) && /^[0-9]+$/.test(name.slice(suffixed.length)))
  );
}

function candidates(
  program: Program,
  targets: InstanceDecl[],
  label: string,
  actors: InstanceDecl[],
): Candidate[] {
  return targets.flatMap((target) =>
    program.ops.flatMap((op): Candidate[] => {
      if (
        op.params.length !== 1 ||
        !matchesOperation(label, target.type, op.name)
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
      return actors
        .filter(({ type }) => type === performer.name)
        .map((actor) => ({ target, op, actor }));
    }),
  );
}

function choices(
  program: Program,
  pages: ReadonlySet<string>,
  pageRequest: boolean,
) {
  return program.instances.filter(
    ({ name }) => pages.has(name) === pageRequest,
  );
}

function choosesStatus(op: OpDecl) {
  return (
    op.outcomes.some(({ name }) => name === "ok") &&
    op.outcomes.some(({ name }) => name === "failed")
  );
}

function call({ target, op, actor }: Candidate, label: string): Step {
  return {
    kind: "step",
    label,
    op: op.name,
    args: [{ kind: "name", name: target.name, text: target.name }],
    by: actor.name,
    span: op.span,
  };
}

export function automaticLink(
  program: Program,
  event: RunEvent,
  pages: ReadonlySet<string>,
  page?: InstanceDecl,
): { step: Step } | { ambiguous: boolean } {
  const labels = new Set(
    event.action === "call"
      ? [eventLabel(event), eventKey(event)]
      : [eventLabel(event)],
  );
  const targets = program.instances.filter(({ name, label }) =>
    labels.has(label ?? name),
  );
  const fromPage = isPageRequest(event);
  const actors = fromPage && page ? [page] : choices(program, pages, fromPage);
  const matches = candidates(program, targets, event.action, actors);
  if (matches.length !== 1) return { ambiguous: matches.length > 1 };
  const match = matches[0]!;
  const outcome = choosesStatus(match.op) ? httpOutcome(event) : undefined;
  return {
    step: { ...call(match, eventTitle(event)), ...(outcome && { outcome }) },
  };
}

export function automaticGroup(
  program: Program,
  title: string,
  pages: ReadonlySet<string>,
) {
  const targets = program.instances.filter(
    ({ name, label }) => (label ?? name) === title,
  );
  if (targets.length !== 1) return;
  const matches = candidates(
    program,
    targets,
    title,
    choices(program, pages, false),
  );
  if (matches.length === 1) return call(matches[0]!, title);
}

export function openedPage(program: Program, events: RunEvent[], step?: Step) {
  const event = events.findLast(({ action }) => action === "open");
  if (!event) return;
  if (
    events.length === 1 &&
    step?.args.length === 1 &&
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
