import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import type { NodeTextMeasurer } from "../occupied-extent.js";
import { checkHard, type HardReport } from "../stages/hard-check.js";
import type { CheckOptions } from "../stages/quality.js";
import {
  hardIdentities,
  labelContactsOf,
  labelContactKey,
} from "./repair-defects.js";
import { replaceContactLabels } from "./repair-annotations.js";
import type { RouteScore } from "./repair-ranking.js";

type Score = [number, number, ...RouteScore];
export type Trial = { drawing: ResolvedMap; score: Score };
export type Retry = { bound: Score; place: () => Trial | undefined };
type Setup = { source: SourceMap; options: CheckOptions; display: Measurer };
type Evaluation = {
  report: HardReport;
  contacts: ReturnType<typeof labelContactsOf>;
  accepted: boolean;
};

export function candidateJudge(
  setup: Setup,
  before: HardReport,
  text: NodeTextMeasurer,
) {
  const { evaluate, prior } = siteJudge(setup, before);
  return (
    drawing: ResolvedMap,
    geometry: RouteScore,
    routes: HardReport["routes"],
  ) => {
    const assess = (map: ResolvedMap) => evaluate(map, routes);
    const original = assess(drawing);
    const trial = scoreTrial(drawing, original, geometry);
    if (!original.contacts.length) return { trial };
    const fixed = hardIdentities(original.report, false);
    if (fixed.size >= before.hard || [...fixed].some((id) => !prior.has(id)))
      return { trial };
    const retry: Retry = {
      bound: [fixed.size, 0, ...geometry],
      place: () => {
        const replaced = replaceContactLabels(
          drawing,
          setup.display,
          original.contacts,
          text,
        );
        if (replaced !== drawing)
          return scoreTrial(replaced, assess(replaced), geometry);
      },
    };
    return { trial, retry };
  };
}

function siteJudge(setup: Setup, before: HardReport) {
  const prior = hardIdentities(before);
  const labels = new Set(labelContactsOf(before).map(labelContactKey));
  const held = before.constraints.filter((c) => c.kind === "side" && c.holds);
  const evaluate = (
    drawing: ResolvedMap,
    routes: HardReport["routes"],
  ): Evaluation => {
    const report = checkHard(setup.source, drawing, setup.options, routes);
    const contacts = labelContactsOf(report).filter(
      (c) => !labels.has(labelContactKey(c)),
    );
    const accepted =
      report.hard < before.hard &&
      [...hardIdentities(report)].every((id) => prior.has(id)) &&
      report.constraints.every(
        (c) =>
          c.kind !== "side" ||
          c.holds ||
          !held.some((h) => h.kind === "side" && h.path === c.path),
      );
    return { report, contacts, accepted };
  };
  return { evaluate, prior };
}

function scoreTrial(
  drawing: ResolvedMap,
  evaluation: Evaluation,
  geometry: RouteScore,
): Trial | undefined {
  if (evaluation.accepted)
    return {
      drawing,
      score: [evaluation.report.hard, evaluation.contacts.length, ...geometry],
    };
}
