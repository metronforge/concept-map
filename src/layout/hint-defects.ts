import type { UnsupportedHint } from "./types.js";
import { contactDefectKinds } from "./defect-words.js";
import { contactLists, type HardReport } from "./stages/hard-check.js";
import { crossings } from "./stages/plane.js";
import type { DrawingFacts } from "./route-facts.js";

type Defect = NonNullable<UnsupportedHint["defects"]>[number];

function hardDefects(report: HardReport): Defect[] {
  return [
    ...contactLists(report).flatMap((list, i) =>
      list.flatMap(({ a, b, band }) =>
        band === "defect"
          ? [{ kind: contactDefectKinds[i]!, objects: [a, b] }]
          : [],
      ),
    ),
    ...report.overlaps.map(({ pair }): Defect => ({
      kind: "box-box",
      objects: pair.map((node) => `node:${node}`),
    })),
    ...report.lines.shared.map(({ a, b }): Defect => ({
      kind: "shared-segment",
      objects: [`line:${a}`, `line:${b}`],
    })),
    ...report.routes.map((route): Defect => ({
      kind: route.kind,
      objects:
        "node" in route
          ? [`line:${route.edge}`, `node:${route.node}`]
          : [`line:${route.edge}`],
    })),
    ...report.viewport.map((id): Defect => ({
      kind: "viewport",
      objects: [id],
    })),
  ];
}

const signature = ({ kind, objects }: Defect) =>
  JSON.stringify([kind, ...objects]);

export function newHardDefects(
  before: HardReport,
  after: HardReport,
): Defect[] {
  const existing = new Set(hardDefects(before).map(signature));
  return hardDefects(after).filter(
    (defect) => !existing.has(signature(defect)),
  );
}

function pairCrossings({ input }: DrawingFacts, [a, b]: [string, string]) {
  const [first, second] = [a, b].map((id) =>
    input.shapes.edges.find((edge) => edge.id === id),
  );
  return first && second
    ? first.lines.reduce(
        (count, line) =>
          count +
          second.lines.reduce(
            (sum, other) => sum + crossings(line, other).length,
            0,
          ),
        0,
      )
    : 0;
}

export function addedCrossings(
  after: DrawingFacts,
  references: readonly DrawingFacts[],
): Defect[] {
  const report = after.crossingReport;
  if (!report) return [];
  return report.pairs.flatMap((pair): Defect[] => {
    const extra = references.some(
      (reference) =>
        report.count > (reference.crossingReport?.count ?? 0) &&
        pairCrossings(after, pair) > pairCrossings(reference, pair),
    );
    return extra
      ? [{ kind: "crossing", objects: pair.map((id) => `line:${id}`) }]
      : [];
  });
}

export function distinctHintDefects(
  ...groups: (readonly Defect[])[]
): Defect[] {
  return [
    ...new Map(
      groups.flat().map((defect) => [signature(defect), defect]),
    ).values(),
  ];
}
