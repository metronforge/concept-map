import type { SourceMap } from "../../schema.js";
import { slug } from "../adapter.js";
import type { Span } from "../ast.js";
import { executionOrder } from "../lanes.js";
import type { Program } from "../program.js";

/** What the author calls a drawn thing, and where the file has it. */
export interface DrawnName {
  readonly text: string;
  readonly span?: Span;
  /** True when the place is the step that draws it. */
  readonly step?: boolean;
}
export type NameOf = (id: string) => DrawnName;

type NamedStep = { title: string; span: Span };

function namedSteps(
  program: Program,
  map: SourceMap,
): Map<string, NamedStep>[] {
  return map.scenarios.map(({ steps }, i) => {
    const scenario = program.scenarios[i]!;
    const written = [...executionOrder(scenario)];
    // The states view adds a first step that the file does not have.
    const added = steps.length - written.length;
    return new Map(
      steps.map(({ id, title }, j) => [
        id,
        { title, span: written[j - added]?.span ?? scenario.span },
      ]),
    );
  });
}

/** The first step that uses each arrow or shows each box. */
function firstSteps(
  map: SourceMap,
  steps: readonly ReadonlyMap<string, NamedStep>[],
  field: "edges" | "show",
): Map<string, NamedStep> {
  const first = new Map<string, NamedStep>();
  map.scenarios.forEach((scenario, i) => {
    for (const step of scenario.steps)
      for (const id of step[field] ?? [])
        if (!first.has(id)) first.set(id, steps[i]!.get(step.id)!);
  });
  return first;
}

const stepText = (step: NamedStep | undefined) =>
  step && {
    text: `step ${JSON.stringify(step.title)}`,
    span: step.span,
    step: true,
  };

function boxNames(
  { instances }: Program,
  map: SourceMap,
  shown: ReadonlyMap<string, NamedStep>,
): NameOf {
  return (id) => {
    const text = map.nodes[id]?.label ?? id;
    // A box of the states view shows one state, so no declaration has its label.
    const declared = instances.find(
      ({ name, label }) => slug(name) === id && (label ?? name) === text,
    );
    return {
      text: JSON.stringify(text),
      span: declared?.span ?? shown.get(id)?.span,
    };
  };
}

function arrowNames(
  map: SourceMap,
  users: ReadonlyMap<string, NamedStep>,
): NameOf {
  return (id) => {
    const user = stepText(users.get(id));
    const label = JSON.stringify(map.edges[id]?.label ?? id);
    return user
      ? { ...user, text: `${label} of ${user.text}` }
      : { text: label };
  };
}

const noun = (word: string, name: DrawnName): DrawnName => ({
  ...name,
  text: `${word} ${name.text}`,
});

/**
 * Names the ids of the layout report. `edge:` and `box:` stand for ids in a
 * sentence that already says what they are.
 */
function reportNames(program: Program, map: SourceMap) {
  const steps = namedSteps(program, map);
  const users = firstSteps(map, steps, "edges");
  const box = boxNames(program, map, firstSteps(map, steps, "show"));
  const arrow = arrowNames(map, users);
  return (kind: string, first: string, second: string) => {
    switch (kind) {
      case "edge":
        return arrow(first);
      case "box":
        return box(first);
      case "line":
      case "label":
        return noun("arrow", arrow(first));
      case "step":
        return stepText(users.get(first));
      case "repeat":
      case "node-step":
        return stepText(steps[Number(first)]?.get(second));
      case "node":
      case "node-row-end":
      case "node-text":
      case "icon":
        return noun("box", box(first));
      case "lane":
        return noun(kind, {
          text: JSON.stringify(map.lanes[first]?.label ?? first),
        });
    }
  };
}

/** Names what the layout report and the refused hints refer to by id. */
export function drawingNames(program: Program, map: SourceMap): NameOf {
  const named = reportNames(program, map);
  return (id) => {
    // Refused hints give arrows without a prefix and lanes as a path in the map.
    const full = Object.hasOwn(map.edges, id)
      ? `line:${id}`
      : id.replace(/^lanes\./, "lane:");
    const [kind = "", first = "", second = ""] = full.split(":");
    return named(kind, first, second) ?? { text: id };
  };
}
