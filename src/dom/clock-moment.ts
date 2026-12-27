import type { Moment } from "../model/moment.js";
import type { ResolvedMap } from "../schema.js";
import { appendLog } from "../model/flow.js";
import type { LogLine } from "../model/frame.js";
import type { SvgDom } from "./svgDom.js";
import type { PanelDom } from "./panelDom.js";
import { placeTokens } from "./token.js";

export function sameState(a: Moment["state"], b?: Moment["state"]) {
  return a.scenario === b?.scenario && a.step === b.step && a.mode === b.mode;
}

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

function sameMarks(a: Moment, b?: Moment) {
  return (
    b?.now === a.now &&
    !!b &&
    a.dot?.fail === b.dot?.fail &&
    sameIds(a.trail, b.trail) &&
    sameIds(a.visited, b.visited) &&
    sameIds(a.failed, b.failed)
  );
}

export function paintMoment(svg: SvgDom, next: Moment, before?: Moment) {
  if (!sameMarks(next, before)) {
    const trail = new Set(next.trail);
    const visit = new Set(next.visited);
    const fail = new Set(next.failed);
    for (const [id, edge] of Object.entries(svg.edges))
      edge.classList.toggle("trail", trail.has(id));
    for (const [id, node] of Object.entries(svg.nodes)) {
      node.classList.toggle("visit", visit.has(id));
      node.classList.toggle("failnow", fail.has(id));
      node.classList.toggle(
        "oknow",
        next.state.mode === "all" &&
          next.now === id &&
          !next.dot?.fail &&
          !fail.has(id),
      );
    }
  }
  const dot = next.dot,
    old = before?.dot;
  if (dot) {
    if (dot.fail !== old?.fail) svg.tokenFailure(dot.fail);
    if (dot.x !== old?.x || dot.y !== old?.y)
      placeTokens(svg.tokens, [dot.x, dot.y]);
  } else if (!before || old) {
    svg.tokenFailure(false);
    svg.hideToken();
    for (const token of svg.tokens) {
      token.removeAttribute("cx");
      token.removeAttribute("cy");
    }
  }
}

export function panelMoment(
  panel: PanelDom,
  map: ResolvedMap,
  next: Moment,
  before?: Moment,
) {
  if (next.state.mode !== "all") return;
  const stepChanged = !sameState(next.state, before?.state);
  if (!stepChanged && next.hops === before?.hops) return;
  const story = map.scenarios[next.state.scenario];
  panel.markStep(next.state.step);
  let log: LogLine[] = [];
  for (const { log: lines } of (story.flow ?? []).slice(0, next.hops))
    log = appendLog(log, lines);
  panel.setLog(log, story, next.hops, false);
  if (stepChanged && panel.status) {
    const text = `Step ${next.state.step + 1} of ${story.steps.length}: ${story.steps[next.state.step].title}`;
    if (panel.status.textContent !== text) panel.status.textContent = text;
  }
}
