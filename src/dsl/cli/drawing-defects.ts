import type { LayoutReport } from "../../layout/index.js";
import type { Span } from "../ast.js";
import type { DrawnName, NameOf } from "./drawing-names.js";

export interface NamedDefect {
  readonly message: string;
  readonly span?: Span;
}

// A sentence of the report cannot contain this character.
const MARK = "\u0000";
const mark = (id: string) => MARK + id + MARK;
const edge = (id: string) => mark(`edge:${id}`);
const box = (id: string) => mark(`box:${id}`);

type Contacts = LayoutReport["lines"]["boxes"];
const contacts = (list: Contacts): Contacts =>
  list.map((contact) => ({
    ...contact,
    a: mark(contact.a),
    b: mark(contact.b),
  }));

/** The same report with every id marked, so that its sentences can be read back. */
function marked(report: LayoutReport): LayoutReport {
  const { labels, steps, lines } = report;
  return {
    ...report,
    labels: {
      labels: contacts(labels.labels),
      lines: contacts(labels.lines),
      boxes: contacts(labels.boxes),
    },
    steps: {
      labels: contacts(steps.labels),
      boxes: contacts(steps.boxes),
      steps: contacts(steps.steps),
    },
    lines: {
      boxes: contacts(lines.boxes),
      shared: lines.shared.map(({ a, b, length }) => ({
        a: edge(a),
        b: edge(b),
        length,
      })),
    },
    overlaps: report.overlaps.map((overlap) => ({
      ...overlap,
      pair: [box(overlap.pair[0]), box(overlap.pair[1])],
    })),
    routes: report.routes.map((route) => ({
      ...route,
      edge: edge(route.edge),
      ...("node" in route && { node: box(route.node) }),
    })),
    viewport: report.viewport.map(mark),
  };
}

const where = ({ span }: DrawnName) =>
  span ? ` at ${span.file}:${span.line}:${span.column}` : "";

/** An arrow leads to the step to change, so its place comes before a box's. */
function named(sentence: string, nameOf: NameOf): NamedDefect {
  const pieces = sentence.split(MARK);
  const names = pieces.map((id, i) => (i % 2 ? nameOf(id) : undefined));
  const placed = names.filter((name) => name?.span);
  const main = placed.find((name) => name?.step) ?? placed[0];
  const message = pieces.map((piece, i) => {
    const name = names[i];
    return name ? name.text + (name === main ? "" : where(name)) : piece;
  });
  return { message: message.join(""), span: main?.span };
}

/** The hard defects of a generated drawing in the words of its .cmp file. */
export function namedDefects(
  report: LayoutReport,
  nameOf: NameOf,
  describe: (report: LayoutReport) => string[],
): NamedDefect[] {
  return describe(marked(report)).map((text) => named(text, nameOf));
}
