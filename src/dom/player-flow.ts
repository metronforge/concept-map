import { appendLog, type FlowPlan } from "../model/flow.js";
import type { LogLine } from "../model/frame.js";
import type { ResolvedMap } from "../schema.js";
import { play, type Animator } from "./animator.js";
import type { PanelDom } from "./panelDom.js";
import type { SvgDom } from "./svgDom.js";

interface PlaybackSurface {
  root: HTMLElement;
  animator: Animator;
  plan: FlowPlan;
  story: ResolvedMap["scenarios"][number];
  panel: PanelDom;
  svg: SvgDom;
  active(): boolean;
  stop(): void;
  done(): void;
}

export function playerFlow(surface: PlaybackSurface) {
  const { animator, plan, panel, svg, active, stop, done } = surface;
  let log: LogLine[] = [];
  let pendingHop: number | undefined;
  const finishHop = (index: number) => {
    const h = plan.hops[index],
      node = svg.nodes[h.node];
    node.classList.remove("oknow");
    if (!h.fail) node.classList.remove("failnow");
    svg.tokenFailure(false);
    if (pendingHop === index) pendingHop = undefined;
  };
  return play(animator, plan, {
    root: surface.root,
    active,
    stop,
    onHopStart: (i) => {
      if (active()) panel.markStep(plan.hops[i].step);
    },
    onSegment: (segment) => {
      if (active() && segment.type === "travel")
        svg.edges[segment.edge].classList.add("trail");
    },
    onHop: (i) => {
      if (!active()) return;
      log = arrive(surface, i, pendingHop, finishHop, log);
      pendingHop = i;
    },
    onHopEnd: (i) => {
      if (active()) finishHop(i);
    },
    onDone: () => {
      if (!active()) return;
      if (pendingHop !== undefined) finishHop(pendingHop);
      svg.hideToken();
      done();
    },
  });
}

function arrive(
  { plan, story, svg, panel }: PlaybackSurface,
  i: number,
  pending: number | undefined,
  finish: (index: number) => void,
  log: LogLine[],
) {
  // Required hooks alone leave a complete route for injected animators.
  if (pending !== undefined) finish(pending);
  const h = plan.hops[i];
  panel.markStep(h.step);
  const edge = story.flow![i].edge;
  if (edge) svg.edges[edge].classList.add("trail");
  svg.nodes[h.node].classList.add("visit", h.fail ? "failnow" : "oknow");
  svg.tokenFailure(h.fail);
  const next = appendLog(log, h.log);
  panel.setLog(next, story, i + 1);
  return next;
}
