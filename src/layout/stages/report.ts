import { LayoutDefectsError } from "../errors.js";
import { viewport } from "../../schema/viewport.js";
import type { ResolvedMap, SourceMap } from "../../schema.js";
import { contactInputs } from "./contact-inputs.js";
import { crossingPairs } from "./contacts.js";
import { hardReport, contactLists } from "./hard-check.js";
import { sharedSegments } from "./shared-segments.js";
import { backgroundArrows } from "./background-arrows.js";
import { orthogonal, lineEpsilon } from "./orthogonal.js";
import { reading } from "./reading.js";
import type { CheckOptions, LayoutReport } from "./quality.js";
export type { Band, CheckOptions, Contact, LayoutReport } from "./quality.js";

/**
 * Judge a resolved map, whoever drew it: an engine, a hand drawing or an
 * edited file. Reads only the source map and the resolved geometry, never what
 * a layout engine said about its result. The same function serves `layout`
 * with `strict` and the comparison page.
 */
export function check(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options: CheckOptions = {},
): LayoutReport {
  const input = contactInputs(source, resolved, options);
  const { size, tolerance, shapes } = input;
  const report = hardReport(source, resolved, input, sharedSegments);
  if (source.layout?.routing === "right-angled")
    report.lines.slanted = shapes.edges
      .filter(
        ({ lines }) => !lines.every((line) => orthogonal(line, lineEpsilon)),
      )
      .map(({ id }) => id);
  return {
    ...report,
    crossings: crossingPairs(shapes),
    reading: reading(source, resolved, tolerance),
    backgroundArrows: backgroundArrows(source),
    text: {
      width: Math.round((viewport(resolved.viewBox)[2] / size) * 100) / 100,
      height: Math.round((viewport(resolved.viewBox)[3] / size) * 100) / 100,
    },
  };
}

/** List the hard defects of a report in words, one per line. */
export function describeDefects(report: LayoutReport): string[] {
  const names = [
    "arrow labels overlap",
    "a line crosses an arrow label",
    "an arrow label covers a box",
    "a step number covers an arrow label",
    "a step number covers a box",
    "step numbers overlap",
    "a line passes over a box",
  ];
  return report.constraints
    .filter((c) => c.strength === "required" && c.holds === false)
    .map((c) => c.message)
    .concat(
      contactLists(report).flatMap((list, i) =>
        list
          .filter((c) => c.band === "defect")
          .map((c) => `${names[i]}: ${c.a} and ${c.b} (${-c.gap} em)`),
      ),
      report.overlaps.map(
        ({ pair, box }) =>
          `boxes overlap: ${pair[0]} and ${pair[1]} (${box[2]} × ${box[3]})`,
      ),
      report.routes.map(describeRoute),
      report.lines.shared.map(
        ({ a, b, length }) =>
          `arrows share a segment: ${a} and ${b} (${length} em)`,
      ),
      report.viewport.map((id) => `outside viewport: ${id}`),
    );
}

function describeRoute(d: LayoutReport["routes"][number]): string {
  if (d.kind === "detached")
    return `arrow ${d.edge} ends ${d.gap} em from its ${d.end} box`;
  if (d.kind === "penetrates")
    return `arrow ${d.edge} runs ${d.depth} em inside box ${d.node}`;
  return d.kind === "empty"
    ? `arrow ${d.edge} draws no line`
    : `arrow ${d.edge} is drawn in pieces`;
}

/** Check the drawing for strict layout and preserve its structured exception. */
export function assertDrawing(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  options: CheckOptions,
): void {
  const report = check(source, resolved, options);
  if (report.hard)
    throw new LayoutDefectsError(
      report,
      `The layout has hard defects:\n${describeDefects(report).join("\n")}`,
    );
}
