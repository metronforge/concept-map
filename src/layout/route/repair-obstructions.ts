import type { ResolvedMap, SourceMap } from "../../schema.js";
import { shape } from "../../schema/outline.js";
import type { Measurer } from "../ports.js";
import type { LayoutEdge, LayoutPoint, LayoutResult } from "../types.js";
import { layoutWork, type DrawingOptions } from "../work.js";
import { LayoutBudgetError } from "../errors.js";
import { crossingPairs } from "../stages/contacts.js";
import { drawnLines } from "../stages/drawn.js";
import { checkHard } from "../stages/hard-check.js";
import type { CheckOptions } from "../stages/quality.js";
import { routeEdges } from "./right-angle-annotations.js";
import { outlinePortsHold } from "./right-angle-ports.js";
import { obstructionTrials } from "./repair-trials.js";
import {
  hardIdentities,
  labelContactsOf,
  labelContactKey,
} from "./repair-defects.js";
import {
  publishObstructionRoute,
  replaceContactLabels,
} from "./repair-annotations.js";

type Score = [number, number, number, number, number];
type Trial = { drawing: ResolvedMap; score: Score };
type RepairWork = DrawingOptions & Pick<ReturnType<typeof layoutWork>, "check">;
type Setup = {
  source: SourceMap;
  display: Measurer;
  options: CheckOptions;
  attempt: () => boolean;
};

export async function repairObstructedArrows(
  source: SourceMap,
  original: ResolvedMap,
  affected: ReadonlySet<string>,
  display: Measurer,
  options: CheckOptions,
  work: RepairWork,
) {
  const setup = { source, display, options, attempt: repairBudget(work) };
  let drawing = original;
  for (const edge of routeEdges(original, display)) {
    if (!affected.has(edge.id)) continue;
    const before = checkHard(source, drawing, options);
    if (
      !before.lines.boxes.some(
        ({ b, band }) => band === "defect" && b === `line:${edge.id}`,
      )
    )
      continue;
    drawing =
      (await repairEdge(setup, drawing, edge, before))?.drawing ?? drawing;
  }
  return drawing;
}

// Optional channels get one bounded search per finished drawing. Exhausting
// it keeps the best drawing seen so far and leaves the caller's budget intact.
function repairBudget({ check }: RepairWork) {
  const work = layoutWork(undefined);
  return () => {
    check();
    try {
      work.attempt();
      return true;
    } catch (error) {
      if (error instanceof LayoutBudgetError) return false;
      throw error;
    }
  };
}

async function repairEdge(
  setup: Setup,
  drawing: ResolvedMap,
  edge: LayoutEdge,
  before: ReturnType<typeof checkHard>,
) {
  const blocked = before.lines.boxes.filter(
    ({ b, band }) => band === "defect" && b === `line:${edge.id}`,
  );
  const judge = candidateJudge(setup, before);
  let best: Trial | undefined;
  for (const proposal of obstructionTrials(
    drawing,
    edge,
    blocked,
    setup.attempt,
  )) {
    const route = await attach(setup.source, drawing, edge, proposal);
    if (!route) continue;
    const revised = publishObstructionRoute(
      drawing,
      edge,
      route,
      setup.display,
    );
    const points = route.edges[edge.id].points;
    const trial = judge(revised, points);
    if (trial && (!best || better(trial.score, best.score))) best = trial;
  }
  return best;
}

function candidateJudge(setup: Setup, before: ReturnType<typeof checkHard>) {
  const prior = hardIdentities(before);
  const labels = new Set(labelContactsOf(before).map(labelContactKey));
  const held = heldSidePaths(before);
  function evaluate(drawing: ResolvedMap) {
    const report = checkHard(setup.source, drawing, setup.options);
    const contacts = labelContactsOf(report).filter(
      (c) => !labels.has(labelContactKey(c)),
    );
    const accepted =
      report.hard < before.hard &&
      [...hardIdentities(report)].every((id) => prior.has(id)) &&
      heldSidePaths(report).filter((path) => held.includes(path)).length ===
        held.length;
    return { report, contacts, accepted };
  }
  return (drawing: ResolvedMap, points: LayoutPoint[]): Trial | undefined => {
    const original = evaluate(drawing);
    const relocated = original.contacts.length
      ? replaceContactLabels(drawing, setup.display, original.contacts)
      : drawing;
    const refined = relocated !== drawing && evaluate(relocated);
    const trials: Trial[] = [];
    if (original.accepted)
      trials.push({ drawing, score: rate(drawing, points, original) });
    if (refined && refined.accepted)
      trials.push({
        drawing: relocated,
        score: rate(relocated, points, refined),
      });
    return trials.reduce<Trial | undefined>(
      (best, item) => (!best || better(item.score, best.score) ? item : best),
      undefined,
    );
  };
}

function heldSidePaths(report: ReturnType<typeof checkHard>) {
  return report.constraints.flatMap((c) =>
    c.kind === "side" && c.holds ? [c.path] : [],
  );
}

async function attach(
  source: SourceMap,
  drawing: ResolvedMap,
  edge: LayoutEdge,
  result: LayoutResult,
) {
  if (![edge.from, edge.to].some((id) => shape(drawing, drawing.nodes[id])))
    return result;
  const { attachOutlines } = await import("../attach-outline.js");
  const attached = attachOutlines(source, result);
  return outlinePortsHold(drawing, attached) ? attached : undefined;
}

function rate(
  map: ResolvedMap,
  points: LayoutPoint[],
  result: { report: ReturnType<typeof checkHard>; contacts: unknown[] },
): Score {
  const crossings = crossingPairs(drawnLines(map)).count;
  const length = points
    .slice(1)
    .reduce(
      (sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]),
      0,
    );
  return [
    result.report.hard,
    result.contacts.length,
    crossings,
    points.length - 2,
    length,
  ];
}

function better(a: Score, b: Score) {
  const index = a.findIndex((value, i) => value !== b[i]);
  return index !== -1 && a[index] < b[index];
}
