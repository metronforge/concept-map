import type { ResolvedMap, SourceMap } from "../../schema.js";
import { shape } from "../../schema/outline.js";
import type { Measurer } from "../ports.js";
import type { LayoutEdge, LayoutResult } from "../types.js";
import { layoutWork, type DrawingOptions } from "../work.js";
import { LayoutBudgetError } from "../errors.js";
import { checkHard } from "../stages/hard-check.js";
import { measuredNodeText } from "../measured-node-text.js";
import type { CheckOptions } from "../stages/quality.js";
import { routeEdges } from "./right-angle-annotations.js";
import { outlinePortsHold } from "./right-angle-ports.js";
import { obstructionTrials, type TrialTier } from "./repair-trials.js";
import {
  fixedRouteAnnotations,
  publishObstructionRoute,
} from "./repair-annotations.js";

import {
  compareScore,
  routeRanking,
  unchangedDefects,
} from "./repair-ranking.js";

import { candidateJudge, type Trial, type Retry } from "./repair-screen.js";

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
    const blocked = before.lines.boxes.filter(
      ({ b, band }) => band === "defect" && b === `line:${edge.id}`,
    );
    if (blocked.length)
      drawing =
        (await repairEdge(setup, drawing, edge, before, blocked))?.drawing ??
        drawing;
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
  blocked: ReturnType<typeof checkHard>["lines"]["boxes"],
) {
  const text = measuredNodeText(drawing, setup.display);
  const fixedAnnotations = fixedRouteAnnotations(drawing, edge.id);
  const judge = candidateJudge(setup, before, text);
  const fixed = unchangedDefects(before, edge.id, fixedAnnotations);
  const ranking = routeRanking(drawing, edge.id, before, setup.options);
  const publish = (candidate: LayoutResult) =>
    publishObstructionRoute(
      drawing,
      edge,
      candidate,
      setup.display,
      text,
      fixedAnnotations,
    );
  const select = async (tier: TrialTier, incumbent?: Trial) =>
    selectRoute(
      await rankedRoutes(setup, drawing, edge, blocked, ranking.rank, tier),
      fixed,
      publish,
      judge,
      incumbent,
    );
  const original = await select("original");
  if (
    original &&
    atFloor(original, fixed) &&
    original.score[2] <= ranking.originalCrossings
  )
    return original;
  const standard = await select("sides", original);
  return atFloor(standard, fixed) ? standard : select("detours", standard);
}

// First try existing and aligned ports. Widen the search when they cannot
// reach the hard/contact floor without increasing crossings.
function atFloor(trial: Trial | undefined, fixed: number) {
  return trial && trial.score[0] === fixed && trial.score[1] === 0;
}

function selectRoute(
  proposals: Awaited<ReturnType<typeof rankedRoutes>>,
  fixed: number,
  publish: (candidate: LayoutResult) => ResolvedMap,
  judge: ReturnType<typeof candidateJudge>,
  best?: Trial,
) {
  const deferred: Retry[] = [];
  for (const { candidate, score, hits, routes } of proposals) {
    if (best && compareScore([hits + fixed, 0, ...score], best.score) >= 0)
      continue;
    const { trial, retry } = judge(publish(candidate), score, routes);
    best = choose(best, trial);
    if (retry) deferred.push(retry);
    if (best && best.score[0] === fixed && best.score[1] === 0) break;
  }
  for (const retry of deferred.sort((a, b) => compareScore(a.bound, b.bound))) {
    if (best && compareScore(retry.bound, best.score) >= 0) break;
    best = choose(best, retry.place());
  }
  return best;
}

function choose(previous?: Trial, candidate?: Trial) {
  return candidate &&
    (!previous || compareScore(candidate.score, previous.score) < 0)
    ? candidate
    : previous;
}

async function rankedRoutes(
  setup: Setup,
  drawing: ResolvedMap,
  edge: LayoutEdge,
  blocked: ReturnType<typeof checkHard>["lines"]["boxes"],
  score: ReturnType<typeof routeRanking>["rank"],
  tier: TrialTier,
) {
  const trials: NonNullable<ReturnType<typeof score>>[] = [];
  for (const proposal of obstructionTrials(
    drawing,
    edge,
    blocked,
    setup.attempt,
    tier,
  )) {
    const route = await attach(setup.source, drawing, edge, proposal);
    const trial = route && score(route);
    if (trial) trials.push(trial);
  }
  return trials.sort((a, b) => compareScore(a.score, b.score));
}

async function attach(
  source: SourceMap,
  drawing: ResolvedMap,
  edge: LayoutEdge,
  result: LayoutResult,
) {
  if (![edge.from, edge.to].some((id) => shape(drawing, drawing.nodes[id])))
    return result;
  const { attachOutline } = await import("../attach-outline.js");
  const attached = {
    ...result,
    edges: { [edge.id]: attachOutline(source, result, edge.id) },
  };
  return outlinePortsHold(drawing, attached) ? attached : undefined;
}
